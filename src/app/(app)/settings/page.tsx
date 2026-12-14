"use client";
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { Button, Card, ErrorBox, Input, Label, PageHeader, Spinner } from "@/components/ui";
import { useResume } from "@/components/hooks";
import { api } from "@/lib/client-api";
import { defaultFilters } from "@/lib/filters";

export default function SettingsPage() {
  const { data, reload } = useResume();
  const [hint, setHint] = useState<string | null>(null);
  const [has, setHas] = useState<boolean | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { api("/api/settings").then((s) => { setHas(s.hasToken); setHint(s.hint); }).catch((e) => setMsg({ ok: false, text: e.message })); }, []);

  async function save() {
    setBusy(true); setMsg(null);
    try { const r = await api("/api/settings", { method: "PUT", json: { token } }); setHas(true); setHint(r.hint); setToken(""); setMsg({ ok: true, text: "Apify token saved." }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  async function test() {
    setBusy(true); setMsg(null);
    try { const r = await api("/api/settings/test", { method: "POST" }); setMsg({ ok: true, text: `Connected as ${r.user}. Actor ${r.actor} is available.` }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  async function remove() {
    if (!confirm("Remove your saved Apify token?")) return;
    await api("/api/settings", { method: "DELETE" }); setHas(false); setHint(null); setMsg({ ok: true, text: "Token removed." });
  }
  return (<>
    <PageHeader title="Settings" />
    <div className="max-w-2xl space-y-6">
      <Card className="p-5">
        <div className="mb-1 flex items-center justify-between"><h2 className="text-sm font-semibold">Apify API token</h2>
          {has !== null && <span className={has ? "flex items-center gap-1 text-xs text-emerald-600" : "flex items-center gap-1 text-xs text-red-600"}>{has ? <><Check size={13} />Saved {hint}</> : <><X size={13} />Not set</>}</span>}</div>
        <p className="mb-3 text-sm text-slate-500">Used to collect LinkedIn job listings. Get it from Apify → Settings → API &amp; Integrations. The token is stored on the server and never shown again.</p>
        <Label htmlFor="tok">{has ? "Replace token" : "Token"}</Label>
        <div className="flex gap-2"><Input id="tok" type="password" autoComplete="off" placeholder="apify_api_..." value={token} onChange={(e) => setToken(e.target.value)} />
          <Button onClick={save} disabled={busy || token.trim().length < 10}>{busy && <Spinner />}Save</Button></div>
        <div className="mt-3 flex gap-2"><Button variant="outline" size="sm" onClick={test} disabled={busy || !has}>Test connection</Button>
          {has && <Button variant="ghost" size="sm" onClick={remove}>Remove token</Button>}</div>
        {msg && <div className="mt-3">{msg.ok ? <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg.text}</div> : <ErrorBox>{msg.text}</ErrorBox>}</div>}
      </Card>
      <Card className="p-5"><h2 className="mb-2 text-sm font-semibold">Filter preferences</h2><Button variant="outline" size="sm" onClick={async () => { await api("/api/preferences", { method: "PUT", json: defaultFilters() }); setMsg({ ok: true, text: "Filters reset." }); }}>Reset saved filters</Button></Card>
      <Card className="p-5"><h2 className="mb-2 text-sm font-semibold">Your data</h2><p className="mb-3 text-sm text-slate-500">Delete your resume, its analysis, roles and match scores permanently.</p>
        <Button variant="danger" disabled={!data?.resume} onClick={async () => { if (!confirm("Delete resume and all derived data?")) return; await api(`/api/resume/${data.resume.id}`, { method: "DELETE" }); await reload(); setMsg({ ok: true, text: "Resume deleted." }); }}>Delete resume</Button></Card>
    </div></>);
}
