// Payload schema v1. Mirrors backend/src/analytics/analytics.payload.ts in pingvin-share-x.

export const SCHEMA_VERSION = 1;
export const CONSENT_VERSION = 1;

export const VERSION_REGEX =
  /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const CONFIG_KEY_REGEX = /^[a-zA-Z][a-zA-Z0-9]*\.[a-zA-Z0-9-]+$/;

export const MAX_STRING = 32;
export const MAX_CONFIG_KEYS = 400;
export const MAX_CONFIG_KEY_LENGTH = 64;

export const COUNT_BUCKETS = [
  "0",
  "1",
  "2-5",
  "6-10",
  "11-50",
  "51-200",
  "201-1000",
  "1000+",
] as const;
export const STORAGE_BUCKETS = [
  "<1GB",
  "1-10GB",
  "10-100GB",
  "100GB-1TB",
  ">1TB",
] as const;

export const ENUM_FIELDS = {
  install: ["docker", "other"],
  arch: ["x64", "arm64", "other"],
  database: ["sqlite", "postgres"],
  config_source: ["ui", "yaml"],
  users: COUNT_BUCKETS,
  totp_users: COUNT_BUCKETS,
  active_shares: COUNT_BUCKETS,
  active_reverse_shares: COUNT_BUCKETS,
  storage_used: STORAGE_BUCKETS,
} as const;

export type EnumField = keyof typeof ENUM_FIELDS;

export type Payload = {
  uuid: string;
  schema: 1;
  consent: 1;
  version: string;
  install: string;
  arch: string;
  database: string;
  config_source: string;
  clamav: boolean;
  config: Record<string, boolean>;
  users: string;
  totp_users: string;
  active_shares: string;
  active_reverse_shares: string;
  storage_used: string;
};

export const ALLOWED_KEYS = [
  "uuid",
  "schema",
  "consent",
  "version",
  "clamav",
  "config",
  ...Object.keys(ENUM_FIELDS),
];

export type StoredInstall = Payload & { last_seen: number; country: string };

export type ValidationResult =
  | { ok: true; payload: Payload }
  | { ok: false; error: string };

const fail = (error: string): ValidationResult => ({ ok: false, error });

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function validatePayload(input: unknown): ValidationResult {
  if (!isPlainObject(input)) return fail("body must be an object");

  for (const key of Object.keys(input)) {
    if (!ALLOWED_KEYS.includes(key)) return fail(`unknown key: ${key.slice(0, 32)}`);
  }
  for (const key of ALLOWED_KEYS) {
    if (!(key in input)) return fail(`missing key: ${key}`);
  }

  if (typeof input.uuid !== "string" || !UUID_REGEX.test(input.uuid))
    return fail("invalid uuid");
  if (input.schema !== SCHEMA_VERSION) return fail("unsupported schema");
  if (input.consent !== CONSENT_VERSION) return fail("unsupported consent");

  if (
    typeof input.version !== "string" ||
    input.version.length > MAX_STRING ||
    !VERSION_REGEX.test(input.version)
  )
    return fail("invalid version");

  if (typeof input.clamav !== "boolean") return fail("invalid clamav");

  for (const [field, allowed] of Object.entries(ENUM_FIELDS)) {
    const v = input[field];
    if (typeof v !== "string" || v.length > MAX_STRING)
      return fail(`invalid ${field}`);
    if (!(allowed as readonly string[]).includes(v))
      return fail(`invalid ${field}`);
  }

  const config = input.config;
  if (!isPlainObject(config)) return fail("config must be an object");
  const keys = Object.keys(config);
  if (keys.length > MAX_CONFIG_KEYS) return fail("too many config keys");
  for (const key of keys) {
    if (key.length > MAX_CONFIG_KEY_LENGTH || !CONFIG_KEY_REGEX.test(key))
      return fail("invalid config key");
    if (typeof config[key] !== "boolean") return fail("config values must be boolean");
  }

  return { ok: true, payload: input as unknown as Payload };
}
