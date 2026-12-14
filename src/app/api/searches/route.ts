import { NextResponse } from "next/server";
import { z } from "zod";
import { handleError, requireUser, HttpError } from "@/lib/api";
import { loadApifyConfig } from "@/lib/apify/config";
import { startRun, validateSearchUrl } from "@/lib/apify/service";
import { FiltersSchema } from "@/lib/filters";
import { normalizeUrl } from "@/lib/apify/normalize";

const Body = z.object({
  resume_id: z.string().uuid(),
  urls: z.array(z.string().url()).max(10).optional(),
  filters: FiltersSchema.optional(),
});

export async function GET() {
  try {
    const { user, supabase } = await requireUser();
    const { data } = await supabase.from("job_searches")
      .select("id,status,error,jobs_collected,jobs_scored,created_at,finished_at,job_sources(id,source_url,status,items_fetched,error)")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
    return NextResponse.json({ searches: data ?? [] });
  } catch (e) { return handleError(e); }
}

export async function POST(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const b = Body.parse(await req.json());
    const cfg = await loadApifyConfig(supabase, user.id);
    const { data: an } = await supabase.from("resume_analysis").select("id").eq("resume_id", b.resume_id).eq("user_id", user.id).maybeSingle();
    if (!an) throw new HttpError(404, "Resume analysis not found");
    const { count } = await supabase.from("suggested_job_roles").select("id", { count: "exact", head: true })
      .eq("resume_id", b.resume_id).eq("user_id", user.id).eq("is_selected", true);
    if (!count) throw new HttpError(400, "Select at least one job role first");
    const { data: sel } = await supabase.from("suggested_job_roles").select("title")
      .eq("resume_id", b.resume_id).eq("user_id", user.id).eq("is_selected", true).limit(5);
    // Build LinkedIn search URLs from the resume's selected roles (no user URL needed).
    const urls = [...new Set((sel ?? []).map((r: { title: string }) =>
      validateSearchUrl(`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(r.title)}`)))];

    const { data: search, error } = await supabase.from("job_searches").insert({
      user_id: user.id, resume_id: b.resume_id, status: "running", filters: b.filters ?? {}, started_at: new Date().toISOString(),
    }).select().single();
    if (error) throw new Error(error.message);

    const actor = cfg.actorId;
    let started = 0;
    for (const url of urls) {
      let row: Record<string, unknown> = { search_id: search.id, user_id: user.id, source_url: url, actor_id: actor };
      try {
        const r = await startRun(cfg, url);
        row = { ...row, apify_run_id: r.runId, apify_dataset_id: r.datasetId, status: "running" };
        started++;
      } catch (e) {
        row = { ...row, status: "failed", error: (e as Error).message.slice(0, 500) };
      }
      await supabase.from("job_sources").insert(row);
    }
    if (!started) {
      await supabase.from("job_searches").update({ status: "failed", error: "No Apify run could be started. Check your Apify token in Settings.", finished_at: new Date().toISOString() }).eq("id", search.id);
    }
    void normalizeUrl;
    return NextResponse.json({ id: search.id, started });
  } catch (e) { return handleError(e); }
}
