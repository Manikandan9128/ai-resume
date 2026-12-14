"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { UploadCloud, FileText, Trash2, ArrowRight } from "lucide-react";
import { Button, Card, Chips, Empty, ErrorBox, PageHeader, Progress, Skeleton, Spinner } from "@/components/ui";
import { RolesEditor } from "@/components/roles-editor";
import { useResume } from "@/components/hooks";
import { api } from "@/lib/client-api";

export default function ResumePage() {
  const { data, loading, error, reload, setData } = useResume();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setErr(null);
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "pdf" && ext !== "docx") return setErr("Only PDF or DOCX files are allowed.");
    if (file.size > 5 * 1024 * 1024) return setErr("File is larger than 5 MB.");
    setBusy(true);
    try { const fd = new FormData(); fd.append("file", file); await api("/api/resume", { method: "POST", body: fd }); await reload(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function del() {
    if (!confirm("Delete this resume, its analysis, suggested roles and all match scores? This cannot be undone.")) return;
    await api(`/api/resume/${data.resume.id}`, { method: "DELETE" }).catch((e) => setErr(e.message));
    await reload();
  }
  const a = data?.analysis; const r = data?.resume;
  return (
    <>
      <PageHeader title="Resume Analysis" desc="Upload your resume. AI reads your real skills and projects, not just your job title."
        actions={r && <Button variant="danger" onClick={del}><Trash2 size={15} />Delete resume</Button>} />
      {(error || err) && <div className="mb-4"><ErrorBox>{err ?? error}</ErrorBox></div>}
      {loading ? <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div> : (
        <div className="space-y-6">
          {(!r || busy) && (
            <Card className={`border-2 border-dashed p-10 text-center transition ${drag ? "border-indigo-500 bg-indigo-50/50" : "border-slate-300"}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) upload(f); }}>
              {busy ? <div className="mx-auto max-w-sm"><Spinner className="mx-auto mb-3 h-6 w-6 text-indigo-600" /><div className="mb-3 text-sm font-medium">Reading and analyzing your resume…</div><Progress value={60} /><p className="mt-2 text-xs text-slate-500">This takes 20–60 seconds.</p></div> : <>
                <UploadCloud className="mx-auto mb-3 text-slate-400" size={36} />
                <div className="font-medium">Drag and drop your resume</div><div className="mt-1 text-sm text-slate-500">PDF or DOCX, up to 5 MB</div>
                <Button className="mt-4" onClick={() => input.current?.click()}>Choose file</Button></>}
              <input ref={input} type="file" hidden accept=".pdf,.docx" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            </Card>)}
          {r && !busy && (<>
            <Card className="flex items-center gap-3 p-4"><FileText className="text-indigo-600" /><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{r.file_name}</div>
              <div className="text-xs text-slate-500">{(r.file_size / 1024).toFixed(0)} KB · uploaded {new Date(r.created_at).toLocaleDateString()}</div></div>
              <Button variant="outline" size="sm" onClick={() => input.current?.click()}>Replace</Button>
              <input ref={input} type="file" hidden accept=".pdf,.docx" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} /></Card>
            {a ? (<>
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-lg font-semibold">{a.candidate_name ?? "Candidate"}</h2><p className="mt-2 max-w-3xl text-sm text-slate-600">{a.summary}</p></div>
                  <div className="flex gap-6 text-center"><div><div className="text-2xl font-semibold">{a.total_years_experience ?? 0}</div><div className="text-xs text-slate-500">years exp.</div></div>
                    <div><div className="text-2xl font-semibold capitalize">{a.seniority}</div><div className="text-xs text-slate-500">seniority</div></div></div></div>
              </Card>
              <div className="grid gap-4 md:grid-cols-2">
                {([["Job titles held", a.job_titles], ["Programming languages", a.programming_languages], ["Frameworks & platforms", a.frameworks_platforms], ["Tools & technologies", a.tools_technologies], ["Other technical skills", a.technical_skills], ["Certifications", a.certifications], ["Industries", a.industries]] as [string, string[]][]).filter(([, v]) => v?.length).map(([t, v]) => (
                  <Card key={t} className="p-5"><h3 className="mb-3 text-sm font-semibold">{t}</h3><Chips items={v} tone="indigo" /></Card>))}
              </div>
              {a.projects?.length > 0 && <Card className="p-5"><h3 className="mb-3 text-sm font-semibold">Projects</h3><div className="space-y-3">{a.projects.map((p: any, i: number) => (
                <div key={i} className="rounded-lg border border-slate-100 p-3"><div className="text-sm font-medium">{p.name}</div><p className="mt-0.5 text-sm text-slate-600">{p.description}</p>{p.technologies?.length > 0 && <div className="mt-2"><Chips items={p.technologies} /></div>}</div>))}</div></Card>}
              {a.education?.length > 0 && <Card className="p-5"><h3 className="mb-3 text-sm font-semibold">Education</h3><ul className="space-y-1 text-sm text-slate-600">{a.education.map((e: any, i: number) => <li key={i}>{e.degree} — {e.institution}{e.year ? ` (${e.year})` : ""}</li>)}</ul></Card>}
              <Card className="p-6"><h2 className="mb-1 text-lg font-semibold">Suggested job roles</h2><p className="mb-4 text-sm text-slate-500">Generated from your skills and projects. Edit before searching.</p>
                <RolesEditor resumeId={r.id} roles={data.roles} onChange={(roles) => setData({ ...data, roles })} /></Card>
              <div className="flex justify-end"><Link href="/discover"><Button>Continue to job discovery <ArrowRight size={15} /></Button></Link></div>
            </>) : <Empty title="No analysis yet">Upload failed to produce an analysis. Replace the resume to retry.</Empty>}
          </>)}
        </div>)}
    </>
  );
}
