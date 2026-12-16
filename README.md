# Lore — Your year, as lore.

*Every moment adds to your story.*

Turns the data you already own into a Wrapped-style, swipeable recap. **Local-first:** files are parsed in the browser, stored in IndexedDB and analysed by a deterministic TypeScript engine. Accounts, sync and sharing are optional extras that need a Supabase project; guest mode needs no backend, no environment variables and no secrets.

## Run
```bash
npm install
npm run dev            # http://localhost:3000
npm test               # Vitest: parsers, analytics, security, Supabase RLS (PGlite)
npm run test:e2e       # Playwright: Chromium + mobile (builds and serves on :3100)
npx playwright test --project=firefox --project=webkit   # other engines
```

## What it does
- **Import** Spotify, Discord, GitHub (public events, or OAuth for real commit/language totals), Netflix, ChatGPT, YouTube, Letterboxd, Strava, plus any CSV/XLSX/HTML table/TXT/nested JSON through a column mapper (date formats, suggestions, saved presets). ZIPs are size/name checked; spreadsheets are read as plain values only (no formulas, macros or scripts).
- **Recaps** with a 9:16 story viewer, studio, multi-platform recaps (units never summed). **Export Studio:** PNG (9:16, 1:1, 4:5, 16:9, up to 4K, zip for several slides), video, per-slide PDF, with live preview.
- **Lore features:** Life Lore (chaptered cross-platform story), Timeline, Lore vs. Lore (months/quarters/years/custom, refuses unfair comparisons), Lore Identity (ten rule-based identities with visible rules and per-card export), Loreprint (six deterministic generative styles, PNG + metadata-free SVG).
- **Guided import** with diagnostics: detected platform, coverage, duplicates, skipped rows, unsupported fields, cancel and retry.
- **Optional cloud:** guest / private / account modes, consent-based sync of derived stats only, public share links (`/r/…`) showing only approved statistics.

## Honest status
- **No platform parser has been verified against a real export yet.** Layouts come from community documentation; see `docs/PLATFORMS.md`. Real-export testing belongs in git-ignored `private-data/`.
- Supabase schema/RLS is tested on PGlite, **not** yet on a running Supabase stack; sign-in, GitHub OAuth and sync were never exercised live. See `docs/SUPABASE.md`, `docs/OAUTH.md`.
- Release status and feature classification: `RELEASE_CHECKLIST.md`.
- Not built: Reddit, MAL/AniList, Last.fm, Steam, Instagram/TikTok importers; WebCodecs/MP4 muxing; per-link OG images. See `PROGRESS.md` and `REPORT.md`.

## Docs
`RELEASE_CHECKLIST.md` · `PROGRESS.md` (decisions, milestones) · `REPORT.md` (final report) · `docs/SUPABASE.md` · `docs/OAUTH.md` · `docs/PLATFORMS.md` · `docs/EXPORT.md` · `docs/DEPLOY.md` · `/privacy` page.

## Layout
`src/lib` pure logic (parsers, analytics, lore, share, cloud, oauth, providers) · `src/components` UI · `src/app` routes · `supabase/` migrations + RLS tests · `e2e/` Playwright.
