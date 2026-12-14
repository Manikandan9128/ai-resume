export type NormalizedJob = {
  external_id: string | null;
  url: string;
  normalized_url: string;
  title: string;
  company: string | null;
  company_logo: string | null;
  company_info: string | null;
  location: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  workplace_type: "remote" | "hybrid" | "onsite" | null;
  employment_type: "full-time" | "part-time" | "contract" | "freelance" | "internship" | null;
  experience_text: string | null;
  experience_min: number | null;
  experience_max: number | null;
  salary_text: string | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  industry: string | null;
  description: string | null;
  posted_at: string | null;
  raw: unknown;
};

const TRACKING = /^(utm_|trk|refid|trackingid|position|pagenum|currentjobid|origin|eboto|lipi|midtoken|midsig)/i;

export function normalizeUrl(input: string): string {
  try {
    const u = new URL(input.trim());
    u.hash = "";
    const host = u.hostname.replace(/^(www|[a-z]{2})\./, "").toLowerCase();
    if (host.endsWith("linkedin.com")) {
      const m = u.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d{6,})/);
      const id = m?.[1] ?? u.searchParams.get("currentJobId");
      if (id) return `https://www.linkedin.com/jobs/view/${id}`;
    }
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    const path = u.pathname.replace(/\/+$/, "");
    const qs = u.searchParams.toString();
    return `${u.protocol}//${host}${path}${qs ? "?" + qs : ""}`.toLowerCase();
  } catch {
    return input.trim().toLowerCase();
  }
}

const pick = (o: Record<string, any>, keys: string[]): any => {
  for (const k of keys) {
    const v = k.split(".").reduce((a: any, p) => (a == null ? a : a[p]), o);
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return null;
};
const s = (v: any): string | null => {
  if (v == null) return null;
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number") return String(v);
  if (typeof v === "object") return s(v.name ?? v.text ?? v.value ?? v.title);
  return null;
};

export function inferWorkplace(...txt: (string | null)[]) {
  const t = txt.filter(Boolean).join(" ").toLowerCase();
  if (/\bhybrid\b/.test(t)) return "hybrid" as const;
  if (/\bremote\b|work from home|wfh|anywhere/.test(t)) return "remote" as const;
  if (/on-?site|onsite|in[- ]office/.test(t)) return "onsite" as const;
  return null;
}
export function inferEmployment(...txt: (string | null)[]) {
  const t = txt.filter(Boolean).join(" ").toLowerCase();
  if (/intern/.test(t)) return "internship" as const;
  if (/freelance/.test(t)) return "freelance" as const;
  if (/contract|temporary|temp\b/.test(t)) return "contract" as const;
  if (/part[- ]?time/.test(t)) return "part-time" as const;
  if (/full[- ]?time|permanent/.test(t)) return "full-time" as const;
  return null;
}
/** Extract years-of-experience range from free text like "3-5 years", "5+ years". */
export function inferExperience(text: string | null): { min: number | null; max: number | null; text: string | null } {
  if (!text) return { min: null, max: null, text: null };
  const range = text.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*\+?\s*(?:years|yrs|yr)/i);
  if (range) return { min: +range[1], max: +range[2], text: range[0] };
  const plus = text.match(/(\d{1,2})\s*\+?\s*(?:years|yrs|yr)\b[^.\n]{0,40}?(?:experience|exp)/i)
    ?? text.match(/(?:minimum|at least|min\.?)\s*(?:of\s*)?(\d{1,2})\s*\+?\s*(?:years|yrs|yr)/i)
    ?? text.match(/(\d{1,2})\s*\+\s*(?:years|yrs|yr)/i);
  if (plus) return { min: +plus[1], max: null, text: plus[0] };
  return { min: null, max: null, text: null };
}
export function parseSalary(txt: string | null) {
  if (!txt) return { min: null, max: null, currency: null };
  const cur = txt.includes("₹") || /\bINR\b|lpa|lakh/i.test(txt) ? "INR"
    : txt.includes("$") || /\bUSD\b/.test(txt) ? "USD"
    : txt.includes("€") || /\bEUR\b/.test(txt) ? "EUR"
    : txt.includes("£") || /\bGBP\b/.test(txt) ? "GBP" : null;
  const nums = [...txt.replace(/,/g, "").matchAll(/(\d+(?:\.\d+)?)\s*([kKmM])?/g)].map((m) => {
    let n = parseFloat(m[1]);
    if (m[2]?.toLowerCase() === "k") n *= 1e3;
    if (m[2]?.toLowerCase() === "m") n *= 1e6;
    return n;
  }).filter((n) => n >= 100);
  return { min: nums[0] ?? null, max: nums[1] ?? nums[0] ?? null, currency: cur };
}
const toDate = (v: any): string | null => {
  if (!v) return null;
  const d = new Date(typeof v === "number" && v < 1e12 ? v * 1000 : v);
  return isNaN(+d) ? null : d.toISOString();
};

/** Tolerant mapper: works across common LinkedIn-jobs actor output shapes. Returns null if unusable. */
export function normalizeItem(item: Record<string, any>): NormalizedJob | null {
  const url = s(pick(item, ["jobUrl", "url", "link", "applyUrl", "job_url", "jobLink", "postUrl"]));
  const title = s(pick(item, ["title", "jobTitle", "positionName", "job_title", "position", "name"]));
  if (!url || !title) return null;
  const description = s(pick(item, ["descriptionText", "description", "jobDescription", "descriptionHtml", "job_description"]));
  const cleanDesc = description ? description.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim() : null;
  const location = s(pick(item, ["location", "jobLocation", "formattedLocation", "job_location"]));
  const employment = s(pick(item, ["employmentType", "contractType", "jobType", "employment_type", "type"]));
  const workplace = s(pick(item, ["workplaceType", "workType", "workplace", "remoteType"]));
  const salaryText = s(pick(item, ["salary", "salaryInfo", "salaryText", "salary_range", "compensation"]))
    ?? (Array.isArray(item.salaryInfo) ? item.salaryInfo.join(" - ") : null);
  const sal = parseSalary(salaryText);
  const expText = s(pick(item, ["experienceLevel", "seniorityLevel", "experience", "seniority_level"]));
  const inferred = inferExperience(cleanDesc);
  const parts = (location ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return {
    external_id: s(pick(item, ["id", "jobId", "job_id", "trackingId"])),
    url,
    normalized_url: normalizeUrl(url),
    title,
    company: s(pick(item, ["companyName", "company", "company_name", "employer"])),
    company_logo: s(pick(item, ["companyLogo", "companyLogoUrl", "logo", "company_logo", "companyLogoUrl"])),
    company_info: s(pick(item, ["companyDescription", "companyInfo", "aboutCompany"])),
    location,
    country: parts.length >= 2 ? parts[parts.length - 1] : null,
    state: parts.length >= 3 ? parts[parts.length - 2] : null,
    city: parts[0] ?? null,
    workplace_type: inferWorkplace(workplace, location, title, cleanDesc?.slice(0, 600) ?? null),
    employment_type: inferEmployment(employment),
    experience_text: expText ? (inferred.text ? `${expText} (${inferred.text})` : expText) : inferred.text,
    experience_min: inferred.min,
    experience_max: inferred.max,
    salary_text: salaryText,
    salary_min: sal.min,
    salary_max: sal.max,
    salary_currency: sal.currency,
    industry: s(pick(item, ["industries", "industry", "companyIndustry", "sector"])),
    description: cleanDesc,
    posted_at: toDate(pick(item, ["postedAt", "publishedAt", "postedDate", "datePosted", "listedAt", "posted_at", "postedTime"])),
    raw: item,
  };
}
