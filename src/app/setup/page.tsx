import { configStatus } from "@/lib/env";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";
export default function Setup() {
  const c = configStatus();
  const rows = [
    ["Supabase (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)", c.supabase],
    ["Anthropic (ANTHROPIC_API_KEY)", c.anthropic],
    ["Apify token (APIFY_API_TOKEN)", c.apifyToken],
    ["Apify actor (APIFY_LINKEDIN_JOBS_ACTOR_ID)", c.apifyActor],
  ] as const;
  return (
    <main className="mx-auto max-w-xl p-6 pt-16">
      <Card className="p-7">
        <h1 className="text-xl font-semibold">Configuration required</h1>
        <p className="mt-1 text-sm text-slate-500">Copy <code>.env.example</code> to <code>.env.local</code>, fill the values, run <code>supabase/migrations/0001_init.sql</code> in the Supabase SQL editor, then restart the dev server.</p>
        <ul className="mt-5 space-y-2">{rows.map(([k, ok]) => (
          <li key={k} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"><span>{k}</span>
            <span className={ok ? "font-medium text-emerald-600" : "font-medium text-red-600"}>{ok ? "Configured" : "Missing"}</span></li>))}</ul>
      </Card>
    </main>
  );
}
