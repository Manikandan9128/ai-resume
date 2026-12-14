import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { requireEnv, getEnv, ConfigError } from "@/lib/env";

export async function createSupabaseServer() {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL").NEXT_PUBLIC_SUPABASE_URL;
  const key = getEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ?? getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!key) throw new ConfigError(["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"]);
  const store = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {}
      },
    },
  });
}

/** Service-role client. Bypasses RLS: always filter by user_id manually. */
export function createSupabaseAdmin() {
  const e = requireEnv("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY");
  return createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
