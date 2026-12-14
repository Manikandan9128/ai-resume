import { NextResponse } from "next/server";
import { handleError, requireUser, HttpError } from "@/lib/api";
import { fetchDataset, getRunState } from "@/lib/apify/service";
import { loadProfile } from "@/lib/profile";
import { pool, prefilter, scoreJob } from "@/lib/matching/engine";
import { model } from "@/lib/claude/client";
import type { SupabaseClient } from "@supabase/supabase-js";

export const maxDuration = 120;
const BATCH = 8;
const CONCURRENCY = 4;

/**
 * Client polls this endpoint. Each call does one bounded step:
 *  1. check Apify runs, ingest finished datasets (deduped upsert)
 *  2. when all runs done, score a batch of unscored jobs
 * No background worker needed.
 */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { user, supabase } = await requireUser();
    const { data: search } = await supabase.from("job_searches").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!search) throw new HttpError(404, "Search not found");
    if (search.status === "completed" || search.status === "failed") return NextResponse.json({ search });

    const { data: sources } = await supabase.from("job_sources").select("*").eq("search_id", id).eq("user_id", user.id);
    let all = sources ?? [];

    // 1. ingest
    if (search.status === "running") {
      for (const s of all.filter((x) => x.status === "running" && x.apify_run_id)) {
        try {
          const st = await getRunState(s.apify_run_id);
          if (st.state === "running") continue;
          if (st.state === "failed") {
            await supabase.from("job_sources").update({ status: "failed", error: st.message?.slice(0, 500) ?? "Apify run failed" }).eq("id", s.id);
            continue;
          }
          const { jobs, total } = await fetchDataset(st.datasetId);
          for (let i = 0; i < jobs.length; i += 100) {
            const rows = jobs.slice(i, i + 100).map(({ raw, ...j }) => ({ ...j, raw, user_id: user.id, source_id: s.id }));
            const { error } = await supabase.from("jobs").upsert(rows, { onConflict: "user_id,normalized_url" });
            if (error) throw new Error(error.message);
          }
          await supabase.from("job_sources").update({ status: "succeeded", items_fetched: total }).eq("id", s.id);
        } catch (e) {
          await supabase.from("job_sources").update({ status: "failed", error: (e as Error).message.slice(0, 500) }).eq("id", s.id);
        }
      }
      const { data: fresh } = await supabase.from("job_sources").select("*").eq("search_id", id).eq("user_id", user.id);
      all = fresh ?? [];
      if (all.every((x) => x.status === "succeeded" || x.status === "failed")) {
        if (!all.some((x) => x.status === "succeeded")) {
          const err = all.map((x) => x.error).filter(Boolean)[0] ?? "All Apify runs failed";
          await supabase.from("job_searches").update({ status: "failed", error: err, finished_at: new Date().toISOString() }).eq("id", id);
        } else {
          await supabase.from("job_searches").update({ status: "scoring" }).eq("id", id);
        }
      }
      return respond(supabase, user.id, id);
    }

    // 2. score
    const sourceIds = all.map((x) => x.id);
    const { data: jobs } = await supabase.from("jobs")
      .select("id,title,company,description,experience_text,experience_min,industry").eq("user_id", user.id).in("source_id", sourceIds).limit(5000);
    const { data: done } = await supabase.from("job_match_scores").select("job_id").eq("user_id", user.id).eq("resume_id", search.resume_id);
    const doneSet = new Set((done ?? []).map((d) => d.job_id));
    const todo = (jobs ?? []).filter((j) => !doneSet.has(j.id));
    await supabase.from("job_searches").update({ jobs_collected: jobs?.length ?? 0 }).eq("id", id);

    if (!todo.length) {
      await supabase.from("job_searches").update({ status: "completed", finished_at: new Date().toISOString() }).eq("id", id);
      return respond(supabase, user.id, id);
    }
    const profile = await loadProfile(supabase, user.id, search.resume_id);
    if (!profile) throw new HttpError(404, "Resume analysis missing");

    const batch = todo.slice(0, BATCH);
    const results = await pool(batch, CONCURRENCY, async (j) => {
      const pf = prefilter(profile, j);
      if (!pf.pass) {
        return { j, skipped: "Not evaluated by AI: little overlap between this job and your resume skills." } as const;
      }
      return { j, m: await scoreJob(profile, j) } as const;
    });

    const fatal = results.find((r) => r.status === "rejected" && isFatal(r.reason));
    if (fatal && results.every((r) => r.status === "rejected")) {
      const msg = (fatal as PromiseRejectedResult).reason?.message ?? "Claude API error";
      await supabase.from("job_searches").update({ status: "failed", error: `Scoring failed: ${msg}`.slice(0, 500), finished_at: new Date().toISOString() }).eq("id", id);
      return respond(supabase, user.id, id);
    }

    const scoreRows: any[] = [];
    for (let k = 0; k < results.length; k++) {
      const r = results[k];
      const base = { user_id: user.id, job_id: batch[k].id, resume_id: search.resume_id, search_id: id, model: model() };
      if (r.status === "rejected") {
        if (isFatal(r.reason)) continue; // retry next poll
        scoreRows.push({ ...base, score: 0, explanation: "AI evaluation failed for this job.", breakdown: { skipped: true, error: String(r.reason?.message ?? r.reason).slice(0, 200) } });
      } else if ("skipped" in r.value) {
        scoreRows.push({ ...base, score: 0, explanation: r.value.skipped, breakdown: { skipped: true } });
      } else {
        const m = r.value.m;
        scoreRows.push({
          ...base, score: m.score, matched_skills: m.matched_skills,
          missing_skills: [...m.missing_mandatory_skills, ...m.missing_optional_skills],
          missing_mandatory_skills: m.missing_mandatory_skills,
          breakdown: { ...m.scores, job_seniority: m.job_seniority, required_experience_years: m.required_experience_years },
          explanation: m.explanation, recommendation: m.recommendation,
        });
        await supabase.from("jobs").update({
          required_skills: m.required_skills, preferred_skills: m.preferred_skills,
          ...(r.value.j.experience_min == null && m.required_experience_years != null ? { experience_min: m.required_experience_years } : {}),
        }).eq("id", batch[k].id).eq("user_id", user.id);
      }
    }
    if (scoreRows.length) {
      const { error } = await supabase.from("job_match_scores").upsert(scoreRows, { onConflict: "job_id,resume_id" });
      if (error) throw new Error(error.message);
    }
    return respond(supabase, user.id, id);
  } catch (e) { return handleError(e); }
}

function isFatal(e: any) {
  const st = e?.status;
  return st === 401 || st === 403 || st === 429 || e?.name === "ConfigError";
}

async function respond(supabase: SupabaseClient, userId: string, id: string) {
  const { data: search } = await supabase.from("job_searches").select("*,job_sources(id,source_url,status,items_fetched,error)").eq("id", id).eq("user_id", userId).single();
  const { count } = await supabase.from("job_match_scores").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("search_id", id);
  if (search && search.jobs_scored !== (count ?? 0)) {
    await supabase.from("job_searches").update({ jobs_scored: count ?? 0 }).eq("id", id);
    search.jobs_scored = count ?? 0;
  }
  return NextResponse.json({ search });
}
