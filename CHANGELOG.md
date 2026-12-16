# Changelog

## 1.0.1 (2026-12-16)
- Reverted the 1.0.0 UI polish (sidebar icons, landing hero, dashboard) at the owner's request. `v1.0.0` still contains it; 1.0.1 is the same app without that UI polish.

## 1.0.0 (2026-12-16)
First stable release, published on the owner's explicit decision. Not yet done: physical-device testing (`docs/DEVICE_TESTING.md`) and real beta feedback; only the ChatGPT importer has been validated against a real export, so the other importers remain labelled Experimental. Cloud features remain off.
- **UI polish:** one labelled sidebar with a distinct icon per page (duplicate icon rail removed); calmer landing hero (sentence-case kicker, 700-weight headline with readable word gaps, shapes kept to the right, one primary button); dashboard with lighter numerals, shorter copy and no mini charts.
- Fictional sample data in `sample-data/` (test data only).

## 0.9.0-beta.3 (2026-12-16)
Maintenance release. No new features, no new platforms; cloud features remain off.
- **Visual polish** (from `docs/EXPORT_QA.md`): original per-archetype symbols replace the bare shape on the archetype slide; Strava "How far you went" footnote spacing; Life Lore chapter type now scales up when few platforms share a slide; clearer ChatGPT "details" footnote ("Message text is never read or stored").
- **Runtime:** Node.js 24 LTS everywhere (`.nvmrc`, `engines`, CI, Vercel project setting 24.x).
- **Dependencies:** Tailwind CSS and `@tailwindcss/turbopack` 4.3.5; GitHub Actions `checkout`, `setup-node`, `upload-artifact` at v7. `@types/node` 26 and TypeScript 7 deferred (TypeScript 7 does not resolve against `eslint-config-next`).
- **Tests:** the "delete all data" e2e retries the confirmation fill until React has hydrated (a WebKit-only race in the test, not the app). One Linux visual baseline updated after inspection (Strava spacing).
- **Docs and assets:** Dependabot review, visual export QA, tester access options, UAT plan, device sheet, v1.0 criteria, backlog, and the `portfolio/` asset package.

## 0.9.0-beta.2: first deployed beta (protected Vercel deployment)

Fixes found while preparing deployment; no new product features. `v0.9.0-beta.1` is untouched.

### Fixed
- `/help` produced a React hydration mismatch (browser facts were read during render). A new e2e now fails on any console error or hydration error across all pages.
- Help text and privacy page wrongly said ChatGPT conversation titles are never stored. They are stored **locally** (used for "top chats"); message text is never read or stored. A marker-string network and storage check (`qa/privacy.mjs`) found it.
- Axe scan, Firefox/WebKit CI differences and two e2e race conditions (see git history).

### Added
- MIT license, `THIRD_PARTY_NOTICES.md` (dependencies, fonts, GSAP terms), package metadata.
- `/terms` page, `BETA_TESTING.md` (with feedback questionnaire), `docs/DEVICE_TESTING.md` (physical-device plan, not yet performed), `docs/CASE_STUDY.md`.
- The Playwright suite can target a deployed URL (`BASE_URL`, optional `VERCEL_BYPASS`); `qa/privacy.mjs`.
- Dependabot, read-only CI token, protected `main`, private vulnerability reporting.

## 0.9.0-beta.1 — release candidate (not tagged until the final checks are recorded in RELEASE_CHECKLIST.md)

First controlled private beta. No new product features; stability, accuracy, privacy and deployment readiness.

### Fixed
- **Importing files above ~120,000 records never reached the preview** (stack overflow from `Math.min(...array)`). 1M records now import in ~2.5 s.
- **Forged-header ZIP bombs** were inflated before the size check noticed; entries are now streamed and cut off at the real size.
- Archetype rules widget was baked into exported PNGs/PDFs.
- 1:1 four-source summary overlapped its labels.
- Video export could silently produce a shortened file on a CPU-starved Chromium; the real duration is now verified and a warning is shown.
- Landing page analysed demo data ten times per load (mobile Lighthouse 79 → 98–100).
- Removed the deprecated `interest-cohort` Permissions-Policy token.

### Added
- Native 1:1, 4:5 and 16:9 export compositions (was: a centred portrait card).
- **Help & feedback** page: availability states, honest per-platform export guides, data-flow summary, and a bug report that is built locally, fully previewed, and never sent anywhere.
- Release channel gate: beta and production builds keep every cloud feature off until deliberately verified.
- Shared rate-limit adapter (Upstash REST) with a per-instance fallback that never claims to be distributed.
- Error and 404 pages that do not echo error text.
- Live Supabase integration tests and `scripts/verify-supabase-local.sh` (written, **not yet run**: Docker was unavailable).
- `docs/SECURITY.md`, `docs/PERFORMANCE.md`; deterministic, tagged tests for import cancel and video export; a Linux visual-baseline CI job.

### Changed
- Experimental labels: every importer except ChatGPT is fixture-tested only. Public share links are listed as *Coming later* in the beta.

### Known limitations
See `RELEASE_CHECKLIST.md`.
