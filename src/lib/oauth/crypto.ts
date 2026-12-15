import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

// Server-only helpers (Node crypto). Used for OAuth token storage and the short-lived OAuth state cookie.
const b64u = (b: Buffer) => b.toString("base64url");

export function keyFrom(b64: string | undefined): Buffer {
  const k = Buffer.from(b64 ?? "", "base64");
  if (k.length !== 32) throw new Error("TOKEN_ENCRYPTION_KEY must be 32 random bytes, base64 encoded (openssl rand -base64 32)");
  return k;
}

/** AES-256-GCM. Output: v1.<iv>.<ciphertext+tag>. A fresh random IV per call. */
export function seal(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final(), c.getAuthTag()]);
  return `v1.${b64u(iv)}.${b64u(ct)}`;
}

export function open(sealed: string, key: Buffer): string | null {
  try {
    const [v, iv, body] = sealed.split(".");
    if (v !== "v1" || !iv || !body) return null;
    const raw = Buffer.from(body, "base64url");
    const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    d.setAuthTag(raw.subarray(raw.length - 16));
    return Buffer.concat([d.update(raw.subarray(0, raw.length - 16)), d.final()]).toString("utf8");
  } catch { return null; } // tampered, wrong key or malformed
}

export const randomToken = (bytes = 32) => b64u(randomBytes(bytes));
export const pkceChallenge = (verifier: string) => b64u(createHash("sha256").update(verifier).digest());
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export interface OAuthState { state: string; verifier: string; uid: string; exp: number }

export function sealState(s: OAuthState, key: Buffer) { return seal(JSON.stringify(s), key); }

/** Returns the stored state only if it is authentic, unexpired, belongs to this user and matches the state echoed by the provider. */
export function checkState(cookie: string | undefined, echoed: string | null, uid: string, key: Buffer, now = Date.now()): OAuthState | null {
  if (!cookie || !echoed) return null;
  const json = open(cookie, key);
  if (!json) return null;
  try {
    const s = JSON.parse(json) as OAuthState;
    if (s.exp < now || s.uid !== uid || !safeEqual(s.state, echoed)) return null;
    return s;
  } catch { return null; }
}
