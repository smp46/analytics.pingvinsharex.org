import { aggregate, DAY_MS } from "../src/aggregate";
import { stored } from "./helpers";

const NOW = Date.UTC(2026, 5, 15);
const many = (n: number, over: (i: number) => Record<string, unknown>) =>
  Array.from({ length: n }, (_, i) => stored({ uuid: `u${i}`, last_seen: NOW, ...over(i) }));

describe("aggregate", () => {
  it("counts active windows", () => {
    const items = [
      ...many(5, () => ({})),
      ...many(6, () => ({ last_seen: NOW - 10 * DAY_MS })),
      ...many(7, () => ({ last_seen: NOW - 40 * DAY_MS })),
    ];
    const a = aggregate(items, NOW);
    expect(a.active_24h).toBe(5);
    expect(a.active_30d).toBe(11);
    expect(a.total).toBe(18);
  });
  it("suppresses groups under 5 but keeps 0 and >=5", () => {
    const items = [
      ...many(6, () => ({ version: "1.0.0", country: "AU" })),
      ...many(3, () => ({ version: "2.0.0-rc.1", country: "NZ" })),
    ];
    const a = aggregate(items, NOW);
    expect(a.version).toEqual({ "1.0.0": 6, "2.0.0-rc.1": "<5" });
    expect(a.country).toEqual({ AU: 6, NZ: "<5" });
    expect(a.install).toEqual({ docker: 9 });
  });
  it("aggregates each bucket field and clamav", () => {
    const a = aggregate(many(5, () => ({ users: "2-5", storage_used: ">1TB", clamav: true })), NOW);
    expect(a.users).toEqual({ "2-5": 5 });
    expect(a.storage_used).toEqual({ ">1TB": 5 });
    expect(a.clamav).toEqual({ true: 5 });
  });
  it("computes per-config-key pct with suppression", () => {
    const items = many(10, (i) => ({
      config: {
        "a.half": i < 5,
        "a.few": i < 2,
        "a.almostAll": i < 8,
        "a.none": false,
        ...(i < 3 ? { "a.rare": true } : {}),
      },
    }));
    const c = aggregate(items, NOW).config;
    expect(c["a.half"]).toEqual({ reporting: 10, changed: 5, changed_pct: 50 });
    expect(c["a.few"]).toEqual({ reporting: 10, changed: "<5", changed_pct: null });
    expect(c["a.almostAll"]).toEqual({ reporting: 10, changed: 8, changed_pct: null });
    expect(c["a.none"]).toEqual({ reporting: 10, changed: 0, changed_pct: 0 });
    expect(c["a.rare"]).toEqual({ reporting: "<5", changed: "<5", changed_pct: null });
  });
  it("empty input is all zero", () => {
    const a = aggregate([], NOW);
    expect(a.total).toBe(0);
    expect(a.version).toEqual({});
  });
});
