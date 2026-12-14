import { ApifyClient } from "apify-client";
import type { ApifyConfig } from "./config";
import { normalizeItem, type NormalizedJob } from "./normalize";

export type RunState = "running" | "succeeded" | "failed";

export const clientFor = (cfg: ApifyConfig) => new ApifyClient({ token: cfg.token, maxRetries: 6, minDelayBetweenRetriesMillis: 500 });

/** Only allow https LinkedIn job-search URLs (supported source). */
export function validateSearchUrl(u: string): string {
  let url: URL;
  try { url = new URL(u.trim()); } catch { throw new Error(`Invalid URL: ${u}`); }
  if (url.protocol !== "https:") throw new Error("URL must be https");
  if (!/(^|\.)linkedin\.com$/i.test(url.hostname)) throw new Error("Only linkedin.com job search URLs are supported");
  if (!/\/jobs\//.test(url.pathname)) throw new Error("Not a LinkedIn Jobs URL");
  return url.toString();
}

export async function startRun(cfg: ApifyConfig, sourceUrl: string) {
  const run = await clientFor(cfg).actor(cfg.actorId).start({ ...cfg.extraInput, [cfg.urlField]: [sourceUrl] });
  return { runId: run.id, datasetId: run.defaultDatasetId };
}

export async function getRunState(cfg: ApifyConfig, runId: string): Promise<{ state: RunState; datasetId: string; message?: string }> {
  const run = await clientFor(cfg).run(runId).get();
  if (!run) throw new Error("Apify run not found");
  const st = run.status;
  const state: RunState = st === "SUCCEEDED" ? "succeeded"
    : ["FAILED", "ABORTED", "ABORTING", "TIMED-OUT", "TIMING-OUT"].includes(st) ? "failed" : "running";
  return { state, datasetId: run.defaultDatasetId, message: run.statusMessage ?? undefined };
}

/** Pages through the whole dataset. */
export async function fetchDataset(cfg: ApifyConfig, datasetId: string, maxItems = 2000): Promise<{ jobs: NormalizedJob[]; total: number; skipped: number }> {
  const ds = clientFor(cfg).dataset(datasetId);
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
