# Lore: release checklist (guest-first beta)

Status as of 2026-12-16. Every box marked done was run in this repo; nothing here is a claim about real-world exports except where stated.

## Feature classification
| Class | Features |
|---|---|
| **Fully implemented** (works offline in guest mode, unit + e2e tested) | Import studio (7-step guided flow, diagnostics, cancel/retry), custom CSV/XLSX mapper, Spotify/Discord/GitHub-events/Netflix/ChatGPT/YouTube/Letterboxd/Strava parsers *on synthetic fixtures*, analytics, story viewer (all platform slides, calendar, motifs), Export Studio (PNG up to 4K / zip, video, per-slide PDF), Life Lore 2.0, Loreprint 2.0 (PNG + SVG), Lore Identity (10 identities, per-card PNG), Timeline, Lore vs. Lore, settings/delete-all |
| **Verified on a real export** | ChatGPT only (1 export, counts validated). Nothing else. |
| **Fixture-only** (built from community docs, never met a real export) | Spotify, Discord, GitHub events, Netflix, YouTube, Letterboxd, Strava (incl. unit rules for distance/elevation) |
| **Needs live credentials / services** (coded + unit-tested, never run live) | Supabase sign-in (email, Google, GitHub), consent sync, public share links `/r/…`, GitHub OAuth integration (real commit/language totals), account deletion route. Schema + RLS verified only on PGlite. |
| **Experimental** | Video export (MediaRecorder; container is whatever the browser records; real-time, tab must stay visible); PDF (browser print dialog, page size honoured by Chromium/Firefox, Safari uses default paper); non-9:16 exports centre a portrait card |
| **Unsupported / not built** | Reddit, MAL/AniList, Last.fm, Steam, Instagram/TikTok importers; WebCodecs MP4; per-link OG images; Spotify/Discord OAuth (deliberately export-only) |

## Beta gate
- [x] `tsc --noEmit` clean · [x] ESLint clean · [x] Vitest 213/213 (19 files)
- [x] Playwright desktop + mobile + Firefox + WebKit + visual: **224 passed** (one 8.0 min run); axe re-run on desktop after adding `/identity`: 25 passed (light + dark)
- [x] `next build` passes · [x] `npm audit`: 0 vulnerabilities
- [x] Route audit (14 routes): 200s, 0 console errors, 0 dead internal links, no placeholder wording; the only disabled buttons are state-dependent (empty GitHub field, first/last reorder arrows, delete-all awaiting confirmation)
- [x] Guest mode makes no Supabase requests (e2e) and needs no env vars
- [x] No secrets in the repo; private data only under git-ignored `private-data/` (absent)
- [x] Cloud features hidden or marked unavailable when Supabase isn't configured
- [ ] **Real Spotify and Discord exports** (requested from the user; not yet received): validate counts only, then move them from *Fixture-only* to *Verified*
- [ ] Run `supabase start && supabase db reset` and the RLS tests on a real local stack (Docker was off)
- [ ] Live OAuth/sign-in pass with a Supabase project and GitHub OAuth apps
- [ ] Visual baselines exist for macOS only (`e2e/visual.spec.ts-snapshots/*-darwin.png`); regenerate on Linux before adding a CI job
- [ ] CI jobs for Firefox/WebKit/axe (currently run locally)
- [ ] Lighthouse / real-device mobile profiling (not done; see REPORT.md → Performance)

## Known limitations (to show testers)
- Parsers for everything except ChatGPT are unverified against real exports.
- Strava distance is only shown when the unit is provable from the header or from two `Distance` columns; a plain single `Distance` column is treated as unavailable with a warning.
- Video export: real-time, cross-fade/push-in rather than the live slide-in motion, Firefox "video export records a real file" is a known load-sensitive flake (passes alone).
- CSP keeps `'unsafe-inline'` for scripts (reasoned in `next.config.ts`); rate limits are per instance until a shared store is wired.
- Identity labels describe data patterns, not people; below 20 events the card is neutral.
