"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button, Card, Input, Label, Select } from "@/components/ui";
import { EXPERIENCE_BANDS, JOB_TYPES, WORKPLACES, SCORE_BANDS, type Filters } from "@/lib/filters";
import { cn } from "@/lib/utils";

function Multi<T extends string>({ options, value, onChange, labels }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void; labels?: Record<string, string> }) {
  return <div className="flex flex-wrap gap-1.5">{options.map((o) => { const on = value.includes(o); return (
    <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
      className={cn("rounded-full border px-3 py-1 text-xs font-medium capitalize transition", on ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300")}>{labels?.[o] ?? o}</button>); })}</div>;
}
function TagInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [t, setT] = useState("");
  const add = () => { const v = t.trim(); if (v && !value.includes(v)) onChange([...value, v]); setT(""); };
  return <div><div className="flex gap-2"><Input value={t} onChange={(e) => setT(e.target.value)} placeholder={placeholder} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} /><Button type="button" variant="outline" onClick={add} aria-label="Add"><Plus size={15} /></Button></div>
    {value.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{value.map((v) => <span key={v} className="inline-flex items-center gap-1 rounded-md bg-slate-100 py-0.5 pl-2 pr-1 text-xs">{v}<button onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${v}`}><X size={12} /></button></span>)}</div>}</div>;
}
const Sec = ({ label, children }: { label: string; children: React.ReactNode }) => <div><Label>{label}</Label>{children}</div>;

export function FiltersPanel({ f, set, roleOptions }: { f: Filters; set: (f: Filters) => void; roleOptions: string[] }) {
  const u = (p: Partial<Filters>) => set({ ...f, ...p });
  return (
    <Card className="space-y-5 p-5">
      <Sec label="Job role"><Multi options={roleOptions as any} value={f.roles as any} onChange={(v) => u({ roles: v })} />
        <div className="mt-2"><TagInput value={f.roles.filter((r) => !roleOptions.includes(r))} onChange={(custom) => u({ roles: [...f.roles.filter((r) => roleOptions.includes(r)), ...custom] })} placeholder="Custom job title" /></div></Sec>
      <Sec label="Experience required"><Multi options={EXPERIENCE_BANDS} value={f.experience} onChange={(v) => u({ experience: v })} labels={{ fresher: "Fresher", "0-1": "0–1 yrs", "1-3": "1–3 yrs", "3-5": "3–5 yrs", "5-8": "5–8 yrs", "8+": "8+ yrs" }} /></Sec>
      <div className="grid gap-5 sm:grid-cols-2">
        <Sec label="Job type"><Multi options={JOB_TYPES} value={f.jobTypes} onChange={(v) => u({ jobTypes: v })} /></Sec>
        <Sec label="Workplace"><Multi options={WORKPLACES} value={f.workplaces} onChange={(v) => u({ workplaces: v })} labels={{ onsite: "On-site" }} /></Sec>
      </div>
      <Sec label="Location">
        <div className="grid gap-2 sm:grid-cols-3"><Input placeholder="Country" value={f.country} onChange={(e) => u({ country: e.target.value })} /><Input placeholder="State" value={f.state} onChange={(e) => u({ state: e.target.value })} /><Input placeholder="City" value={f.city} onChange={(e) => u({ city: e.target.value })} /></div>
        <label className="mt-2 flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={f.remoteWorldwide} onChange={(e) => u({ remoteWorldwide: e.target.checked })} />Remote worldwide only</label></Sec>
      <Sec label="Salary">
        <div className="grid gap-2 sm:grid-cols-3"><Input type="number" min={0} placeholder="Minimum" value={f.salaryMin ?? ""} onChange={(e) => u({ salaryMin: e.target.value ? +e.target.value : null })} />
          <Input type="number" min={0} placeholder="Maximum" value={f.salaryMax ?? ""} onChange={(e) => u({ salaryMax: e.target.value ? +e.target.value : null })} />
          <Select value={f.currency} onChange={(e) => u({ currency: e.target.value })}><option value="">Any currency</option>{["USD", "INR", "EUR", "GBP"].map((c) => <option key={c}>{c}</option>)}</Select></div>
        <p className="mt-1 text-xs text-slate-400">Jobs without salary info are hidden when a salary filter is set.</p></Sec>
      <Sec label="Match score"><Multi options={SCORE_BANDS} value={f.scoreBands} onChange={(v) => u({ scoreBands: v })} labels={{ "90-100": "90–100%", "80-89": "80–89%", "70-79": "70–79%", "below-70": "Below 70%" }} /></Sec>
      <div className="grid gap-3 sm:grid-cols-3">
        <Sec label="Date posted"><Select className="w-full" value={f.datePosted} onChange={(e) => u({ datePosted: e.target.value as any })}><option value="any">Any time</option><option value="24h">Past 24 hours</option><option value="week">Past week</option><option value="month">Past month</option></Select></Sec>
        <Sec label="Company"><Input value={f.company} onChange={(e) => u({ company: e.target.value })} /></Sec>
        <Sec label="Industry"><Input value={f.industry} onChange={(e) => u({ industry: e.target.value })} /></Sec>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Sec label="Required skills (all)"><TagInput value={f.requiredSkills} onChange={(v) => u({ requiredSkills: v })} placeholder="e.g. Webflow" /></Sec>
        <Sec label="Preferred skills (any)"><TagInput value={f.preferredSkills} onChange={(v) => u({ preferredSkills: v })} placeholder="e.g. Framer" /></Sec>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={f.includeUnevaluated} onChange={(e) => u({ includeUnevaluated: e.target.checked })} />Also show jobs not evaluated by AI (no skill overlap)</label>
    </Card>
  );
}
