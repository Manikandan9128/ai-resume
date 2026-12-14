import { NextResponse } from "next/server";
import { handleError, requireUser, HttpError } from "@/lib/api";
import { loadJobRows } from "@/lib/jobs-query";
import { allSkills } from "@/lib/matching/engine";
import { loadProfile } from "@/lib/profile";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { user, supabase } = await requireUser();
    const { data: r } = await supabase.from("resumes").select("id").eq("user_id", user.id).eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const { data: job } = await supabase.from("jobs").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!job) throw new HttpError(404, "Job not found");
    delete job.raw;
    let match = null, profile = null;
    if (r) {
      const rows = await loadJobRows(supabase, user.id, r.id);
      match = rows.find((x) => x.id === id) ?? null;
      const p = await loadProfile(supabase, user.id, r.id);
      if (p) profile = { skills: allSkills(p), years: p.total_years_experience, seniority: p.seniority, titles: p.job_titles };
    }
    return NextResponse.json({ job, match, profile });
  } catch (e) { return handleError(e); }
}
