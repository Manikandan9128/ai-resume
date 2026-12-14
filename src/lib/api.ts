import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ConfigError } from "@/lib/env";
import { createSupabaseServer } from "@/lib/supabase/server";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function requireUser() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new HttpError(401, "Unauthorized");
  // Accounts created before the schema existed have no profile row; foreign keys need it.
  await supabase.from("users").upsert({ id: user.id, email: user.email ?? null }, { onConflict: "id", ignoreDuplicates: true });
  return { user, supabase };
}

export function handleError(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ConfigError) return NextResponse.json({ error: e.message, missing: e.missing, code: "NOT_CONFIGURED" }, { status: 503 });
  if (e instanceof ZodError) return NextResponse.json({ error: "Invalid input", details: e.issues }, { status: 400 });
  console.error(e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "Internal error" }, { status: 500 });
}
