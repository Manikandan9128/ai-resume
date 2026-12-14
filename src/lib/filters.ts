import { z } from "zod";

export const EXPERIENCE_BANDS = ["fresher", "0-1", "1-3", "3-5", "5-8", "8+"] as const;
export const JOB_TYPES = ["full-time", "part-time", "contract", "freelance", "internship"] as const;
export const WORKPLACES = ["remote", "hybrid", "onsite"] as const;
export const SCORE_BANDS = ["90-100", "80-89", "70-79", "below-70"] as const;
export const DATE_POSTED = ["24h", "week", "month", "any"] as const;
export const SORTS = ["score", "recent", "experience", "salary"] as const;

export const FiltersSchema = z.object({
  roles: z.array(z.string()).default([]),
  experience: z.array(z.enum(EXPERIENCE_BANDS)).default([]),
  jobTypes: z.array(z.enum(JOB_TYPES)).default([]),
  workplaces: z.array(z.enum(WORKPLACES)).default([]),
  country: z.string().default(""),
  state: z.string().default(""),
  city: z.string().default(""),
  remoteWorldwide: z.boolean().default(false),
  salaryMin: z.number().nullable().default(null),
  salaryMax: z.number().nullable().default(null),
  currency: z.string().default(""),
  scoreBands: z.array(z.enum(SCORE_BANDS)).default([]),
  datePosted: z.enum(DATE_POSTED).default("any"),
  company: z.string().default(""),
  industry: z.string().default(""),
  requiredSkills: z.array(z.string()).default([]),
  preferredSkills: z.array(z.string()).default([]),
  sort: z.enum(SORTS).default("score"),
  minScore: z.number().min(0).max(100).default(0),
  includeUnevaluated: z.boolean().default(false),
});
export type Filters = z.infer<typeof FiltersSchema>;
export const defaultFilters = (): Filters => FiltersSchema.parse({});

const inBand = (b: string, s: number) =>
  b === "90-100" ? s >= 90 : b === "80-89" ? s >= 80 && s < 90 : b === "70-79" ? s >= 70 && s < 80 : s < 70;

const has = (arr: string[], q: string) => arr.some((x) => x.toLowerCase().includes(q.toLowerCase()));

export type JobRow = Record<string, any> & {
  score: number | null; matched_skills: string[]; missing_skills: string[]; skipped: boolean;
};

export function applyFilters(rows: JobRow[], f: Filters): JobRow[] {
  const now = Date.now();
  const out = rows.filter((j) => {
    if (j.skipped && !f.includeUnevaluated) return false;
    if (j.score == null) return false;
    if (j.score < f.minScore) return false;
    if (f.scoreBands.length && !f.scoreBands.some((b) => inBand(b, j.score!))) return false;
    if (f.roles.length) {
      const t = (j.title ?? "").toLowerCase();
      const ok = f.roles.some((r) => {
        const words = r.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
        return t.includes(r.toLowerCase()) || (words.length > 0 && words.every((w) => t.includes(w)));
      });
      if (!ok) return false;
    }
    if (f.jobTypes.length && j.employment_type && !f.jobTypes.includes(j.employment_type)) return false;
    if (f.workplaces.length && j.workplace_type && !f.workplaces.includes(j.workplace_type)) return false;
    if (f.remoteWorldwide && j.workplace_type !== "remote") return false;
    const loc = (j.location ?? "").toLowerCase();
    if (f.country && !loc.includes(f.country.toLowerCase())) return false;
    if (f.state && !loc.includes(f.state.toLowerCase())) return false;
    if (f.city && !loc.includes(f.city.toLowerCase())) return false;
    if (f.company && !(j.company ?? "").toLowerCase().includes(f.company.toLowerCase())) return false;
    if (f.industry && !(j.industry ?? "").toLowerCase().includes(f.industry.toLowerCase())) return false;
    if (f.datePosted !== "any" && j.posted_at) {
      const age = now - new Date(j.posted_at).getTime();
      const lim = f.datePosted === "24h" ? 864e5 : f.datePosted === "week" ? 6048e5 : 2592e6;
      if (age > lim) return false;
    }
    if (f.experience.length && (j.experience_min != null || j.experience_max != null)) {
      const lo = j.experience_min ?? 0, hi = j.experience_max ?? lo;
      const ok = f.experience.some((b) => {
        if (b === "fresher") return lo === 0 && hi <= 1;
        if (b === "8+") return hi >= 8 || lo >= 8;
        const [a, z] = b.split("-").map(Number);
        return lo <= z && hi >= a; // ranges overlap
      });
      if (!ok) return false;
    }
    if (f.salaryMin != null || f.salaryMax != null) {
      if (j.salary_min == null && j.salary_max == null) return false;
      if (f.currency && j.salary_currency && j.salary_currency !== f.currency) return false;
      if (f.salaryMin != null && (j.salary_max ?? j.salary_min) < f.salaryMin) return false;
      if (f.salaryMax != null && (j.salary_min ?? j.salary_max) > f.salaryMax) return false;
    }
    const req = [...(j.required_skills ?? []), ...(j.matched_skills ?? []), ...(j.missing_skills ?? [])];
    if (f.requiredSkills.length && !f.requiredSkills.every((s) => has(req, s))) return false;
    if (f.preferredSkills.length && !f.preferredSkills.some((s) => has([...req, ...(j.preferred_skills ?? [])], s))) return false;
    return true;
  });
  const cmp: Record<string, (a: JobRow, b: JobRow) => number> = {
    score: (a, b) => (b.score ?? 0) - (a.score ?? 0),
    recent: (a, b) => +new Date(b.posted_at ?? 0) - +new Date(a.posted_at ?? 0),
    experience: (a, b) => (a.experience_min ?? 99) - (b.experience_min ?? 99),
    salary: (a, b) => (b.salary_max ?? -1) - (a.salary_max ?? -1),
  };
  return out.sort(cmp[f.sort]);
}
