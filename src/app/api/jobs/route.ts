import { NextResponse } from "next/server";
import { handleError, requireUser } from "@/lib/api";
import { FiltersSchema, applyFilters } from "@/lib/filters";
import { loadJobRows } from "@/lib/jobs-query";

async function activeResumeId(supabase: any, userId: string) {
  const { data } = await supabase.from("resumes").select("id").eq("user_id", userId).eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data?.id as string | undefined;
}

export async function POST(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const filters = FiltersSchema.parse(await req.json().catch(() => ({})));
    const rid = await activeResumeId(supabase, user.id);
    if (!rid) return NextResponse.json({ jobs: [], stats: emptyStats(), resume_id: null });
    const rows = await loadJobRows(supabase, user.id, rid);
    const evaluated = rows.filter((r) => !r.skipped);
    const filtered = applyFilters(rows, filters);

    const byRole: Record<string, number> = {};
    const { data: roles } = await supabase.from("suggested_job_roles").select("title").eq("resume_id", rid).eq("user_id", user.id).eq("is_selected", true);
    for (const r of evaluated.filter((x) => (x.score ?? 0) >= 50)) {
      const t = (r.title as string).toLowerCase();
      const hit = (roles ?? []).find((ro) => ro.title.toLowerCase().split(/\W+/).filter((w: string) => w.length > 2).every((w: string) => t.includes(w)));
      const k = hit?.title ?? "Other";
      byRole[k] = (byRole[k] ?? 0) + 1;
    }
    const stats = {
      total_collected: rows.length,
      relevant: evaluated.filter((r) => (r.score ?? 0) >= 60).length,
      high_match: evaluated.filter((r) => (r.score ?? 0) >= 80).length,
      average_score: evaluated.length ? Math.round(evaluated.reduce((a, r) => a + (r.score ?? 0), 0) / evaluated.length) : 0,
      by_role: byRole,
    };
    return NextResponse.json({ jobs: filtered.slice(0, 300), total_filtered: filtered.length, stats, resume_id: rid });
  } catch (e) { return handleError(e); }
}
const emptyStats = () => ({ total_collected: 0, relevant: 0, high_match: 0, average_score: 0, by_role: {} });
