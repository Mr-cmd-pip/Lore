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
- **Recaps** with a 9:16 story viewer, studio, multi-platform recaps (units never summed), PNG / PDF / video export.
- **Lore features:** Life Lore + Timeline, Lore vs. Lore (refuses unfair comparisons), Lore Identity (transparent rules), Loreprint (deterministic generative art, hi-res PNG).
- **Optional cloud:** guest / private / account modes, consent-based sync of derived stats only, public share links (`/r/…`) showing only approved statistics.

## Honest status
- **No platform parser has been verified against a real export yet.** Layouts come from community documentation; see `docs/PLATFORMS.md`. Real-export testing belongs in git-ignored `private-data/`.
- Supabase schema/RLS is tested on PGlite, **not** yet on a running Supabase stack; sign-in, GitHub OAuth and sync were never exercised live. See `docs/SUPABASE.md`, `docs/OAUTH.md`.
- Not built: Reddit, MAL/AniList, Last.fm, Steam, Instagram/TikTok importers; recap viewer upgrades (heatmaps, platform intros); WebCodecs/MP4 muxing; per-link OG images. See `PROGRESS.md` and `REPORT.md`.

## Docs
`PROGRESS.md` (decisions, milestones) · `REPORT.md` (final report) · `docs/SUPABASE.md` · `docs/OAUTH.md` · `docs/PLATFORMS.md` · `docs/EXPORT.md` · `docs/DEPLOY.md` · `/privacy` page.

## Layout
`src/lib` pure logic (parsers, analytics, lore, share, cloud, oauth, providers) · `src/components` UI · `src/app` routes · `supabase/` migrations + RLS tests · `e2e/` Playwright.
