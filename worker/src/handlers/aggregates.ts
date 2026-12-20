import { AGGREGATE_PREFIX, LATEST_KEY } from "../storage";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
};
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const json = (body: string, status = 200) =>
  new Response(body, {
    status,
    headers: { ...CORS, "content-type": "application/json", "cache-control": "public, max-age=300" },
  });

// GET /v1/aggregates            -> list of dates
// GET /v1/aggregates/latest     -> newest aggregate
// GET /v1/aggregates/<YYYY-MM-DD>
export async function handleAggregates(request: Request, kv: KVNamespace): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET") return new Response(null, { status: 405, headers: CORS });

  const name = new URL(request.url).pathname.replace(/^\/v1\/aggregates\/?/, "");
  if (name === "") {
    const dates: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await kv.list({ prefix: AGGREGATE_PREFIX, cursor });
      for (const k of page.keys) dates.push(k.name.slice(AGGREGATE_PREFIX.length));
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    return json(JSON.stringify({ dates: dates.sort() }));
  }

  let key: string;
  if (name === "latest") key = LATEST_KEY;
  else if (DATE_REGEX.test(name)) key = AGGREGATE_PREFIX + name;
  else return new Response(null, { status: 404, headers: CORS });

  const body = await kv.get(key);
  return body ? json(body) : new Response(null, { status: 404, headers: CORS });
}
