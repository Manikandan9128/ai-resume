import { NextResponse } from "next/server";
import { z } from "zod";
import { handleError, requireUser } from "@/lib/api";

const Add = z.object({ resume_id: z.string().uuid(), title: z.string().trim().min(2).max(100) });
const Patch = z.object({ id: z.string().uuid(), is_selected: z.boolean().optional(), title: z.string().trim().min(2).max(100).optional() });

export async function POST(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const b = Add.parse(await req.json());
    const { data, error } = await supabase.from("suggested_job_roles")
      .upsert({ resume_id: b.resume_id, user_id: user.id, title: b.title, category: "custom", is_selected: true }, { onConflict: "resume_id,title" })
      .select().single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ role: data });
  } catch (e) { return handleError(e); }
}
export async function PATCH(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const { id, ...patch } = Patch.parse(await req.json());
    const { data, error } = await supabase.from("suggested_job_roles").update(patch).eq("id", id).eq("user_id", user.id).select().single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ role: data });
  } catch (e) { return handleError(e); }
}
export async function DELETE(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const id = z.string().uuid().parse(new URL(req.url).searchParams.get("id"));
    await supabase.from("suggested_job_roles").delete().eq("id", id).eq("user_id", user.id);
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
