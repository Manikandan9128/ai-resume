import { z } from "zod";
import { structured } from "./client";

const str = z.string();
export const ResumeAnalysisSchema = z.object({
  candidate_name: str.nullable(),
  summary: str.describe("2-4 sentence professional summary grounded in the resume"),
  total_years_experience: z.number().min(0).max(60).describe("Total professional years, computed from dated roles"),
  seniority: z.enum(["fresher", "junior", "mid", "senior", "lead", "principal"]),
  job_titles: z.array(str),
  technical_skills: z.array(str),
  programming_languages: z.array(str),
  frameworks_platforms: z.array(str),
  tools_technologies: z.array(str),
  certifications: z.array(str),
  education: z.array(z.object({ degree: str, institution: str, year: str.nullable() })),
  projects: z.array(z.object({ name: str, description: str, technologies: z.array(str) })),
  industries: z.array(str),
  roles: z.object({
    primary: z.array(z.object({ title: str, rationale: str })).describe("3-5 best-fit roles"),
    secondary: z.array(z.object({ title: str, rationale: str })),
    related: z.array(z.object({ title: str, rationale: str })).describe("Related job titles / synonyms"),
    alternative: z.array(z.object({ title: str, rationale: str })).describe("Alternative career paths reachable with current skills"),
  }),
});
export type ResumeAnalysis = z.infer<typeof ResumeAnalysisSchema>;

const SYSTEM = `You analyze resumes for a job-matching product.
Rules:
- Use ONLY information present in the resume. Never invent skills, employers, dates, degrees or certifications.
- Do not rely on job titles alone. Infer actual capability from skills, tools and project work. Titles may be misleading.
- Compute total_years_experience from dated roles (non-overlapping). Internships count fractionally. Use 0 if no dated work.
- Seniority reflects years AND scope of responsibility shown.
- Generate job roles dynamically from the evidence: primary (strongest fit), secondary (good fit), related (title variants/synonyms), alternative (adjacent career options). No duplicates across groups. Role titles must be real market job titles.
- Normalize skill names (e.g. "ReactJS" -> "React"). Keep lists deduplicated.`;

export async function analyzeResume(text: string): Promise<ResumeAnalysis> {
  return structured({
    system: SYSTEM,
    user: `Analyze this resume.\n\n<resume>\n${text.slice(0, 40000)}\n</resume>`,
    toolName: "return_resume_analysis",
    schema: ResumeAnalysisSchema,
    maxTokens: 6000,
  });
}
