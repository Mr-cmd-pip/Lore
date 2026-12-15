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
