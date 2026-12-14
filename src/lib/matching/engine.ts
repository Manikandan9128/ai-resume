import { expandSkills, findSkills, industriesIn } from "@/lib/analysis/skills";
import { inferExperience } from "@/lib/apify/normalize";

export type ResumeProfile = {
  summary: string | null; total_years_experience: number | null; seniority: string | null;
  job_titles: string[]; technical_skills: string[]; programming_languages: string[]; frameworks_platforms: string[];
  tools_technologies: string[]; certifications: string[]; industries: string[];
  projects: { name: string; description: string; technologies: string[] }[]; roles: string[];
};
export type JobForMatch = {
  id: string; title: string; company: string | null; description: string | null;
  experience_text: string | null; experience_min: number | null; industry: string | null;
};
export type MatchResult = {
  required_skills: string[]; preferred_skills: string[]; required_experience_years: number | null;
  job_seniority: string; matched_skills: string[]; missing_mandatory_skills: string[]; missing_optional_skills: string[];
  scores: { technical_skills: number; experience: number; title_relevance: number; seniority_fit: number; industry_relevance: number; project_relevance: number };
  explanation: string; recommendation: string; score: number;
};

export const allSkills = (p: ResumeProfile) =>
  [...new Set([...p.technical_skills, ...p.programming_languages, ...p.frameworks_platforms, ...p.tools_technologies].map((x) => x.trim()).filter(Boolean))];

const LEVELS = ["fresher", "junior", "mid", "senior", "lead", "principal"];
const lvl = (s: string | null) => Math.max(0, LEVELS.indexOf(s ?? "mid"));
const STOP = new Set(["and", "the", "for", "with", "senior", "junior", "lead", "sr", "jr", "intern", "associate", "remote", "hybrid", "engineer", "developer"]);
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length > 2);

function jobSeniority(title: string, yrs: number | null): string {
  const t = title.toLowerCase();
  if (/\b(intern|trainee|fresher)\b/.test(t)) return "fresher";
  if (/\b(junior|jr\.?|entry|graduate|associate)\b/.test(t)) return "junior";
  if (/\b(principal|staff|architect|head)\b/.test(t)) return "principal";
  if (/\b(lead|manager)\b/.test(t)) return "lead";
  if (/\b(senior|sr\.?)\b/.test(t)) return "senior";
  if (yrs == null) return "unspecified";
  return yrs < 1 ? "fresher" : yrs < 3 ? "junior" : yrs < 5 ? "mid" : yrs < 8 ? "senior" : "lead";
}

/** Split JD into mandatory vs preferred skills by section / inline markers. */
function splitSkills(title: string, desc: string) {
  const req = new Set<string>(), pref = new Set<string>();
  findSkills(title).forEach((d) => req.add(d.name));
  let mode: "req" | "pref" = "req";
  for (const raw of desc.split("\n")) {
    const l = raw.trim(); if (!l) continue;
    const head = l.length < 80;
    if (head && /(preferred|nice[- ]to[- ]have|good[- ]to[- ]have|bonus|desirable|added advantage|plus)\b/i.test(l) && !/[.;]$/.test(l)) mode = "pref";
    else if (head && /^(requirements?|qualifications?|responsibilit|what you|must[- ]have|required|skills|about you)/i.test(l)) mode = "req";
    const inlinePref = /\b(is a plus|are a plus|a plus|bonus|nice to have|good to have|preferred|added advantage)\b/i.test(l);
    for (const d of findSkills(l)) {
      if (req.has(d.name)) continue;
      if (mode === "pref" || inlinePref) pref.add(d.name); else req.add(d.name);
    }
  }
  pref.forEach((p) => { if (req.has(p)) pref.delete(p); });
  return { required: [...req], preferred: [...pref] };
}

export function aggregate(r: Pick<MatchResult, "required_skills" | "missing_mandatory_skills" | "scores">): number {
  const s = r.scores;
  let v = s.technical_skills * 0.4 + s.experience * 0.15 + s.title_relevance * 0.1 + s.seniority_fit * 0.15 + s.industry_relevance * 0.05 + s.project_relevance * 0.15;
  const reqN = r.required_skills.length, missN = r.missing_mandatory_skills.length;
  if (reqN > 0) {
    const cov = 1 - missN / reqN;
    if (cov < 0.5) v = Math.min(v, 55); else if (cov < 0.75) v = Math.min(v, 75); else if (missN > 0) v = Math.min(v, 94);
  }
  if (s.seniority_fit < 40) v = Math.min(v, 60);
  if (s.technical_skills < 40) v = Math.min(v, 50);
  return Math.max(0, Math.min(100, Math.round(v)));
}

