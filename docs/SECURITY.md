# Security review (v0.9.0-beta.1)

Scope: what this repository does. Not a penetration test and not a compliance statement. Verified items name the test that proves them.

## Uploads and archives
| Threat | Defence | Evidence |
|---|---|---|
| Wrong file type | Extension allow-list; spreadsheets read as values only (no formulas, macros, scripts) | `malicious.test.ts` |
| Huge file | 300 MB per file; 20,000 entries per ZIP | tests |
| **ZIP bomb with honest headers** | declared uncompressed sizes checked before inflating (150 MB entry, 600 MB total) | `malicious.test.ts` |
| **ZIP bomb with forged headers** (declares 1 KB, inflates to GBs) | entries are inflated as a **stream** and abort the moment real output passes the per-entry cap or the shared total budget. Found and fixed in this release: previously `entry.async()` trusted the header | test builds a real 30 MB-of-zeros entry with both headers patched to say 1000 bytes; it is rejected at the 2 MB test cap |
| Path traversal / zip-slip | names with `..`, absolute paths, drive letters, backslashes, NUL reject the whole ZIP; nothing is ever written to a filesystem | tests |
| Deep JSON / wide JSON | nesting handled without crash; table rows capped | tests |
| Malicious HTML import | HTML is only scanned for `<table>` cells with a text parser; never inserted into the DOM | code audit: no `innerHTML`, `eval`, `new Function` anywhere in `src/` |
| Pathological record counts | 1M records parse in ~2.5 s without stack overflow (`Math.min(...array)` bug fixed) | `importDiag.test.ts` |

## Web
- **XSS:** React escapes all text; the only `dangerouslySetInnerHTML` is the constant theme script. Share-page values are rendered as text.
- **CSP (production):** `default-src 'self'`, no remote scripts, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and `upgrade-insecure-requests` when `NEXT_PUBLIC_SITE_URL` is https (WebKit upgrades `http://localhost` too, which broke every local WebKit test run, so it is not sent for http sites), `connect-src` limited to self and the configured Supabase origin. Plus HSTS, `nosniff`, `X-Frame-Options: DENY`, strict referrer policy, COOP, locked-down Permissions-Policy.
- **Inline scripts:** CSP still allows `'unsafe-inline'` for `script-src`. Next's bootstrap and the pre-paint theme script are inline. A nonce policy needs per-request HTML (dynamic rendering on every page), which would give up static prerendering and the CDN; that is a deliberate trade-off for a local-first app whose pages hold no user data on the server. Consequence: if an attacker could inject markup they would not be blocked by CSP, so the primary XSS defence is the absence of injection sinks (above).
- **Clickjacking / open redirect:** frame-ancestors none; `safeNext()` only accepts same-origin paths (tested).

## Backend (all OFF in beta/production builds, see below)
- **OAuth callback:** state + PKCE verifier sealed in an HttpOnly cookie bound to the user id; code exchange server-side; tokens encrypted at rest (AES-GCM, key from env), never selectable by clients (column grants), proven in `rls.test.ts`.
- **Sessions:** Supabase-managed cookies/JWT. Live checks are written (`supabase/tests/live.test.ts`) but **not yet run**.
- **Public recap authorization:** viewers can call only `get_shared_recap`, which returns just the owner-approved keys; missing/expired/revoked are indistinguishable; password hashes are not selectable. Proven on PGlite, not yet on a live stack.
- **Rate limiting:** `limit()` uses a shared Upstash Redis counter when `UPSTASH_REDIS_REST_URL`/`TOKEN` are set, otherwise a **per-instance** counter, which is not protection against a distributed attacker. If the shared store fails it falls back to the per-instance limiter, not to “allow”. Add Vercel Firewall rules for real protection.

## Beta gate for backend features
`NEXT_PUBLIC_LORE_CHANNEL` (`development` | `beta` | `production`; default `beta` in any production build). In `beta` and `production`, `cloudConfigured()` is false even if Supabase variables exist, unless `NEXT_PUBLIC_LORE_CLOUD=verified` is set deliberately. Effects: no Supabase client, no sign-in, no sync, no share links, no OAuth routes (they answer “unavailable”), and the UI says so. Tested in `cloud.test.ts`.

## Data deletion
Settings → Delete everything clears the whole IndexedDB database; e2e now asserts every store is empty afterwards, not just that the UI looks empty. The only other local key is the theme preference (`localStorage: rw-theme`), which holds no user data.

## Dependencies
`npm audit`: 0 vulnerabilities at release candidate. CI fails on high severity.

## Findings not fixed
- Firefox prints a CSP console error ("blocked a JavaScript eval") on pages that load the importer dependencies: a bundled library feature-tests `Function("return function*(){}")` inside try/catch. The CSP correctly refuses it, the library falls back, nothing breaks, and `'unsafe-eval'` is deliberately not allowed.
- `unsafe-inline` scripts (above).
- Per-instance rate limits unless Upstash is configured.
- Live Supabase/OAuth behaviour unverified (Docker unavailable here).
- Git history contains the author's personal email address in commit metadata (see RELEASE_CHECKLIST.md before publishing).
