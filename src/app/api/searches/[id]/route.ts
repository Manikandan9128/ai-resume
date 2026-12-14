import { NextResponse } from "next/server";
import { handleError, requireUser, HttpError } from "@/lib/api";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { user, supabase } = await requireUser();
    const { data } = await supabase.from("job_searches")
      .select("*,job_sources(id,source_url,status,items_fetched,error)").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!data) throw new HttpError(404, "Search not found");
    return NextResponse.json({ search: data });
  } catch (e) { return handleError(e); }
}
