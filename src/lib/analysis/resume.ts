import { ROLE_DEFS, expandSkills, findSkills, industriesIn } from "./skills";

type Role = { title: string; rationale: string };
export type ResumeAnalysis = {
  candidate_name: string | null; summary: string; total_years_experience: number;
  seniority: "fresher" | "junior" | "mid" | "senior" | "lead" | "principal";
  job_titles: string[]; technical_skills: string[]; programming_languages: string[];
  frameworks_platforms: string[]; tools_technologies: string[]; certifications: string[];
  education: { degree: string; institution: string; year: string | null }[];
  projects: { name: string; description: string; technologies: string[] }[];
  industries: string[];
  roles: { primary: Role[]; secondary: Role[]; related: Role[]; alternative: Role[] };
};

const HEAD = /^(work\s+)?(professional\s+)?(experience|employment(\s+history)?|work\s+history|projects?|academic\s+projects?|personal\s+projects?|education|academics|(technical\s+)?skills|certifications?|courses|(professional\s+)?summary|profile|(career\s+)?objective|achievements)\s*:?$/i;

function sections(text: string) {
  const out: Record<string, string[]> = { top: [] };
  let cur = "top";
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    if (l && l.length < 35 && HEAD.test(l.replace(/[^a-zA-Z\s:]/g, "").trim())) {
      const k = l.toLowerCase();
      cur = /project/.test(k) ? "projects" : /experience|employment|work/.test(k) ? "experience" : /education|academic/.test(k) ? "education"
        : /skill/.test(k) ? "skills" : /certif|course/.test(k) ? "certs" : /summary|profile|objective/.test(k) ? "summary" : "other";
      out[cur] ??= [];
      continue;
    }
    (out[cur] ??= []).push(l);
  }
  return out;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function toMonths(s: string, isEnd: boolean): number | null {
  const t = s.toLowerCase().trim();
  if (/present|current|now|till date|ongoing/.test(t)) { const d = new Date(); return d.getFullYear() * 12 + d.getMonth(); }
  const y = t.match(/(\d{4})/); if (!y) return null;
  const year = +y[1]; if (year < 1985 || year > new Date().getFullYear() + 1) return null;
  const mi = MONTHS.findIndex((m) => t.startsWith(m));
  if (mi >= 0) return year * 12 + mi;
  const num = t.match(/^(\d{1,2})\s*\//); if (num) return year * 12 + Math.min(11, +num[1] - 1);
  return year * 12 + 6 + (isEnd ? 0 : 0);
}
export function yearsFromRanges(text: string): number {
  const re = /([A-Za-z]{3,9}\.?,?\s*\d{4}|\d{1,2}\/\d{4}|\b\d{4})\s*(?:-|–|—|to)\s*([A-Za-z]{3,9}\.?,?\s*\d{4}|\d{1,2}\/\d{4}|\b\d{4}|present|current|now|till date|ongoing)/gi;
  const spans: [number, number, number][] = [];
  for (const m of text.matchAll(re)) {
    const a = toMonths(m[1], false), b = toMonths(m[2], true);
    if (a == null || b == null || b < a || b - a > 12 * 40) continue;
    const ctx = text.slice(Math.max(0, (m.index ?? 0) - 100), m.index ?? 0);
    spans.push([a, b, /intern/i.test(ctx + m[0]) ? 0.5 : 1]);
  }
  spans.sort((x, y) => x[0] - y[0]);
  let total = 0, curS = -1, curE = -1, w = 1;
  for (const [s, e, wt] of spans) {
    if (curE < 0) { curS = s; curE = e; w = wt; }
    else if (s <= curE) { curE = Math.max(curE, e); w = Math.min(w, wt); }
    else { total += (curE - curS) * w; curS = s; curE = e; w = wt; }
  }
  if (curE >= 0) total += (curE - curS) * w;
  return Math.round((total / 12) * 10) / 10;
}

const TITLE_RE = /\b(developer|engineer|designer|manager|analyst|intern|architect|consultant|specialist|lead|administrator|programmer|executive|associate|officer)\b/i;
const DEGREE_RE = /\b(b\.?\s?tech|b\.?e\b|bachelor|master|m\.?\s?tech|mba|bca|mca|b\.?\s?sc|m\.?\s?sc|diploma|ph\.?d|b\.?com|m\.?com)/i;

export function analyzeResume(text: string): ResumeAnalysis {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const sec = sections(text);
  const name = lines.slice(0, 6).find((l) => /^[A-Za-z][A-Za-z.'\- ]{2,40}$/.test(l) && l.split(/\s+/).length <= 4 && !TITLE_RE.test(l) && !HEAD.test(l)) ?? null;

  const expText = (sec.experience ?? []).join("\n");
  let years = yearsFromRanges(expText || [...(sec.top ?? []), ...(sec.other ?? []), ...(sec.projects ?? [])].join("\n"));
  const explicit = [...text.matchAll(/(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years|yrs)\s+(?:of\s+)?(?:\w+\s+){0,2}experience/gi)].map((m) => +m[1]);
  if (explicit.length) years = Math.max(years, Math.min(40, ...[Math.max(...explicit)]));
  const seniority = years < 1 ? "fresher" : years < 2.5 ? "junior" : years < 5 ? "mid" : years < 8 ? "senior" : years < 12 ? "lead" : "principal";

  const found = findSkills(text);
  const by = (c: string) => found.filter((d) => d.cat === c).map((d) => d.name);
  const titles = [...new Set((expText ? sec.experience : lines).filter((l) => l.length < 60 && TITLE_RE.test(l) && !/^[•\-*]/.test(l)).map((l) => l.replace(/\s*[|,@–-].*$/, "").trim()).filter((l) => l.length > 3))].slice(0, 6);

  const certs = [...new Set([...(sec.certs ?? []), ...lines.filter((l) => /certif/i.test(l))].filter((l) => l.length > 3 && l.length < 120))].slice(0, 10);

  const eduLines = sec.education?.length ? sec.education : lines.filter((l) => DEGREE_RE.test(l));
  const education = eduLines.map((l, i) => ({ l, i })).filter(({ l }) => DEGREE_RE.test(l)).slice(0, 4).map(({ l, i }) => {
    const inst = [l, eduLines[i + 1] ?? "", eduLines[i - 1] ?? ""].find((x) => /(university|college|institute|school|academy)/i.test(x)) ?? "";
    return { degree: l.slice(0, 100), institution: inst === l ? "" : inst.slice(0, 100), year: l.match(/(19|20)\d{2}/)?.[0] ?? eduLines[i + 1]?.match(/(19|20)\d{2}/)?.[0] ?? null };
  });

  const projects: ResumeAnalysis["projects"] = [];
  const pl = sec.projects ?? [];
  let block: string[] = [];
  const flush = () => {
    if (!block.length) return;
    const body = block.join(" ");
    projects.push({ name: block[0].replace(/^[•\-*\d.)\s]+/, "").slice(0, 80), description: block.slice(1).join(" ").slice(0, 300) || body.slice(0, 300), technologies: findSkills(body).map((d) => d.name) });
    block = [];
  };
  for (const l of pl) { if (!l) flush(); else if (!/^[•\-*]/.test(l) && block.length && l.length < 60 && !/[.]$/.test(l)) { flush(); block.push(l); } else block.push(l); }
  flush();

  const industries = industriesIn(text);
  const have = expandSkills(found.map((d) => d.name));
  const scored = ROLE_DEFS.map((r) => {
    const hit = r.skills.filter((s) => have.has(s));
    return { r, hit, score: hit.length / Math.min(r.skills.length, 5) };
  }).filter((x) => x.hit.length > 0).sort((a, b) => b.score - a.score || b.hit.length - a.hit.length);
  const why = (x: (typeof scored)[number]) => ({ title: x.r.title, rationale: `Resume shows ${x.hit.slice(0, 5).join(", ")}.` });
  const primary = scored.filter((x) => x.score >= 0.6).slice(0, 3);
  const pick = primary.length ? primary : scored.slice(0, 2);
  const used = new Set(pick.map((x) => x.r.title));
  const secondary = scored.filter((x) => !used.has(x.r.title) && x.score >= 0.3).slice(0, 3);
  secondary.forEach((x) => used.add(x.r.title));
  const alternative = scored.filter((x) => !used.has(x.r.title) && x.score >= 0.2).slice(0, 3);
  alternative.forEach((x) => used.add(x.r.title));
  const seen = new Set([...used].map((t) => t.toLowerCase()));
  const related: Role[] = [];
  for (const x of [...pick, ...secondary]) for (const a of x.r.aliases) if (!seen.has(a.toLowerCase())) { seen.add(a.toLowerCase()); related.push({ title: a, rationale: `Alternative title for ${x.r.title}.` }); }
  for (const t of titles) if (!seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); related.push({ title: t, rationale: "Title held in your resume." }); }

  const summarySrc = (sec.summary ?? []).join(" ").trim();
  const summary = summarySrc ? summarySrc.slice(0, 500)
    : `${seniority[0].toUpperCase() + seniority.slice(1)} professional with ${years} years of experience. Skills include ${found.slice(0, 8).map((d) => d.name).join(", ") || "not detected"}.`;

  return {
    candidate_name: name, summary, total_years_experience: years, seniority, job_titles: titles,
    technical_skills: by("skill"), programming_languages: by("language"), frameworks_platforms: by("framework"), tools_technologies: by("tool"),
    certifications: certs, education, projects: projects.slice(0, 8), industries,
    roles: { primary: pick.map(why), secondary: secondary.map(why), related: related.slice(0, 8), alternative: alternative.map(why) },
  };
}
