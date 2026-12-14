import { z } from "zod";
import { structured } from "@/lib/claude/client";

export type ResumeProfile = {
  summary: string | null;
  total_years_experience: number | null;
  seniority: string | null;
  job_titles: string[];
  technical_skills: string[];
  programming_languages: string[];
  frameworks_platforms: string[];
  tools_technologies: string[];
  certifications: string[];
  industries: string[];
  projects: { name: string; description: string; technologies: string[] }[];
  roles: string[];
};
export type JobForMatch = {
  id: string; title: string; company: string | null; description: string | null;
  experience_text: string | null; experience_min: number | null; industry: string | null;
};

export const allSkills = (p: ResumeProfile) =>
  [...new Set([...p.technical_skills, ...p.programming_languages, ...p.frameworks_platforms, ...p.tools_technologies].map((x) => x.trim()).filter(Boolean))];

/** Cheap deterministic relevance gate. Avoids spending LLM calls on clearly irrelevant jobs. */
export function prefilter(p: ResumeProfile, j: JobForMatch): { pass: boolean; hits: number } {
  const hay = ` ${(j.title + " " + (j.description ?? "")).toLowerCase().replace(/[^a-z0-9+#. ]/g, " ")} `;
  const skills = allSkills(p);
  let hits = 0;
  for (const sk of skills) {
    const k = sk.toLowerCase().replace(/[^a-z0-9+#. ]/g, " ").trim();
    if (k.length >= 2 && hay.includes(` ${k} `)) hits++;
  }
  const titleWords = new Set(p.roles.flatMap((r) => r.toLowerCase().split(/\W+/)).filter((w) => w.length > 3));
  const titleHit = j.title.toLowerCase().split(/\W+/).some((w) => titleWords.has(w));
  // no description => can't gate on skills, let AI judge from title
  const pass = !j.description || j.description.length < 80 ? titleHit || hits > 0 : hits >= 2 || (titleHit && hits >= 1);
  return { pass, hits };
}

export const MatchSchema = z.object({
  required_skills: z.array(z.string()).describe("Mandatory skills/technologies stated in the job"),
  preferred_skills: z.array(z.string()).describe("Nice-to-have skills in the job"),
  required_experience_years: z.number().nullable(),
  job_seniority: z.enum(["fresher", "junior", "mid", "senior", "lead", "principal", "unspecified"]),
  matched_skills: z.array(z.string()).describe("Job skills the resume demonstrably has"),
  missing_mandatory_skills: z.array(z.string()),
  missing_optional_skills: z.array(z.string()),
  scores: z.object({
    technical_skills: z.number().min(0).max(100),
    experience: z.number().min(0).max(100),
    title_relevance: z.number().min(0).max(100),
    seniority_fit: z.number().min(0).max(100),
    industry_relevance: z.number().min(0).max(100),
    project_relevance: z.number().min(0).max(100),
  }),
  explanation: z.string().describe("2-4 sentences citing concrete resume evidence. No invented facts."),
  recommendation: z.string().describe("One sentence verdict"),
});
export type MatchResult = z.infer<typeof MatchSchema> & { score: number };

const SYSTEM = `You are a strict technical recruiter scoring resume-to-job fit.
Rules:
- Use ONLY facts in the resume profile. Never invent skills, years or projects. A skill counts as matched only if the profile shows it (or a clear synonym/direct superset, e.g. "Next.js" implies React).
- Separate MANDATORY skills (stated as required / must-have / in requirements) from OPTIONAL (preferred / nice to have / bonus). If unclear, treat core stack named in title or first requirements as mandatory.
- Do NOT give high scores because titles look similar. Technical skill coverage of mandatory requirements dominates.
- Penalize experience gaps and seniority mismatches (candidate far under OR far over level).
- Score each dimension 0-100 honestly. 90+ technical_skills only if nearly all mandatory skills are matched.
- If the job description is empty/too thin, say so in the explanation and score conservatively from title only.
- Skills lists: short normalized names.`;

/** Weighted aggregate + hard caps so the LLM cannot inflate scores. */
export function aggregate(r: z.infer<typeof MatchSchema>): number {
  const s = r.scores;
  let v = s.technical_skills * 0.4 + s.experience * 0.15 + s.title_relevance * 0.1 + s.seniority_fit * 0.15 + s.industry_relevance * 0.05 + s.project_relevance * 0.15;
  const reqN = r.required_skills.length;
  const missN = r.missing_mandatory_skills.length;
  if (reqN > 0) {
    const cov = 1 - missN / reqN;
    if (cov < 0.5) v = Math.min(v, 55);
    else if (cov < 0.75) v = Math.min(v, 75);
    else if (missN > 0) v = Math.min(v, 94);
  }
  if (s.seniority_fit < 40) v = Math.min(v, 60);
  if (s.technical_skills < 40) v = Math.min(v, 50);
  return Math.max(0, Math.min(100, Math.round(v)));
}

export async function scoreJob(p: ResumeProfile, j: JobForMatch): Promise<MatchResult> {
  const profile = JSON.stringify({
    summary: p.summary, years_experience: p.total_years_experience, seniority: p.seniority,
    titles: p.job_titles, skills: allSkills(p), certifications: p.certifications,
    industries: p.industries, projects: p.projects.slice(0, 8), target_roles: p.roles,
  });
  const job = `Title: ${j.title}\nCompany: ${j.company ?? "n/a"}\nIndustry: ${j.industry ?? "n/a"}\nExperience: ${j.experience_text ?? "n/a"}\n\nDescription:\n${(j.description ?? "(none provided)").slice(0, 7000)}`;
  const out = await structured({
    system: SYSTEM,
    user: `<resume_profile>\n${profile}\n</resume_profile>\n\n<job>\n${job}\n</job>`,
    toolName: "return_match",
    schema: MatchSchema,
    maxTokens: 1800,
  });
  return { ...out, score: aggregate(out) };
}

/** Bounded-concurrency map. */
export async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const out: PromiseSettledResult<R>[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      try { out[k] = { status: "fulfilled", value: await fn(items[k]) }; }
      catch (e) { out[k] = { status: "rejected", reason: e }; }
    }
  }));
  return out;
}
