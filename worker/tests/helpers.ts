import { Payload, StoredInstall } from "../src/schema";

export const UUID = "123e4567-e89b-42d3-a456-426614174000";

export const payload = (over: Record<string, unknown> = {}): Payload =>
  ({
    uuid: UUID,
    schema: 1,
    consent: 1,
    version: "1.2.3",
    install: "docker",
    arch: "x64",
    database: "sqlite",
    config_source: "ui",
    clamav: false,
    config: { "general.appName": true, "share.allowRegistration": false },
    users: "2-5",
    totp_users: "0",
    active_shares: "6-10",
    active_reverse_shares: "1",
    storage_used: "<1GB",
    ...over,
  }) as Payload;

export const stored = (over: Record<string, unknown> = {}, now = Date.now()): StoredInstall =>
  ({ ...payload(), last_seen: now, country: "AU", ...over }) as StoredInstall;

export class FakeKV {
  data = new Map<string, string>();
  async get(key: string, type?: string) {
    const v = this.data.get(key);
    if (v === undefined) return null;
    return type === "json" ? JSON.parse(v) : v;
  }
  async put(key: string, value: string) {
    this.data.set(key, value);
  }
  async delete(key: string) {
    this.data.delete(key);
  }
  async list({ prefix = "", cursor }: { prefix?: string; cursor?: string } = {}) {
    const all = [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
    const start = cursor ? Number(cursor) : 0;
    const page = all.slice(start, start + 2); // tiny pages exercise pagination
    const end = start + page.length;
    return {
      keys: page.map((name) => ({ name })),
      list_complete: end >= all.length,
      cursor: String(end),
    };
  }
}
export const kv = () => new FakeKV() as unknown as KVNamespace & FakeKV;
