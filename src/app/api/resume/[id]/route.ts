import { NextResponse } from "next/server";
import { handleError, requireUser, HttpError } from "@/lib/api";

/** Full deletion: storage object + resume row; cascades analysis, roles, scores, searches. */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { user, supabase } = await requireUser();
    const { data: r } = await supabase.from("resumes").select("storage_path").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!r) throw new HttpError(404, "Resume not found");
    await supabase.storage.from("resumes").remove([r.storage_path]);
    const { error } = await supabase.from("resumes").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
