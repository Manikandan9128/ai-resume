import { NextResponse } from "next/server";
import { handleError, requireUser } from "@/lib/api";
import { getUserToken } from "@/lib/apify/config";
import { getEnv } from "@/lib/env";

export async function GET() {
  try {
    const { user, supabase } = await requireUser();
    const token = (await getUserToken(supabase, user.id)) ?? getEnv("APIFY_API_TOKEN");
    return NextResponse.json({ apifyToken: !!token });
  } catch (e) { return handleError(e); }
}
