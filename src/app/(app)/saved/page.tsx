"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, ExternalLink, Trash2 } from "lucide-react";
import { Button, Card, Empty, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { fmtDate } from "@/components/hooks";
import { api } from "@/lib/client-api";

export default function Saved() {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api("/api/applications").then((d) => setRows(d.saved)).catch((e) => setErr(e.message)); }, []);
  async function remove(jobId: string) { setRows(rows!.filter((r) => r.job_id !== jobId)); await api("/api/applications", { method: "PUT", json: { job_id: jobId, saved: false } }).catch((e) => setErr(e.message)); }
  return (<>
    <PageHeader title="Saved Jobs" desc="Jobs you bookmarked." />
    {err && <ErrorBox>{err}</ErrorBox>}
    {!rows && !err ? <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div> : rows?.length === 0 ? <Empty title="No saved jobs" icon={<Bookmark size={32} />}>Save jobs from Job Discovery to keep them here.</Empty> :
      <div className="space-y-3">{rows?.map((r) => (<Card key={r.id} className="flex items-center gap-4 p-4">
        <div className="min-w-0 flex-1"><Link href={`/jobs/${r.job_id}`} className="font-medium hover:text-indigo-600">{r.jobs?.title}</Link><div className="text-sm text-slate-500">{r.jobs?.company} · {r.jobs?.location} · {fmtDate(r.jobs?.posted_at)}</div>{r.notes && <p className="mt-1 text-xs text-slate-500">Note: {r.notes}</p>}</div>
        <a href={r.jobs?.url} target="_blank" rel="noopener noreferrer"><Button size="sm">Apply <ExternalLink size={13} /></Button></a>
        <Button size="sm" variant="ghost" onClick={() => remove(r.job_id)} aria-label="Remove"><Trash2 size={15} /></Button></Card>))}</div>}
  </>);
}
