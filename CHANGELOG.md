# Changelog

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
