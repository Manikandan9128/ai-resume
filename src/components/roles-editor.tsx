"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Badge, Button, Input } from "@/components/ui";
import { api } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const CATS: [string, string][] = [["primary", "Primary roles"], ["secondary", "Secondary roles"], ["related", "Related titles"], ["alternative", "Alternative careers"], ["custom", "Your custom roles"]];

export function RolesEditor({ resumeId, roles, onChange }: { resumeId: string; roles: any[]; onChange: (r: any[]) => void }) {
  const [title, setTitle] = useState(""); const [err, setErr] = useState<string | null>(null);
  async function toggle(r: any) {
    onChange(roles.map((x) => x.id === r.id ? { ...x, is_selected: !x.is_selected } : x));
    await api("/api/roles", { method: "PATCH", json: { id: r.id, is_selected: !r.is_selected } }).catch((e) => setErr(e.message));
  }
  async function remove(r: any) {
    onChange(roles.filter((x) => x.id !== r.id));
    await api(`/api/roles?id=${r.id}`, { method: "DELETE" }).catch((e) => setErr(e.message));
  }
  async function add() {
    if (title.trim().length < 2) return;
    try { const { role } = await api("/api/roles", { method: "POST", json: { resume_id: resumeId, title } }); onChange([...roles.filter((x) => x.id !== role.id), role]); setTitle(""); setErr(null); }
    catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="space-y-5">
      {CATS.map(([cat, label]) => { const list = roles.filter((r) => r.category === cat); if (!list.length) return null; return (
        <div key={cat}><div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
          <div className="flex flex-wrap gap-2">{list.map((r) => (
            <span key={r.id} title={r.rationale ?? ""} className={cn("inline-flex items-center gap-1 rounded-full border py-1 pl-3 pr-1 text-sm transition", r.is_selected ? "border-indigo-300 bg-indigo-50 text-indigo-800" : "border-slate-200 bg-white text-slate-500")}>
              <button onClick={() => toggle(r)} className="font-medium" aria-pressed={r.is_selected}>{r.title}</button>
              <button onClick={() => remove(r)} aria-label={`Remove ${r.title}`} className="rounded-full p-1 hover:bg-black/5"><X size={13} /></button></span>))}</div></div>); })}
      <div className="flex max-w-md gap-2"><Input placeholder="Add custom role, e.g. Webflow Developer" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <Button onClick={add} variant="outline"><Plus size={15} />Add</Button></div>
      {err && <Badge tone="red">{err}</Badge>}
      <p className="text-xs text-slate-500">Click a role to include or exclude it from the search. Hover for the AI rationale. {roles.filter((r) => r.is_selected).length} selected.</p>
    </div>
  );
}
