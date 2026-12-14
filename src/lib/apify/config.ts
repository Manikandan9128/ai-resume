import type { SupabaseClient } from "@supabase/supabase-js";
import { ConfigError, getEnv } from "@/lib/env";

/** Default LinkedIn jobs actor. Override with APIFY_LINKEDIN_JOBS_ACTOR_ID. Verify it is available to your Apify account. */
export const DEFAULT_ACTOR_ID = "curious_coder/linkedin-jobs-scraper";

export type ApifyConfig = { token: string; actorId: string; urlField: string; extraInput: Record<string, unknown> };

export async function getUserToken(sb: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await sb.from("user_settings").select("apify_token").eq("user_id", userId).maybeSingle();
  return data?.apify_token?.trim() || null;
}
export async function loadApifyConfig(sb: SupabaseClient, userId: string): Promise<ApifyConfig> {
  const token = (await getUserToken(sb, userId)) ?? getEnv("APIFY_API_TOKEN");
  if (!token) throw new ConfigError(["Apify API token (add it in Settings)"]);
  let extraInput: Record<string, unknown> = {};
  try { extraInput = JSON.parse(getEnv("APIFY_ACTOR_EXTRA_INPUT") ?? "{}"); } catch { throw new ConfigError(["APIFY_ACTOR_EXTRA_INPUT (invalid JSON)"]); }
  return { token, actorId: getEnv("APIFY_LINKEDIN_JOBS_ACTOR_ID") ?? DEFAULT_ACTOR_ID, urlField: getEnv("APIFY_ACTOR_URL_FIELD") ?? "urls", extraInput };
}
