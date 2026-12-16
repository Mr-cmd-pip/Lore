# Lore v0.9.0-beta.2: release checklist (beta.1 notes retained below)

Controlled private beta. Status as of 2026-12-16. Every checked box was run in this repo; unchecked boxes are open gates. Nothing here claims real-world compatibility beyond what is stated.

## Feature classification
| Class | Features |
|---|---|
| **Verified with real data** | ChatGPT import (one real export: 2,572 prompts, 0 skipped, date range and UI preview matched). Nothing else. |
| **Verified with synthetic fixtures** | Spotify, Discord, GitHub events, Netflix, YouTube, Letterboxd, Strava importers (incl. Strava unit rules); custom CSV/XLSX mapper; analytics; story viewer; Export Studio PNG (4 native layouts), Life Lore, Loreprint, Lore Identity, Timeline, Lore vs. Lore; guided import with cancel; delete-all; Help & feedback; security hardening |
| **Implemented but externally unverified** | Supabase sign-in, consent sync, share links, account deletion route (PGlite RLS tests only; live tests written, never run); GitHub OAuth integration; GitHub public-activity fetch against the real API (fixture-tested) |
| **Experimental** | Video export (browser-dependent container; Chromium can truncate under CPU load, detected and warned); PDF via browser print; all importers except ChatGPT (labelled in-app) |
| **Disabled in beta** | All cloud features (channel gate), unless `NEXT_PUBLIC_LORE_CLOUD=verified` |
| **Unsupported / not built** | Reddit, MyAnimeList, AniList, Last.fm, Steam, Instagram, TikTok importers; WebCodecs MP4; per-link OG images; Spotify/Discord OAuth (export-only by design) |

## 0.9.0-beta.3 release checks (2026-12-16)
- Node 24 everywhere; Vercel project `nodeVersion` read back as `24.x`.
- Local on Node 24: ESLint clean, `tsc` clean, Vitest 223 passed/17 skipped, `npm audit` 0 vulnerabilities, production build compiles, Playwright desktop+mobile+firefox+webkit 208 passed with 6 Firefox timeouts under load that all pass when re-run in isolation (18/18); WebKit "delete all" race fixed in the test.
- GitHub Actions on the release commit: all seven jobs green (check, e2e desktop/mobile/firefox/webkit, video, Linux visual). The manual `update_baselines` run changed exactly one baseline (Strava, inspected, committed).
- **Deployment (2026-12-16):** the newest production deployment is Ready and was built from commit `986fff4` (read back from the deployment record); project Node setting `24.x`. Both public aliases and the branch alias and the raw deployment URL answer 302 (sign-in) unauthenticated; protection is Vercel Authentication on all deployments, 0 bypass secrets, no password protection. Env: only `NEXT_PUBLIC_LORE_CHANNEL` and `NEXT_PUBLIC_SITE_URL`, so cloud is off (the cloud API routes answer 501/403 in the privacy script).
- **Smoke tests:** `qa/privacy.mjs` (13 checks) and route/header checks passed against a Node 24 production build of the same commit. They were **not** re-run against the live protected URL this time, because that needs a bypass secret or the owner's login and I did not create one; the live run of the identical app code passed for beta.2.

## Verification pass 2026-12-16 (post beta.2)
- **Deployment:** newest production deployment is `bf10b13` (Ready; application code identical to the tagged `c79a82c`, only tests/docs differ). Both aliases (`lore-teal.vercel.app`, `lore-ghost-of-deadlines-past.vercel.app`) answer 302 to Vercel sign-in for `/` and `/api/account/delete`; project protection = Vercel Authentication, all deployments; the project lists 0 automation-bypass secrets; env holds only `NEXT_PUBLIC_LORE_CHANNEL` (Production, Preview) and `NEXT_PUBLIC_SITE_URL`; no Supabase/OAuth variables, so cloud is off.
- **Limitation:** the bypass secret created for the live smoke test was revoked and the API confirms 0 entries, but it was **not independently re-tested after propagation** (one check immediately after revocation still returned 200, most likely propagation delay; I then deleted the local copy). Treat revocation as API-confirmed, not behaviour-confirmed. If this matters, rotate protection (disable and re-enable) or wait and note.
- **GitHub:** CI green on `bf10b13`; private vulnerability reporting enabled; secret scanning, push protection, Dependabot alerts/updates enabled (all read back from the API).
- **Dependabot:** reviewed in `docs/DEPENDENCIES.md`; nothing merged, awaiting approval.
- **Visual export QA:** `docs/EXPORT_QA.md`, no release-critical defects.
- **Tester access:** `docs/TESTER_ACCESS.md`, decision needed.
- **Real exports:** `private-data/` still absent; importers unchanged and still Experimental.
- **Physical devices:** not done; sheet in `docs/DEVICE_TESTING.md`.

