import { ENUM_FIELDS, StoredInstall } from "./schema";

export const MIN_GROUP = 5;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const RETENTION_MS = 60 * DAY_MS;

export type Suppressed = number | "<5";
export type Groups = Record<string, Suppressed>;

export type ConfigAggregate = {
  reporting: Suppressed;
  changed: Suppressed;
  changed_pct: number | null;
};

export type Aggregates = {
  date: string;
  generated_at: string;
  active_24h: Suppressed;
  active_30d: Suppressed;
  total: Suppressed;
  version: Groups;
  clamav: Groups;
  country: Groups;
  config: Record<string, ConfigAggregate>;
  [field: string]: unknown;
};

// 0 is exact (nothing to hide). 1..4 is suppressed.
export const suppress = (n: number): Suppressed =>
  n > 0 && n < MIN_GROUP ? "<5" : n;

const tally = (values: string[]): Groups => {
  const counts: Record<string, number> = {};
  for (const v of values) counts[v] = (counts[v] || 0) + 1;
  const out: Groups = {};
  for (const [k, n] of Object.entries(counts)) out[k] = suppress(n);
  return out;
};

export function aggregate(installs: StoredInstall[], now: number): Aggregates {
  const date = new Date(now).toISOString().slice(0, 10);
  const result: Aggregates = {
    date,
    generated_at: new Date(now).toISOString(),
    active_24h: suppress(installs.filter((i) => i.last_seen >= now - DAY_MS).length),
    active_30d: suppress(
      installs.filter((i) => i.last_seen >= now - 30 * DAY_MS).length,
    ),
    total: suppress(installs.length),
    version: tally(installs.map((i) => i.version)),
    clamav: tally(installs.map((i) => String(i.clamav))),
    country: tally(installs.map((i) => i.country || "unknown")),
    config: {},
  };

  for (const field of Object.keys(ENUM_FIELDS)) {
    result[field] = tally(
      installs.map((i) => String((i as unknown as Record<string, unknown>)[field])),
    );
  }

  const cfg: Record<string, { n: number; changed: number }> = {};
  for (const i of installs) {
    for (const [key, changed] of Object.entries(i.config)) {
      const c = (cfg[key] ||= { n: 0, changed: 0 });
      c.n++;
      if (changed) c.changed++;
    }
  }
  for (const [key, { n, changed }] of Object.entries(cfg)) {
    const unchanged = n - changed;
    // pct would let a reader back out a hidden small count, so drop it then.
    const safe = n >= MIN_GROUP && suppress(changed) === changed && suppress(unchanged) === unchanged;
    result.config[key] = {
      reporting: suppress(n),
      changed: suppress(changed),
      changed_pct: safe ? Math.round((changed / n) * 100) : null,
    };
  }
  return result;
}
