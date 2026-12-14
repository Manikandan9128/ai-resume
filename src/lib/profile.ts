import type { SupabaseClient } from "@supabase/supabase-js";
import type { ResumeProfile } from "@/lib/matching/engine";

export async function loadProfile(sb: SupabaseClient, userId: string, resumeId: string): Promise<ResumeProfile | null> {
  const [{ data: a }, { data: roles }] = await Promise.all([
    sb.from("resume_analysis").select("*").eq("resume_id", resumeId).eq("user_id", userId).maybeSingle(),
    sb.from("suggested_job_roles").select("title,is_selected").eq("resume_id", resumeId).eq("user_id", userId),
  ]);
  if (!a) return null;
  const selected = (roles ?? []).filter((r) => r.is_selected).map((r) => r.title);
  return {
    summary: a.summary, total_years_experience: a.total_years_experience, seniority: a.seniority,
    job_titles: a.job_titles, technical_skills: a.technical_skills, programming_languages: a.programming_languages,
    frameworks_platforms: a.frameworks_platforms, tools_technologies: a.tools_technologies,
    certifications: a.certifications, industries: a.industries, projects: a.projects ?? [], roles: selected,
  };
}
