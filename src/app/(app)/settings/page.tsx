"use client";
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { Button, Card, PageHeader } from "@/components/ui";
import { useResume } from "@/components/hooks";
import { api } from "@/lib/client-api";
import { defaultFilters } from "@/lib/filters";

export default function SettingsPage() {
  const [cfg, setCfg] = useState<any>(null); const { data, reload } = useResume(); const [msg, setMsg] = useState("");
  useEffect(() => { api("/api/config").then(setCfg).catch(() => {}); }, []);
  const items = cfg ? [["Supabase", cfg.supabase], ["Anthropic API key", cfg.anthropic], ["Apify API token", cfg.apifyToken], ["Apify actor ID", cfg.apifyActor]] : [];
  return (<>
    <PageHeader title="Settings" />
    <div className="max-w-2xl space-y-6">
      <Card className="p-5"><h2 className="mb-3 text-sm font-semibold">Integration status</h2><ul className="space-y-2 text-sm">{items.map(([l, ok]) => <li key={l as string} className="flex items-center justify-between"><span>{l}</span><span className={ok ? "flex items-center gap-1 text-emerald-600" : "flex items-center gap-1 text-red-600"}>{ok ? <><Check size={14} />Configured</> : <><X size={14} />Missing</>}</span></li>)}</ul>
        <p className="mt-3 text-xs text-slate-500">Secrets live in server environment variables and are never sent to the browser. Actor ID: <code>APIFY_LINKEDIN_JOBS_ACTOR_ID</code>.</p></Card>
      <Card className="p-5"><h2 className="mb-2 text-sm font-semibold">Filter preferences</h2><Button variant="outline" size="sm" onClick={async () => { await api("/api/preferences", { method: "PUT", json: defaultFilters() }); setMsg("Filters reset."); }}>Reset saved filters</Button>{msg && <span className="ml-3 text-xs text-emerald-600">{msg}</span>}</Card>
      <Card className="p-5"><h2 className="mb-2 text-sm font-semibold">Your data</h2><p className="mb-3 text-sm text-slate-500">Delete your resume, its analysis, roles and match scores permanently.</p>
        <Button variant="danger" disabled={!data?.resume} onClick={async () => { if (!confirm("Delete resume and all derived data?")) return; await api(`/api/resume/${data.resume.id}`, { method: "DELETE" }); await reload(); setMsg("Resume deleted."); }}>Delete resume</Button></Card>
    </div></>);
}
