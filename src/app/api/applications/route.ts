import { NextResponse } from "next/server";
import { z } from "zod";
import { handleError, requireUser } from "@/lib/api";

const STATUSES = ["interested", "saved", "applied", "interview", "rejected", "offer"] as const;
const Body = z.object({
  job_id: z.string().uuid(),
  status: z.enum(STATUSES).optional(),
  notes: z.string().max(5000).nullable().optional(),
  saved: z.boolean().optional(),
});

export async function GET() {
  try {
    const { user, supabase } = await requireUser();
    const [{ data: apps }, { data: saved }] = await Promise.all([
      supabase.from("job_applications").select("*,jobs(id,title,company,company_logo,location,url,workplace_type,employment_type,posted_at)").eq("user_id", user.id).order("updated_at", { ascending: false }),
      supabase.from("saved_jobs").select("*,jobs(id,title,company,company_logo,location,url,workplace_type,employment_type,posted_at)").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);
    return NextResponse.json({ applications: apps ?? [], saved: saved ?? [] });
  } catch (e) { return handleError(e); }
}

export async function PUT(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const b = Body.parse(await req.json());
    if (b.saved === true) {
      await supabase.from("saved_jobs").upsert({ user_id: user.id, job_id: b.job_id, ...(b.notes !== undefined ? { notes: b.notes } : {}) }, { onConflict: "user_id,job_id" });
    } else if (b.saved === false) {
      await supabase.from("saved_jobs").delete().eq("user_id", user.id).eq("job_id", b.job_id);
    } else if (b.notes !== undefined && !b.status) {
      await supabase.from("saved_jobs").update({ notes: b.notes }).eq("user_id", user.id).eq("job_id", b.job_id);
    }
    if (b.status || (b.notes !== undefined && b.saved === undefined)) {
      const row: Record<string, unknown> = { user_id: b.job_id ? user.id : user.id, job_id: b.job_id };
      if (b.status) { row.status = b.status; if (b.status === "applied") row.applied_at = new Date().toISOString(); }
      if (b.notes !== undefined) row.notes = b.notes;
      const { error } = await supabase.from("job_applications").upsert(row, { onConflict: "user_id,job_id" });
      if (error) throw new Error(error.message);
    }
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}

export async function DELETE(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const id = z.string().uuid().parse(new URL(req.url).searchParams.get("job_id"));
    await supabase.from("job_applications").delete().eq("user_id", user.id).eq("job_id", id);
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
