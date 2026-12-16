/** CSRF defence for cookie-authenticated POSTs: the Origin must match the Host the request came to. */
export function sameOrigin(req: { headers: { get(n: string): string | null } }): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

/** Only same-site relative paths may be used as post-login redirects (prevents open redirects). */
export function safeNext(next: string | null | undefined, fallback = "/settings"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || /[\r\n]/.test(next)) return fallback;
  return next;
}

const hits = new Map<string, number[]>();
/** Per-instance sliding window. Good enough to blunt abuse of a single serverless instance; use a shared store (Redis/Upstash) for strict global limits. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) { hits.set(key, recent); return false; }
  recent.push(now); hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}
export const __resetRateLimit = () => hits.clear();

/** A shared counter for strict global limits (e.g. Upstash/Redis INCR + EXPIRE): `hit` records one request and returns how many fell in the window, this one included. */
export interface RateStore { hit(key: string, windowMs: number, now?: number): Promise<number> }
export const memoryStore: RateStore = { hit: async (key, windowMs, now = Date.now()) => { const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs); recent.push(now); hits.set(key, recent); return recent.length; } };
/** Same contract as rateLimit, but backed by any RateStore. Routes still use the in-memory rateLimit until a shared store is configured; swapping is a one-line change per route. */
export async function rateLimitWith(store: RateStore, key: string, limit: number, windowMs: number): Promise<boolean> { return (await store.hit(key, windowMs)) <= limit; }

/**
 * Shared counter over the Upstash Redis REST API (INCR + PEXPIRE NX in one pipeline = fixed window). Works with any Redis-compatible REST endpoint.
 * Not provisioned by this repo: it only activates when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set (server-side env, never NEXT_PUBLIC_).
 */
export function upstashStore(url: string, token: string, f: typeof fetch = fetch): RateStore {
  return {
    hit: async (key, windowMs) => {
      const k = `lore:rl:${key}`;
      const r = await f(`${url.replace(/\/$/, "")}/pipeline`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify([["INCR", k], ["PEXPIRE", k, windowMs, "NX"]]), signal: AbortSignal.timeout(2000) });
      if (!r.ok) throw new Error(`rate store ${r.status}`);
      const out = (await r.json()) as { result?: number; error?: string }[];
      if (typeof out[0]?.result !== "number") throw new Error("rate store: bad reply");
      return out[0].result;
    },
  };
}

/** "shared" only when a shared store is configured; otherwise limits are per server instance and NOT distributed protection. */
export const rateLimitMode = (env: Record<string, string | undefined> = process.env): "shared" | "instance" => (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN ? "shared" : "instance");

/** The limiter the API routes use. Shared store when configured; if it errors, falls back to the per-instance limiter instead of failing open. */
export async function limit(key: string, max: number, windowMs: number, env: Record<string, string | undefined> = process.env, f: typeof fetch = fetch): Promise<boolean> {
  if (rateLimitMode(env) === "shared") {
    try { return await rateLimitWith(upstashStore(env.UPSTASH_REDIS_REST_URL!, env.UPSTASH_REDIS_REST_TOKEN!, f), key, max, windowMs); } catch { /* fall through */ }
  }
  return rateLimit(key, max, windowMs);
}
