import { handleReport, MAX_BODY_BYTES } from "../src/handlers/report";
import { INSTALL_PREFIX } from "../src/storage";
import { kv, payload, UUID } from "./helpers";

const post = (body: unknown, extra: RequestInit = {}) => {
  const req = new Request("https://x/v1/report", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "CF-Connecting-IP": "203.0.113.9" },
    ...extra,
  });
  Object.defineProperty(req, "cf", { value: { country: "AU" } });
  return req;
};

describe("handleReport", () => {
  it("stores payload with last_seen and country, no IP", async () => {
    const env = { KV: kv() };
    const res = await handleReport(post(payload()), env, 1000);
    expect(res.status).toBe(200);
    const raw = env.KV.data.get(INSTALL_PREFIX + UUID)!;
    const v = JSON.parse(raw);
    expect(v.last_seen).toBe(1000);
    expect(v.country).toBe("AU");
    expect(raw).not.toContain("203.0.113.9");
  });
  it("ignores a second report within 20h, accepts after", async () => {
    const env = { KV: kv() };
    await handleReport(post(payload()), env, 0);
    expect((await handleReport(post(payload()), env, 19 * 3600e3)).status).toBe(202);
    expect(JSON.parse(env.KV.data.get(INSTALL_PREFIX + UUID)!).last_seen).toBe(0);
    expect((await handleReport(post(payload()), env, 21 * 3600e3)).status).toBe(200);
  });
  it("400 on unknown key, bad config value, bad json", async () => {
    const env = { KV: kv() };
    expect((await handleReport(post({ ...payload(), extra: 1 }), env)).status).toBe(400);
    expect((await handleReport(post(payload({ config: { "a.b": "x" } })), env)).status).toBe(400);
    expect((await handleReport(post("{nope"), env)).status).toBe(400);
    expect(env.KV.data.size).toBe(0);
  });
  it("413 on oversized body, 405 on non-POST", async () => {
    const env = { KV: kv() };
    expect((await handleReport(post("x".repeat(MAX_BODY_BYTES + 1)), env)).status).toBe(413);
    const get = new Request("https://x/v1/report");
    expect((await handleReport(get, env)).status).toBe(405);
  });
  it("429 when rate limiter denies, keyed by IP", async () => {
    const keys: string[] = [];
    const env = {
      KV: kv(),
      RATE_LIMITER: { limit: async ({ key }: { key: string }) => (keys.push(key), { success: false }) },
    };
    expect((await handleReport(post(payload()), env)).status).toBe(429);
    expect(keys).toEqual(["203.0.113.9"]);
    expect(env.KV.data.size).toBe(0);
  });
});
