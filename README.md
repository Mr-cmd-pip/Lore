# Lore — Your year, as lore.

*Every moment adds to your story.*

Turns the data you already own into a Wrapped-style, swipeable recap. **Local-first:** files are parsed in the browser, stored in IndexedDB and analysed by a deterministic TypeScript engine. Accounts, sync and sharing are optional extras that need a Supabase project; guest mode needs no backend, no environment variables and no secrets.

> **Status: v1.0.1.** Local-first guest mode works without any backend. Cloud features (accounts, sync, public share links) are built but switched off. Only the ChatGPT importer has been validated against a real export; the others stay labelled Experimental.

![A Spotify recap at 16:9, all slides](docs/screenshots/recap-16x9.png)
*Synthetic demo data only. The same slides export natively at 9:16, 1:1, 4:5 and 16:9.*

## Run
Requires **Node.js 24 LTS** (`nvm use` reads `.nvmrc`).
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
- **Optional cloud (built, off in beta builds):** guest / private / account modes, consent-based sync of derived stats only, public share links (`/r/…`) showing only approved statistics.

## Honest status (v1.0.1)
- **Only the ChatGPT importer has met a real export** (one export, counts and date range matched). Spotify, Discord, GitHub, Netflix, YouTube, Letterboxd and Strava are fixture-tested and labelled *Experimental*. See `docs/PLATFORMS.md`.
- **Accounts, sync, OAuth sign-in and public share links are switched off** in beta and production builds (`NEXT_PUBLIC_LORE_CHANNEL`), because they have not been run against a live Supabase stack. Schema and RLS are tested on PGlite only. See `docs/SUPABASE.md`, `docs/SECURITY.md`.
- Video and PDF export are experimental and browser-dependent. See `docs/EXPORT.md`.
- Full feature classification and release gates: `RELEASE_CHECKLIST.md`. Not built: Reddit, MAL/AniList, Last.fm, Steam, Instagram/TikTok importers (any of them can be imported as CSV through the column mapper).

## Privacy
Files are parsed in your browser and stored in its IndexedDB (database `rewind`). Nothing is uploaded. No analytics, no tracking, no error reporting. The only request Lore makes on its own initiative is GitHub public activity when you press Fetch. Delete everything in Settings. The in-app **Help & feedback** page builds a bug report you can read before sharing it.

## Screenshots
Generated from the built-in demo data (no personal data): `e2e/visual.spec.ts-snapshots/` (macOS baselines for every platform slide and the studio at 390×844).

## Environment variables
None are needed. See `.env.example` and `docs/DEPLOY.md` (channel gate, Supabase, OAuth, Upstash).

## Testing
`npm run lint` · `npx tsc --noEmit` · `npm test` (Vitest) · `npm run test:e2e` (desktop + mobile) · `--project=firefox|webkit|visual` · `npm run test:e2e:video` (serial) · `scripts/verify-supabase-local.sh` (needs Docker; not yet run).

## Roadmap
Real-export validation for each importer · live Supabase/OAuth verification, then enabling cloud · Linux visual baselines from CI · nonce CSP only if pages become dynamic · further importers once real exports exist.

## Docs
`CHANGELOG.md` · `RELEASE_CHECKLIST.md` · `PROGRESS.md` (decisions, milestones) · `REPORT.md` (final report) · `docs/SECURITY.md` · `docs/PERFORMANCE.md` · `docs/SUPABASE.md` · `docs/OAUTH.md` · `docs/PLATFORMS.md` · `docs/EXPORT.md` · `docs/DEPLOY.md` · `/privacy` page.

## Architecture
Browser only: files → web worker parsers (`src/lib/parsers`) → normalized records → IndexedDB (`rewind`) → deterministic analytics (`src/lib/analytics`, `lore`, `identity`) → one shared renderer (`SlideBody`/`ExportFrame`) used by the viewer and by PNG/video/PDF exports. Optional Supabase/OAuth code under `src/lib/cloud`, `src/lib/oauth` and `supabase/` is gated off in beta builds. Stack: Next.js 16 (Cache Components), React 19, Tailwind 4, TypeScript, Motion + GSAP, Vitest, Playwright.

## License
MIT © 2026 Matthew Rimar Martus (`LICENSE`). Dependencies, fonts and their terms, including GSAP's non-OSI "no charge" license, are listed in `THIRD_PARTY_NOTICES.md`.

## Contributing and security
`BETA_TESTING.md` (testers) · `docs/CASE_STUDY.md` · `docs/DEVICE_TESTING.md` · `CONTRIBUTING.md` · `SECURITY.md` · issue templates for bugs and importer compatibility (never attach real exports).

## Layout
`src/lib` pure logic (parsers, analytics, lore, share, cloud, oauth, providers) · `src/components` UI · `src/app` routes · `supabase/` migrations + RLS tests · `e2e/` Playwright.
