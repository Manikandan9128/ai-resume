import type { SupabaseClient } from "@supabase/supabase-js";
import type { JobRow } from "@/lib/filters";

/** Load all scored jobs for a resume joined with job + application state. Scoped by user_id. */
export async function loadJobRows(sb: SupabaseClient, userId: string, resumeId: string): Promise<JobRow[]> {
  const { data: scores, error } = await sb
    .from("job_match_scores")
    .select("score,matched_skills,missing_skills,missing_mandatory_skills,breakdown,explanation,recommendation,job_id,jobs(*)")
    .eq("user_id", userId).eq("resume_id", resumeId).limit(3000);
  if (error) throw error;
  const [{ data: apps }, { data: saved }] = await Promise.all([
    sb.from("job_applications").select("job_id,status,notes").eq("user_id", userId),
    sb.from("saved_jobs").select("job_id,notes").eq("user_id", userId),
  ]);
  const appBy = new Map((apps ?? []).map((a) => [a.job_id, a]));
  const savedBy = new Map((saved ?? []).map((a) => [a.job_id, a]));
  return (scores ?? []).filter((s: any) => s.jobs).map((s: any) => {
    const { raw, ...job } = s.jobs;
    void raw;
    const sk = (s.breakdown?.skipped ?? false) as boolean;
    return {
      ...job,
      score: s.score,
      matched_skills: s.matched_skills,
      missing_skills: s.missing_skills,
      missing_mandatory_skills: s.missing_mandatory_skills,
      breakdown: s.breakdown,
      explanation: s.explanation,
      recommendation: s.recommendation,
      skipped: sk,
      application: appBy.get(s.job_id) ?? null,
      saved: savedBy.get(s.job_id) ?? null,
    };
  });
}
