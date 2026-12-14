"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Circle, ArrowRight } from "lucide-react";
import { Badge, Button, Card, PageHeader, Skeleton } from "@/components/ui";
import { JobCard } from "@/components/job-card";
import { useResume } from "@/components/hooks";
import { api } from "@/lib/client-api";
import { defaultFilters } from "@/lib/filters";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const { data: rd, loading } = useResume();
  const [jobs, setJobs] = useState<any>(null);
  const [searches, setSearches] = useState<any[]>([]);
  const [cfg, setCfg] = useState<any>(null);
  useEffect(() => {
    api("/api/jobs", { method: "POST", json: { ...defaultFilters(), minScore: 70 } }).then(setJobs).catch(() => setJobs({ jobs: [], stats: null }));
    api("/api/searches").then((d) => setSearches(d.searches)).catch(() => {});
    api("/api/config").then(setCfg).catch(() => {});
  }, []);
  const hasResume = !!rd?.resume, hasAnalysis = !!rd?.analysis;
  const hasRoles = (rd?.roles ?? []).some((r: any) => r.is_selected);
  const hasSearch = searches.length > 0, done = searches.some((s) => s.status === "completed");
  const steps = [
    ["Upload resume", hasResume, "/resume"], ["Review AI analysis", hasAnalysis, "/resume"], ["Review suggested roles", hasRoles && hasAnalysis, "/resume"],
    ["Add LinkedIn Jobs URL", hasSearch, "/discover"], ["Configure filters", hasSearch, "/discover"], ["Start job search", hasSearch, "/discover"], ["Review matched jobs", done && (jobs?.stats?.total_collected ?? 0) > 0, "/discover"],
  ] as const;
  const next = steps.findIndex((s) => !s[1]);
  const stats = jobs?.stats;
  const missing = cfg && Object.entries({ "Anthropic API key": cfg.anthropic, "Apify token": cfg.apifyToken, "Apify actor ID": cfg.apifyActor }).filter(([, v]) => !v).map(([k]) => k);
  return (
    <>
      <PageHeader title="Dashboard" desc="Your resume-to-job pipeline at a glance." />
      {missing && missing.length > 0 && <Card className="mb-6 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Not configured: <b>{missing.join(", ")}</b>. Set them in <code>.env.local</code> and restart. Related features will return an error until then.</Card>}
      <Card className="mb-6 p-5"><h2 className="mb-4 text-sm font-semibold">Workflow</h2>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{steps.map(([label, ok, href], i) => (
          <li key={label}><Link href={href} className={cn("flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition hover:bg-slate-50", i === next ? "border-indigo-300 bg-indigo-50/60" : "border-slate-200")}>
            {ok ? <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white"><Check size={12} /></span> : <Circle size={20} className={i === next ? "text-indigo-500" : "text-slate-300"} />}
            <span className="text-xs text-slate-400">{i + 1}</span><span className={ok ? "text-slate-500" : "font-medium"}>{label}</span></Link></li>))}</ol></Card>
      {loading || !jobs ? <div className="grid gap-3 sm:grid-cols-4"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div> : (<>
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Jobs collected", stats?.total_collected ?? 0], ["Relevant jobs", stats?.relevant ?? 0], ["High-match jobs", stats?.high_match ?? 0], ["Average match", (stats?.average_score ?? 0) + "%"]].map(([l, v]) => (
          <Card key={l as string} className="p-5"><div className="text-xs text-slate-500">{l}</div><div className="mt-1 text-3xl font-semibold tracking-tight">{v}</div></Card>))}</div>
        {stats && Object.keys(stats.by_role).length > 0 && <Card className="mb-6 p-5"><h2 className="mb-3 text-sm font-semibold">Jobs by role</h2>
          <div className="space-y-2">{Object.entries(stats.by_role).sort((a: any, b: any) => b[1] - a[1]).map(([k, v]: any) => (
            <div key={k} className="flex items-center gap-3 text-sm"><span className="w-48 truncate">{k}</span><div className="h-2 flex-1 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-indigo-500" style={{ width: `${(v / Math.max(...Object.values<number>(stats.by_role))) * 100}%` }} /></div><span className="w-8 text-right text-slate-500">{v}</span></div>))}</div></Card>}
        <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Top matches (70%+)</h2>{jobs.jobs.length > 0 && <Link href="/discover" className="text-sm text-indigo-600">View all</Link>}</div>
        {jobs.jobs.length ? <div className="space-y-4">{jobs.jobs.slice(0, 5).map((j: any) => <JobCard key={j.id} job={j} />)}</div>
          : <Card className="p-8 text-center text-sm text-slate-500">{next >= 0 ? <>Next step: <b>{steps[next][0]}</b>. <Link href={steps[next][2]}><Button size="sm" className="ml-2">Go <ArrowRight size={13} /></Button></Link></> : "No jobs scored 70% or higher yet."}</Card>}
      </>)}
      {searches.length > 0 && <Card className="mt-6 p-5"><h2 className="mb-3 text-sm font-semibold">Recent searches</h2><ul className="divide-y divide-slate-100 text-sm">{searches.slice(0, 5).map((s) => (
        <li key={s.id} className="flex items-center justify-between py-2"><span className="text-slate-600">{new Date(s.created_at).toLocaleString()}</span><span className="text-slate-500">{s.jobs_collected} jobs</span><Badge tone={s.status === "completed" ? "green" : s.status === "failed" ? "red" : "amber"}>{s.status}</Badge></li>))}</ul></Card>}
    </>
  );
}
