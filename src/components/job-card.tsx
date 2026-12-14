"use client";
import Link from "next/link";
import { useState } from "react";
import { Bookmark, BookmarkCheck, ExternalLink, MapPin, Building2, Clock, Banknote, Briefcase } from "lucide-react";
import { Badge, Button, Card, Chips, ScoreBadge } from "@/components/ui";
import { api } from "@/lib/client-api";
import { fmtDate } from "./hooks";

export const STATUSES = ["interested", "saved", "applied", "interview", "rejected", "offer"] as const;
export const statusTone: Record<string, any> = { interested: "blue", saved: "indigo", applied: "amber", interview: "green", rejected: "red", offer: "green" };

export function JobCard({ job }: { job: any }) {
  const [saved, setSaved] = useState(!!job.saved);
  const [status, setStatus] = useState<string | null>(job.application?.status ?? null);
  const [busy, setBusy] = useState(false);
  async function toggleSave() {
    setBusy(true);
    try { await api("/api/applications", { method: "PUT", json: { job_id: job.id, saved: !saved } }); setSaved(!saved); } finally { setBusy(false); }
  }
  async function setApp(s: string) {
    setStatus(s);
    await api("/api/applications", { method: "PUT", json: { job_id: job.id, status: s } }).catch(() => setStatus(job.application?.status ?? null));
  }
  const meta = [
    job.location && [MapPin, job.location], job.workplace_type && [Building2, job.workplace_type], job.employment_type && [Briefcase, job.employment_type],
    job.experience_text && [Clock, job.experience_text], job.salary_text && [Banknote, job.salary_text],
  ].filter(Boolean) as [any, string][];
  return (
    <Card className="p-5 transition hover:shadow-md">
      <div className="flex gap-4">
        {job.company_logo ? /* eslint-disable-next-line @next/next/no-img-element */
          <img src={job.company_logo} alt="" className="h-12 w-12 flex-none rounded-lg border border-slate-200 object-contain" /> :
          <div className="grid h-12 w-12 flex-none place-items-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-500">{(job.company ?? "?").slice(0, 1).toUpperCase()}</div>}
        <div className="min-w-0 flex-1">
          <Link href={`/jobs/${job.id}`} className="block truncate text-base font-semibold text-slate-900 hover:text-indigo-600">{job.title}</Link>
          <div className="text-sm text-slate-600">{job.company ?? "Company not listed"}{job.posted_at && <span className="text-slate-400"> · {fmtDate(job.posted_at)}</span>}</div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs capitalize text-slate-500">
            {meta.map(([Icon, t], i) => <span key={i} className="inline-flex items-center gap-1"><Icon size={13} />{t}</span>)}</div>
        </div>
        <ScoreBadge score={job.score ?? 0} />
      </div>
      {job.explanation && <p className="mt-3 line-clamp-3 text-sm text-slate-600">{job.explanation}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {job.matched_skills?.length > 0 && <div><div className="mb-1 text-xs font-medium text-slate-500">Matched skills</div><Chips items={job.matched_skills} tone="green" max={6} /></div>}
        {job.missing_skills?.length > 0 && <div><div className="mb-1 text-xs font-medium text-slate-500">Missing skills</div><Chips items={job.missing_skills} tone="red" max={5} /></div>}
      </div>
      {job.required_skills?.length > 0 && <div className="mt-3"><div className="mb-1 text-xs font-medium text-slate-500">Required skills</div><Chips items={job.required_skills} max={8} /></div>}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <a href={job.url} target="_blank" rel="noopener noreferrer"><Button size="sm">Apply <ExternalLink size={13} /></Button></a>
        <Link href={`/jobs/${job.id}`}><Button size="sm" variant="outline">Details</Button></Link>
        <Button size="sm" variant="ghost" onClick={toggleSave} disabled={busy} aria-label="Save job">{saved ? <BookmarkCheck size={15} className="text-indigo-600" /> : <Bookmark size={15} />}{saved ? "Saved" : "Save"}</Button>
        <select value={status ?? ""} onChange={(e) => e.target.value && setApp(e.target.value)} className="ml-auto h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs capitalize" aria-label="Application status">
          <option value="">Track status…</option>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        {status && <Badge tone={statusTone[status]} className="capitalize">{status}</Badge>}
      </div>
    </Card>
  );
}
