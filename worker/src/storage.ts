import { aggregate, Aggregates, RETENTION_MS } from "./aggregate";
import { Payload, StoredInstall } from "./schema";

export const INSTALL_PREFIX = "install_";
export const AGGREGATE_PREFIX = "aggregates_";
export const LATEST_KEY = "latest";
export const MIN_REPORT_INTERVAL_MS = 20 * 60 * 60 * 1000;

export type StoreResult = "stored" | "ignored";

// Max 1 accepted report per uuid per 20h. Stores payload + last_seen + country only.
export async function storeReport(
  kv: KVNamespace,
  payload: Payload,
  country: string,
  now: number,
): Promise<StoreResult> {
  const key = INSTALL_PREFIX + payload.uuid;
  const existing = await kv.get<StoredInstall>(key, "json");
  if (existing && now - existing.last_seen < MIN_REPORT_INTERVAL_MS) return "ignored";
  const value: StoredInstall = { ...payload, last_seen: now, country };
  await kv.put(key, JSON.stringify(value));
  return "stored";
}

async function* listInstallKeys(kv: KVNamespace) {
  let cursor: string | undefined;
  do {
    const page = await kv.list({ prefix: INSTALL_PREFIX, cursor });
    for (const k of page.keys) yield k.name;
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
}

// Delete installs not seen for 60 days, aggregate the rest.
// Costs 1 list per 1000 installs plus 1 get (and maybe 1 delete) per install.
export async function runDaily(kv: KVNamespace, now: number): Promise<Aggregates> {
  const cutoff = now - RETENTION_MS;
  const live: StoredInstall[] = [];
  for await (const name of listInstallKeys(kv)) {
    const entry = await kv.get<StoredInstall>(name, "json");
    if (!entry || typeof entry.last_seen !== "number" || entry.last_seen < cutoff) {
      await kv.delete(name);
      continue;
    }
    live.push(entry);
  }
  const result = aggregate(live, now);
  const body = JSON.stringify(result);
  await kv.put(AGGREGATE_PREFIX + result.date, body);
  await kv.put(LATEST_KEY, body);
  return result;
}
