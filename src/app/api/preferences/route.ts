import { NextResponse } from "next/server";
import { handleError, requireUser } from "@/lib/api";
import { FiltersSchema } from "@/lib/filters";

export async function GET() {
  try {
    const { user, supabase } = await requireUser();
    const { data } = await supabase.from("user_filter_preferences").select("filters").eq("user_id", user.id).maybeSingle();
    return NextResponse.json({ filters: FiltersSchema.parse(data?.filters ?? {}) });
  } catch (e) { return handleError(e); }
}
export async function PUT(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const filters = FiltersSchema.parse(await req.json());
    const { error } = await supabase.from("user_filter_preferences").upsert({ user_id: user.id, filters });
    if (error) throw new Error(error.message);
    return NextResponse.json({ filters });
  } catch (e) { return handleError(e); }
}
