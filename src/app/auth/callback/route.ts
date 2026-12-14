import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Handles Supabase email-confirmation / PKCE redirects: ?code=... */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) {
    const sb = await createSupabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/dashboard", url.origin));
  }
  return NextResponse.redirect(new URL("/login?error=auth", url.origin));
}
