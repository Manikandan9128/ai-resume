import { NextResponse } from "next/server";
import { z } from "zod";
import { handleError, requireUser } from "@/lib/api";
import { getUserToken } from "@/lib/apify/config";

/** Never returns the token itself. */
export async function GET() {
  try {
    const { user, supabase } = await requireUser();
    const t = await getUserToken(supabase, user.id);
    return NextResponse.json({ hasToken: !!t, hint: t ? `••••${t.slice(-4)}` : null });
  } catch (e) { return handleError(e); }
}
export async function PUT(req: Request) {
  try {
    const { user, supabase } = await requireUser();
    const { token } = z.object({ token: z.string().trim().min(10).max(300) }).parse(await req.json());
    const { error } = await supabase.from("user_settings").upsert({ user_id: user.id, apify_token: token });
    if (error) throw new Error(/does not exist|schema cache/i.test(error.message) ? "Run migration 0002_user_settings.sql in Supabase first." : `Could not save token: ${error.message}`);
    return NextResponse.json({ ok: true, hint: `••••${token.slice(-4)}` });
  } catch (e) { return handleError(e); }
}
export async function DELETE() {
  try {
    const { user, supabase } = await requireUser();
    await supabase.from("user_settings").delete().eq("user_id", user.id);
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