/** Deterministic, explainable scoring. No external AI. */
export function scoreJob(p: ResumeProfile, j: JobForMatch): MatchResult {
  const desc = j.description ?? "";
  const thin = desc.length < 80;
  const { required, preferred } = splitSkills(j.title, desc);
  const have = expandSkills(allSkills(p));
  const matched = required.filter((s) => have.has(s));
  const missing = required.filter((s) => !have.has(s));
  const prefMissing = preferred.filter((s) => !have.has(s));
  const prefMatched = preferred.filter((s) => have.has(s));

  const tech = required.length ? Math.round((matched.length / required.length) * 100) : 40;
  const jobMin = j.experience_min ?? inferExperience(desc).min ?? inferExperience(j.experience_text).min;
  const cand = p.total_years_experience ?? 0;
  const exp = jobMin == null ? 70 : jobMin <= cand ? (cand - jobMin > 6 ? 85 : 100) : Math.max(0, 100 - Math.round((jobMin - cand) * 30));
  const jSen = jobSeniority(j.title, jobMin);
  const diff = jSen === "unspecified" ? 0 : lvl(jSen) - lvl(p.seniority);
  const sen = jSen === "unspecified" ? 75 : Math.max(0, 100 - (diff > 0 ? 35 * diff : 15 * -diff));

  const tw = new Set(words(j.title).filter((w) => !STOP.has(w)));
  let title = 10;
  for (const r of [...p.roles, ...p.job_titles]) {
    const rw = words(r).filter((w) => !STOP.has(w));
    if (rw.length) title = Math.max(title, Math.round((rw.filter((w) => tw.has(w)).length / rw.length) * 100));
  }
  if (findSkills(j.title).some((d) => have.has(d.name))) title = Math.max(title, 70);

  const jobInd = industriesIn(`${j.industry ?? ""} ${desc.slice(0, 1500)}`);
  const industry = jobInd.some((i) => p.industries.includes(i)) ? 100 : 50;

  const projSkills = new Set(p.projects.flatMap((x) => findSkills(x.technologies.join(" ") + " " + x.description).map((d) => d.name)));
  const project = !p.projects.length ? Math.round(tech * 0.6)
    : required.length ? Math.round((required.filter((s) => projSkills.has(s)).length / required.length) * 100) : 40;

  const scores = { technical_skills: tech, experience: exp, title_relevance: title, seniority_fit: sen, industry_relevance: industry, project_relevance: project };
  const base = { required_skills: required, missing_mandatory_skills: missing, scores };
  let score = aggregate(base);
  if (!required.length) score = Math.min(score, 60);
  if (thin) score = Math.min(score, 65);

  const parts: string[] = [];
  if (required.length) parts.push(`Matches ${matched.length} of ${required.length} required skills${matched.length ? ` (${matched.slice(0, 6).join(", ")})` : ""}.`);
  else parts.push("No specific required skills were detected in the job text, so the score relies on title and experience.");
  if (missing.length) parts.push(`Missing required: ${missing.slice(0, 6).join(", ")}.`);
  if (prefMatched.length) parts.push(`Also matches preferred: ${prefMatched.slice(0, 4).join(", ")}.`);
  if (jobMin != null) parts.push(jobMin <= cand ? `Job asks ${jobMin}+ years; you have ${cand}.` : `Job asks ${jobMin}+ years; you have ${cand}, a gap of ${Math.round((jobMin - cand) * 10) / 10}.`);
  if (diff > 0) parts.push(`Job level (${jSen}) is above your level (${p.seniority}).`);
  if (diff < -1) parts.push(`Job level (${jSen}) is below your level (${p.seniority}).`);
  if (thin) parts.push("Job description is very short, so the score is capped.");
  const recommendation = score >= 85 ? "Highly relevant opportunity." : score >= 70 ? "Good fit. Consider closing the missing skills." : score >= 50 ? "Partial fit. Significant gaps." : "Weak fit.";

  return { required_skills: required, preferred_skills: preferred, required_experience_years: jobMin ?? null, job_seniority: jSen, matched_skills: matched,
    missing_mandatory_skills: missing, missing_optional_skills: prefMissing, scores, explanation: parts.join(" "), recommendation, score };
}

export async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const out: PromiseSettledResult<R>[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; try { out[k] = { status: "fulfilled", value: await fn(items[k]) }; } catch (e) { out[k] = { status: "rejected", reason: e }; } }
  }));
  return out;
}
