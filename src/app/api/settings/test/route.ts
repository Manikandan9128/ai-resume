import { NextResponse } from "next/server";
import { handleError, requireUser } from "@/lib/api";
import { loadApifyConfig } from "@/lib/apify/config";
import { clientFor } from "@/lib/apify/service";

export async function POST() {
  try {
    const { user, supabase } = await requireUser();
    const cfg = await loadApifyConfig(supabase, user.id);
    const c = clientFor(cfg);
    const me = await c.user().get().catch(() => null);
    if (!me) return NextResponse.json({ ok: false, error: "Apify rejected the token." }, { status: 400 });
    const actor = await c.actor(cfg.actorId).get().catch(() => null);
    if (!actor) return NextResponse.json({ ok: false, error: `Token is valid, but actor "${cfg.actorId}" is not accessible to your account.` }, { status: 400 });
    return NextResponse.json({ ok: true, user: me.username, actor: cfg.actorId });
  } catch (e) { return handleError(e); }
}
