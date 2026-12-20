import { validatePayload } from "../src/schema";
import { payload } from "./helpers";

const bad = (over: Record<string, unknown>) =>
  expect(validatePayload(payload(over)).ok).toBe(false);

describe("validatePayload", () => {
  it("accepts a valid payload", () => {
    expect(validatePayload(payload()).ok).toBe(true);
  });
  it("accepts config keys with digits in category", () => {
    expect(validatePayload(payload({ config: { "s3.enabled": true, "oauth.github-enabled": true, "cache.redis-enabled": true, "security.customPasswordPolicy": true } })).ok).toBe(true);
  });
  it("accepts prerelease/build versions and unknown config keys", () => {
    expect(validatePayload(payload({ version: "1.0.0-rc.1+build.5" })).ok).toBe(true);
    expect(validatePayload(payload({ config: { "new.some-key": true } })).ok).toBe(true);
  });
  it("rejects non-objects and missing keys", () => {
    expect(validatePayload(null).ok).toBe(false);
    expect(validatePayload([]).ok).toBe(false);
    const { users, ...rest } = payload();
    expect(validatePayload(rest).ok).toBe(false);
  });
  it("rejects unknown top-level keys", () => bad({ extra: 1 }));
  it("rejects out-of-enum values", () => {
    bad({ install: "snap" });
    bad({ arch: "arm" });
    bad({ database: "mysql" });
    bad({ users: "5" });
    bad({ storage_used: "2GB" });
  });
  it("rejects bad scalars", () => {
    bad({ uuid: "nope" });
    bad({ schema: 2 });
    bad({ consent: 0 });
    bad({ clamav: "yes" });
    bad({ version: "v1" });
    bad({ version: "1.0.0-" + "a".repeat(40) });
    bad({ install: "x".repeat(33) });
  });
  it("rejects bad config maps", () => {
    bad({ config: [] });
    bad({ config: null });
    bad({ config: { "a.b": "true" } });
    bad({ config: { "a.b": 1 } });
    bad({ config: { nodot: true } });
    bad({ config: { "a.b.c": true } });
    bad({ config: { ["a." + "b".repeat(63)]: true } });
  });
  it("caps config at 400 keys", () => {
    const make = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`cat.k${i}`, true]));
    expect(validatePayload(payload({ config: make(400) })).ok).toBe(true);
    bad({ config: make(401) });
  });
});
