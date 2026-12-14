"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Check, X } from "lucide-react";
import { Badge, Button, Card, Chips, ErrorBox, ScoreBadge, Skeleton, Textarea } from "@/components/ui";
import { STATUSES, statusTone } from "@/components/job-card";
import { fmtDate } from "@/components/hooks";
import { api } from "@/lib/client-api";

const Row = ({ l, v }: { l: string; v?: string | null }) => v ? <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0"><span className="text-slate-500">{l}</span><span className="text-right font-medium capitalize">{v}</span></div> : null;

export default function JobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [d, setD] = useState<any>(null); const [err, setErr] = useState<string | null>(null);
  const [status, setStatus] = useState(""); const [notes, setNotes] = useState(""); const [saved, setSaved] = useState(false); const [msg, setMsg] = useState("");
  useEffect(() => { api(`/api/jobs/${id}`).then((x) => { setD(x); setStatus(x.match?.application?.status ?? ""); setNotes(x.match?.application?.notes ?? x.match?.saved?.notes ?? ""); setSaved(!!x.match?.saved); }).catch((e) => setErr(e.message)); }, [id]);
  if (err) return <ErrorBox>{err}</ErrorBox>;
  if (!d) return <div className="space-y-4"><Skeleton className="h-32" /><Skeleton className="h-96" /></div>;
  const { job, match, profile } = d;
  const mySkills = new Set<string>((profile?.skills ?? []).map((s: string) => s.toLowerCase()));
  const matched = new Set<string>((match?.matched_skills ?? []).map((s: string) => s.toLowerCase()));
  const track = async (patch: object) => { try { await api("/api/applications", { method: "PUT", json: { job_id: id, ...patch } }); setMsg("Saved"); setTimeout(() => setMsg(""), 1500); } catch (e) { setErr((e as Error).message); } };
  return (
    <>
      <Link href="/discover" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft size={14} />Back to jobs</Link>
      <Card className="mb-6 p-6"><div className="flex flex-wrap items-start gap-5">
        {job.company_logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={job.company_logo} alt="" className="h-14 w-14 rounded-lg border object-contain" />}
        <div className="min-w-0 flex-1"><h1 className="text-xl font-semibold">{job.title}</h1><div className="text-slate-600">{job.company}{job.location && ` · ${job.location}`}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">{[job.workplace_type, job.employment_type, job.experience_text, job.salary_text, job.posted_at && fmtDate(job.posted_at)].filter(Boolean).map((t: string) => <Badge key={t} className="capitalize">{t}</Badge>)}</div></div>
        {match && <ScoreBadge score={match.score} size="lg" />}</div>
        <div className="mt-5 flex flex-wrap items-center gap-2"><a href={job.url} target="_blank" rel="noopener noreferrer"><Button>Apply Now <ExternalLink size={14} /></Button></a>
          <Button variant="outline" onClick={() => { setSaved(!saved); track({ saved: !saved }); }}>{saved ? "Saved ✓" : "Save job"}</Button>
          <select value={status} onChange={(e) => { setStatus(e.target.value); track({ status: e.target.value }); }} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm capitalize" aria-label="Status"><option value="">Track status…</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          {status && <Badge tone={statusTone[status]} className="capitalize">{status}</Badge>}{msg && <span className="text-xs text-emerald-600">{msg}</span>}</div></Card>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {match && <Card className="p-6"><h2 className="mb-2 font-semibold">AI match explanation</h2><p className="text-sm text-slate-700">{match.explanation}</p>
            {match.recommendation && <p className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm font-medium text-indigo-800">{match.recommendation}</p>}
            {match.breakdown && !match.skipped && <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">{Object.entries({ "Technical skills": "technical_skills", Experience: "experience", "Title relevance": "title_relevance", "Seniority fit": "seniority_fit", Industry: "industry_relevance", Projects: "project_relevance" }).map(([l, k]) => (
              <div key={k}><div className="flex justify-between text-xs text-slate-500"><span>{l}</span><span>{match.breakdown[k]}</span></div><div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${match.breakdown[k]}%` }} /></div></div>))}</div>}</Card>}
          <Card className="p-6"><h2 className="mb-3 font-semibold">Job description</h2>{job.description ? <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{job.description}</div> : <p className="text-sm text-slate-500">No description was provided by the source.</p>}</Card>
          {job.company_info && <Card className="p-6"><h2 className="mb-3 font-semibold">About the company</h2><p className="whitespace-pre-wrap text-sm text-slate-700">{job.company_info}</p></Card>}
        </div>
        <div className="space-y-6">
          <Card className="p-5"><h2 className="mb-3 text-sm font-semibold">Resume vs job</h2>
            {job.required_skills?.length > 0 ? <ul className="space-y-1.5 text-sm">{job.required_skills.map((s: string) => { const ok = matched.has(s.toLowerCase()) || mySkills.has(s.toLowerCase()); return (
              <li key={s} className="flex items-center gap-2">{ok ? <Check size={15} className="text-emerald-600" /> : <X size={15} className="text-red-500" />}<span>{s}</span><span className="ml-auto text-xs text-slate-400">{ok ? "on resume" : "missing"}</span></li>); })}</ul> : <p className="text-sm text-slate-500">Required skills not extracted for this job.</p>}
            {match?.missing_mandatory_skills?.length > 0 && <div className="mt-4"><div className="mb-1 text-xs font-medium text-slate-500">Missing mandatory</div><Chips items={match.missing_mandatory_skills} tone="red" /></div>}
            {match?.matched_skills?.length > 0 && <div className="mt-4"><div className="mb-1 text-xs font-medium text-slate-500">Matched</div><Chips items={match.matched_skills} tone="green" /></div>}</Card>
          {job.preferred_skills?.length > 0 && <Card className="p-5"><h2 className="mb-3 text-sm font-semibold">Preferred skills</h2><Chips items={job.preferred_skills} /></Card>}
          <Card className="p-5"><h2 className="mb-2 text-sm font-semibold">Details</h2>
            <Row l="Experience" v={job.experience_text ?? (job.experience_min != null ? `${job.experience_min}+ years` : null)} /><Row l="Location" v={job.location} /><Row l="Workplace" v={job.workplace_type} /><Row l="Type" v={job.employment_type} /><Row l="Salary" v={job.salary_text} /><Row l="Industry" v={job.industry} />
            {profile && <Row l="Your experience" v={`${profile.years ?? 0} yrs · ${profile.seniority}`} />}</Card>
          <Card className="p-5"><h2 className="mb-2 text-sm font-semibold">Personal notes</h2><Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Recruiter, deadlines, follow-ups…" />
            <Button size="sm" className="mt-2" onClick={() => track({ notes })}>Save notes</Button></Card>
        </div>
      </div>
    </>
  );
}
