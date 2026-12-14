"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus, SlidersHorizontal, Search, X, AlertTriangle } from "lucide-react";
import { Badge, Button, Card, Empty, ErrorBox, Input, PageHeader, Progress, Select, Skeleton, Spinner } from "@/components/ui";
import { JobCard } from "@/components/job-card";
import { FiltersPanel } from "@/components/filters-panel";
import { useResume } from "@/components/hooks";
import { api, ApiError } from "@/lib/client-api";
import { defaultFilters, type Filters } from "@/lib/filters";

export default function Discover() {
  const { data: rd, loading: rl } = useResume();
  const [urls, setUrls] = useState<string[]>([""]);
  const [filters, setFilters] = useState<Filters>(defaultFilters());
  const [showFilters, setShowFilters] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [search, setSearch] = useState<any>(null);
  const [err, setErr] = useState<{ msg: string; missing?: string[] } | null>(null);
  const [starting, setStarting] = useState(false);
  const polling = useRef(false);
  const filtersRef = useRef(filters); filtersRef.current = filters;
  const hydrated = useRef(false);

  const loadJobs = useCallback(async () => {
    try { setResult(await api("/api/jobs", { method: "POST", json: filtersRef.current })); } catch (e) { setErr({ msg: (e as Error).message }); } finally { setLoadingJobs(false); }
  }, []);

  useEffect(() => { api("/api/preferences").then((p) => { setFilters(p.filters); filtersRef.current = p.filters; }).catch(() => {}).finally(() => { hydrated.current = true; loadJobs(); }); }, [loadJobs]);
  useEffect(() => { if (!hydrated.current) return; const t = setTimeout(() => { loadJobs(); api("/api/preferences", { method: "PUT", json: filters }).catch(() => {}); }, 400); return () => clearTimeout(t); }, [filters, loadJobs]);

  // resume an in-flight search after reload
  useEffect(() => { api("/api/searches").then((d) => { const s = d.searches.find((x: any) => ["running", "scoring"].includes(x.status)); if (s) { setSearch(s); poll(s.id); } }).catch(() => {}); /* eslint-disable-next-line */ }, []);

  async function poll(id: string) {
    if (polling.current) return; polling.current = true;
    try {
      for (let i = 0; i < 900; i++) {
        const { search: s } = await api(`/api/searches/${id}/advance`, { method: "POST" });
        setSearch(s);
        if (s.status === "completed" || s.status === "failed") break;
        if (s.status === "scoring" || i % 1 === 0) await loadJobs();
        await new Promise((r) => setTimeout(r, s.status === "running" ? 4000 : 800));
      }
    } catch (e) { setErr({ msg: (e as Error).message }); } finally { polling.current = false; loadJobs(); }
  }

  async function start() {
    const list = urls.map((u) => u.trim()).filter(Boolean);
    if (!list.length) return setErr({ msg: "Add at least one LinkedIn Jobs search URL." });
    setErr(null); setStarting(true);
    try {
      const { id } = await api("/api/searches", { method: "POST", json: { resume_id: rd.resume.id, urls: list, filters } });
      const { search: s } = await api(`/api/searches/${id}`); setSearch(s); poll(id);
    } catch (e) { setErr({ msg: (e as Error).message, missing: e instanceof ApiError ? e.body?.missing : undefined }); } finally { setStarting(false); }
  }

  const roles: string[] = (rd?.roles ?? []).filter((r: any) => r.is_selected).map((r: any) => r.title);
  const active = search && ["running", "scoring", "pending"].includes(search.status);
  const pct = !search ? 0 : search.status === "running" ? 15 : search.jobs_collected ? 20 + (search.jobs_scored / search.jobs_collected) * 80 : 20;

  if (rl) return <Skeleton className="h-64" />;
  if (!rd?.resume || !rd?.analysis) return <><PageHeader title="Job Discovery" /><Empty title="Upload a resume first" icon={<Search size={32} />}>Job matching needs your resume analysis. <Link href="/resume" className="text-indigo-600 underline">Go to Resume Analysis</Link></Empty></>;
  const stats = result?.stats;
  return (
    <>
      <PageHeader title="Job Discovery" desc="Add LinkedIn Jobs search URLs. We collect listings with Apify and score each against your resume skills." />
      <Card className="mb-6 p-5">
        <div className="mb-1 text-sm font-medium">LinkedIn Jobs search URLs</div>
        <p className="mb-3 text-xs text-slate-500">Open LinkedIn Jobs in your browser, apply your search, and paste the address here. Only public job search pages are fetched. No LinkedIn login is used or stored.</p>
        <div className="space-y-2">{urls.map((u, i) => (<div key={i} className="flex gap-2"><Input value={u} placeholder="https://www.linkedin.com/jobs/search/?keywords=webflow+developer" onChange={(e) => setUrls(urls.map((x, j) => j === i ? e.target.value : x))} />
          {urls.length > 1 && <Button variant="ghost" onClick={() => setUrls(urls.filter((_, j) => j !== i))} aria-label="Remove URL"><X size={16} /></Button>}</div>))}</div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => urls.length < 10 && setUrls([...urls, ""])}><Plus size={14} />Add URL</Button>
          <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={14} />Filters</Button>
          <span className="text-xs text-slate-500">Searching for {roles.length ? roles.slice(0, 3).join(", ") + (roles.length > 3 ? ` +${roles.length - 3}` : "") : "no roles selected"} · <Link href="/resume" className="text-indigo-600 underline">edit roles</Link></span>
          <Button className="ml-auto" onClick={start} disabled={starting || active}>{(starting || active) && <Spinner />}{active ? "Searching…" : "Start job search"}</Button></div>
        {err && <div className="mt-3"><ErrorBox>{err.msg}{err.missing && <div className="mt-1 text-xs">Missing: {err.missing.join(", ")}. <Link href="/settings" className="underline">Open Settings</Link></div>}</ErrorBox></div>}
        {search && (<div className="mt-4 rounded-lg bg-slate-50 p-4">
          <div className="mb-2 flex items-center justify-between text-sm"><span className="font-medium capitalize">{search.status === "running" ? "Collecting jobs from Apify" : search.status === "scoring" ? `Scoring jobs (${search.jobs_scored}/${search.jobs_collected})` : search.status}</span>
            {active && <Spinner className="text-indigo-600" />}</div>
          {active && <Progress value={pct} />}
          {search.status === "failed" && <ErrorBox>{search.error}</ErrorBox>}
          {search.status === "completed" && <div className="text-sm text-emerald-700">Done. {search.jobs_collected} jobs collected and evaluated.</div>}
          {search.job_sources?.filter((s: any) => s.status === "failed").map((s: any) => <div key={s.id} className="mt-2 flex gap-2 text-xs text-red-600"><AlertTriangle size={14} className="flex-none" /><span className="break-all">{s.source_url}: {s.error}</span></div>)}
        </div>)}
      </Card>
      {showFilters && <div className="mb-6"><FiltersPanel f={filters} set={setFilters} roleOptions={roles} /><div className="mt-2 text-right"><Button size="sm" variant="ghost" onClick={() => setFilters(defaultFilters())}>Reset filters</Button></div></div>}
      {stats && stats.total_collected > 0 && <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Jobs collected", stats.total_collected], ["Relevant (60%+)", stats.relevant], ["High match (80%+)", stats.high_match], ["Average score", stats.average_score + "%"]].map(([l, v]) => <Card key={l as string} className="p-4"><div className="text-xs text-slate-500">{l}</div><div className="mt-1 text-2xl font-semibold">{v}</div></Card>)}</div>}
      {stats && Object.keys(stats.by_role).length > 0 && <div className="mb-4 flex flex-wrap gap-2">{Object.entries(stats.by_role).map(([k, v]) => <Badge key={k} tone="indigo">{k}: {v as number}</Badge>)}</div>}
      <div className="mb-4 flex items-center justify-between"><div className="text-sm text-slate-500">{result ? `${result.total_filtered ?? 0} matching jobs` : ""}</div>
        <Select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value as any })} aria-label="Sort"><option value="score">Highest match</option><option value="recent">Recently posted</option><option value="experience">Relevant experience</option><option value="salary">Salary</option></Select></div>
      {loadingJobs ? <div className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-44" />)}</div>
        : result?.jobs?.length ? <div className="space-y-4">{result.jobs.map((j: any) => <JobCard key={j.id} job={j} />)}</div>
        : <Empty title={stats?.total_collected ? "No jobs match your filters" : "No jobs yet"} icon={<Search size={32} />}>{stats?.total_collected ? "Loosen or reset the filters to see more." : "Paste a LinkedIn Jobs search URL above and start a search."}</Empty>}
    </>
  );
}
