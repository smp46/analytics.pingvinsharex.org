import { storeReport } from "../storage";
import { validatePayload } from "../schema";

export const MAX_BODY_BYTES = 64 * 1024;

export type ReportEnv = {
  KV: KVNamespace;
  RATE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
};

const text = (status: number, body: string | null = null) =>
  new Response(body, { status });

export async function handleReport(
  request: Request,
  env: ReportEnv,
  now: number = Date.now(),
): Promise<Response> {
  if (request.method !== "POST") return text(405);

  // The address is only handed to the transient rate limiter. Never stored or logged.
  if (env.RATE_LIMITER) {
    const key = request.headers.get("CF-Connecting-IP") || "unknown";
    const { success } = await env.RATE_LIMITER.limit({ key });
    if (!success) return text(429);
  }

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) return text(413);
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY_BYTES) return text(413);

  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return text(400, "invalid json");
  }

  const result = validatePayload(json);
  if (!result.ok) return text(400, result.error);

  const country = (request as { cf?: { country?: string } }).cf?.country || "unknown";
  const outcome = await storeReport(env.KV, result.payload, country, now);
  return text(outcome === "stored" ? 200 : 202);
}
