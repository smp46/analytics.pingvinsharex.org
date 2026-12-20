import { DAY_MS } from "../src/aggregate";
import { AGGREGATE_PREFIX, INSTALL_PREFIX, LATEST_KEY, runDaily } from "../src/storage";
import { kv, stored } from "./helpers";

const NOW = Date.UTC(2026, 5, 15, 0, 5);
const put = (k: ReturnType<typeof kv>, uuid: string, over: Record<string, unknown>) =>
  k.put(INSTALL_PREFIX + uuid, JSON.stringify(stored({ uuid, ...over })));

describe("runDaily", () => {
  it("deletes installs unseen for 60 days, keeps newer", async () => {
    const k = kv();
    await put(k, "old", { last_seen: NOW - 61 * DAY_MS });
    await put(k, "edge", { last_seen: NOW - 59 * DAY_MS });
    await put(k, "new", { last_seen: NOW - 1000 });
    const res = await runDaily(k, NOW);
    expect(k.data.has(INSTALL_PREFIX + "old")).toBe(false);
    expect(k.data.has(INSTALL_PREFIX + "edge")).toBe(true);
    expect(k.data.has(INSTALL_PREFIX + "new")).toBe(true);
    expect(res.total).toBe("<5");
  });
  it("writes dated and latest keys, keeps history", async () => {
    const k = kv();
    await runDaily(k, NOW);
    await runDaily(k, NOW + DAY_MS);
    expect(k.data.has(AGGREGATE_PREFIX + "2026-06-15")).toBe(true);
    expect(k.data.has(AGGREGATE_PREFIX + "2026-06-16")).toBe(true);
    expect(JSON.parse(k.data.get(LATEST_KEY)!).date).toBe("2026-06-16");
  });
});