## Beta.2 additions (2026-12-16)
- [x] MIT license + third-party notices; GitHub: private vulnerability reporting, secret scanning, push protection, Dependabot alerts and security updates verified **enabled** via the API; `main` protected (no force-push/deletion, 7 required CI checks, admin may push directly); workflow token read-only
- [x] Vercel project `lore` created, linked to the GitHub repo, `NEXT_PUBLIC_LORE_CHANNEL=beta`, no backend variables; Deployment Protection set to **all deployments**; unauthenticated requests to both production aliases and `/api/*` return 302 to Vercel sign-in (checked with curl)
- [x] Local production build: all-page console/hydration test, `qa/privacy.mjs` (no markers in any request, same-origin only, persistence, delete-all empties IndexedDB, report excludes personal data, disabled endpoints answer 501/403)
- [x] **Live tests against the protected Vercel deployment (commit c79a82c, `https://lore-teal.vercel.app`), 2026-12-16**, using a temporary automation-bypass secret that was revoked afterwards (API shows 0 bypass entries; unauthenticated requests return 302):
  - `qa/privacy.mjs`: all checks passed, no markers in any request, same-origin only, 0 console errors.
  - Full Playwright suite (desktop, mobile, Firefox, WebKit; 4 workers): 206 passed, 8 failed. Two failures were tests hard-coded to localhost (fixed, test-only); six were Firefox a11y runs timing out under remote latency and load. All eight passed on re-run. Serial video (Chromium, Firefox): 2 passed. This includes PNG ratios, PDF, video, Loreprint, Identity and Life Lore exports, console/hydration, 404, a11y light/dark and reduced motion.
  - Headers (CSP, HSTS, X-Frame-Options, nosniff, referrer, permissions, COOP), 404 page, robots, sitemap (incl. /terms) and OG image verified with curl.
  - Not done live: WebKit video (Linux/macOS WebKit differences), visual baselines (Linux CI only), real devices.
- [ ] Physical-device testing (`docs/DEVICE_TESTING.md`)
- [ ] Real exports (none in `private-data/`)

## Release gates (beta.1)
### Passed (on commit `6f58f62` plus a test-timeout/doc commit; see report for the exact final hash)
- [x] ESLint clean · [x] `tsc --noEmit` clean
- [x] Vitest **223 passed, 17 skipped** (the 17 are the live-Supabase tests, skipped without a local stack). One unidentified failure occurred in 1 of 3 runs after the last code change; 10 consecutive runs afterwards passed. Two heavy tests had a 5 s default timeout that was raised; treat Vitest as *intermittent under load* until proven otherwise.
- [x] Playwright desktop + mobile + Firefox + WebKit + visual: **242 passed**, 0 failed, 8.6 min (includes 37 visual baselines and axe on 13 pages × light/dark)
- [x] `npm run test:e2e:video` (serial; Chromium, Firefox, WebKit): **3 passed**
- [x] `next build` passes · [x] **fresh clone + `npm ci` + `next build` with an empty environment** passes and serves all routes (200s, unknown path 404, headers present)
- [x] `npm audit`: 0 vulnerabilities
- [x] History audit (all commits): no secrets, `.env`, archives or personal datasets; only demo-data baselines are images
- [x] Guest mode makes no Supabase requests and needs no env vars
- [x] Cloud off in beta/production builds even with Supabase vars set (unit-tested)
- [x] ZIP bombs with forged headers rejected at the real size (unit-tested); delete-all empties every IndexedDB store (e2e)

### Open (do not publish publicly until these are closed)
- [ ] **Real exports** for Spotify, Discord, GitHub, YouTube, Netflix, Letterboxd, Strava (none were available; `private-data/` absent). Validate counts, date range, timezone handling and duplicates against an independent count, aggregate results only.
- [ ] **Live Supabase stack:** `scripts/verify-supabase-local.sh` (needs Docker; Docker was not running). Until it passes, the cloud stays off.
- [ ] Live OAuth/sign-in pass with a dedicated Supabase project and GitHub OAuth app.
- [ ] **Linux visual baselines:** CI job exists (pinned Playwright container, `workflow_dispatch` regenerates and uploads them) but has never run because nothing has been pushed. Baselines are macOS-only.
- [ ] Real-device mobile testing (only emulation and Lighthouse so far).
- [ ] Real-user feedback from the private beta.
- [ ] **Before publishing the repository:** commit author metadata contains a personal email address. Decide whether to rewrite history or accept it; this was not changed.

## Known limitations (tell testers)
- Importers other than ChatGPT are unverified on real exports; use Help & feedback if numbers look wrong.
- Strava distance appears only when its unit is provable; otherwise omitted with a warning.
- Video is real-time and browser-dependent; Chromium may record a shorter file under load (a warning says so).
- CSP keeps `'unsafe-inline'` for scripts; rate limits are per instance unless Upstash is configured (`docs/SECURITY.md`).
- Identity labels describe data patterns, not people; under 20 events the card is neutral.
- Demo recap on a slow simulated mobile network scores Lighthouse performance 85 (`docs/PERFORMANCE.md`).

## Deployment protection change (2026-12-16, owner-approved)
Vercel Authentication changed from "all deployments" to **preview deployments only**: production (`lore-teal.vercel.app`, `lore-ghost-of-deadlines-past.vercel.app`) is now **public**; previews (for example Dependabot branches) stay behind sign-in. Done with `PATCH /v9/projects/{id}` `{"ssoProtection":{"deploymentType":"preview"}}`; to restore full protection set `"deploymentType":"all"`. After the change, unauthenticated requests to both aliases and `/wrapped/demo` answer 200; `qa/privacy.mjs` (13 checks) and `qa/sample-e2e.mjs` (14 checks, all eight fictional sample files) passed against the live URL with no bypass secret. Cloud features remain off (no Supabase/OAuth variables), so the public site stores nothing server-side. The site is described as a **public beta**; robots.txt allows indexing.

