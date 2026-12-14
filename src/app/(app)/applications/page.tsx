"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { Badge, Card, Empty, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { STATUSES, statusTone } from "@/components/job-card";
import { api } from "@/lib/client-api";

export default function Applications() {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api("/api/applications").then((d) => setRows(d.applications)).catch((e) => setErr(e.message)); }, []);
  async function setStatus(r: any, status: string) {
    setRows(rows!.map((x) => x.id === r.id ? { ...x, status } : x));
    await api("/api/applications", { method: "PUT", json: { job_id: r.job_id, status } }).catch((e) => setErr(e.message));
  }
  return (<>
    <PageHeader title="Applications" desc="Track every job from interested to offer." />
    {err && <ErrorBox>{err}</ErrorBox>}
    {!rows && !err ? <Skeleton className="h-64" /> : rows?.length === 0 ? <Empty title="No tracked applications" icon={<ClipboardList size={32} />}>Set a status on any job to track it here.</Empty> : (<>
      <div className="mb-4 flex flex-wrap gap-2">{STATUSES.map((s) => <Badge key={s} tone={statusTone[s]} className="capitalize">{s}: {rows?.filter((r) => r.status === s).length}</Badge>)}</div>
      <Card className="divide-y divide-slate-100">{rows?.map((r) => (<div key={r.id} className="flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1"><Link href={`/jobs/${r.job_id}`} className="font-medium hover:text-indigo-600">{r.jobs?.title}</Link><div className="text-sm text-slate-500">{r.jobs?.company}{r.applied_at && ` · applied ${new Date(r.applied_at).toLocaleDateString()}`}</div>{r.notes && <p className="mt-1 text-xs text-slate-500">{r.notes}</p>}</div>
        <select value={r.status} onChange={(e) => setStatus(r, e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm capitalize" aria-label="Status">{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>))}</Card></>)}
  </>);
}
