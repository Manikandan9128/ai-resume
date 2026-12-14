import { ApifyClient } from "apify-client";
import { getEnv, requireEnv, ConfigError } from "@/lib/env";
import { normalizeItem, type NormalizedJob } from "./normalize";

export type RunState = "running" | "succeeded" | "failed";

function client() {
  const { APIFY_API_TOKEN } = requireEnv("APIFY_API_TOKEN");
  // apify-client retries 429/5xx with exponential backoff
  return new ApifyClient({ token: APIFY_API_TOKEN, maxRetries: 6, minDelayBetweenRetriesMillis: 500 });
}
export function actorId() {
  const { APIFY_LINKEDIN_JOBS_ACTOR_ID } = requireEnv("APIFY_LINKEDIN_JOBS_ACTOR_ID");
  return APIFY_LINKEDIN_JOBS_ACTOR_ID;
}

/** Only allow https LinkedIn job-search URLs (supported source). */
export function validateSearchUrl(u: string): string {
  let url: URL;
  try { url = new URL(u.trim()); } catch { throw new Error(`Invalid URL: ${u}`); }
  if (url.protocol !== "https:") throw new Error("URL must be https");
  if (!/(^|\.)linkedin\.com$/i.test(url.hostname)) throw new Error("Only linkedin.com job search URLs are supported");
  if (!/\/jobs\//.test(url.pathname)) throw new Error("Not a LinkedIn Jobs URL");
  return url.toString();
}

function buildInput(sourceUrl: string) {
  const field = getEnv("APIFY_ACTOR_URL_FIELD") ?? "urls";
  let extra: Record<string, unknown> = {};
  try { extra = JSON.parse(getEnv("APIFY_ACTOR_EXTRA_INPUT") ?? "{}"); } catch { throw new ConfigError(["APIFY_ACTOR_EXTRA_INPUT (invalid JSON)"]); }
  // Most actors accept either a string array or [{url}] objects; string array is the common case.
  return { ...extra, [field]: [sourceUrl] };
}

export async function startRun(sourceUrl: string) {
  const run = await client().actor(actorId()).start(buildInput(sourceUrl));
  return { runId: run.id, datasetId: run.defaultDatasetId };
}

export async function getRunState(runId: string): Promise<{ state: RunState; datasetId: string; message?: string }> {
  const run = await client().run(runId).get();
  if (!run) throw new Error("Apify run not found");
  const st = run.status;
  const state: RunState = st === "SUCCEEDED" ? "succeeded"
    : ["FAILED", "ABORTED", "ABORTING", "TIMED-OUT", "TIMING-OUT"].includes(st) ? "failed" : "running";
  return { state, datasetId: run.defaultDatasetId, message: run.statusMessage ?? undefined };
}

/** Pages through the whole dataset. */
export async function fetchDataset(datasetId: string, maxItems = 2000): Promise<{ jobs: NormalizedJob[]; total: number; skipped: number }> {
  const ds = client().dataset(datasetId);
  const PAGE = 250;
  const byUrl = new Map<string, NormalizedJob>();
  let offset = 0, total = 0, skipped = 0;
  while (offset < maxItems) {
    const page = await ds.listItems({ offset, limit: PAGE, clean: true });
    if (!page.items.length) break;
    for (const it of page.items) {
      total++;
      const n = normalizeItem(it as Record<string, any>);
      if (!n) { skipped++; continue; }
      if (!byUrl.has(n.normalized_url)) byUrl.set(n.normalized_url, n); // dedupe within batch
    }
    offset += page.items.length;
    if (offset >= page.total) break;
  }
  return { jobs: [...byUrl.values()], total, skipped };
}
