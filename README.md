# Lore — Your data. Your year. Your story.

Turns exported personal data into a Wrapped-style, swipeable recap. **Local-first:** files are parsed in the browser, stored in IndexedDB, and analysed by a deterministic TypeScript engine. No server, account or AI service is involved.

## Run

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # Vitest (parsers, ZIP safety, analytics)
npm run test:e2e     # Playwright (builds and serves on :3100)
```

**Environment variables: none are required.** There is no backend in this build, so there are no secrets to configure.

## What works

| Area | Status |
|---|---|
| Platforms | **Spotify, Discord, GitHub** (the MVP trio) + any CSV via manual column mapping |
| Import | JSON, CSV, ZIP. Detection by field structure, preview, duplicate detection, progress, clear errors |
| ZIP safety | entry-count / per-entry / total size caps, `..` and absolute-path rejection (checks the name the archive *declared*), only `.json`/`.csv` entries inflated |
| Analytics | totals, peak day/week/month, streaks, monthly series, top-N, hour/weekday distributions, milestones, % change vs previous period, rule-based archetype. Day buckets use an explicit time zone |
| Recaps | monthly, quarterly, yearly, all-time, custom range, multi-platform (units kept separate, never summed) |
| Viewer | 9:16 stage, segmented progress, tap zones, hold-to-pause, swipe, arrow keys / Space / R / Esc, replay, reduced-motion (starts paused, fades only) |
| Studio | palette, typography, animation intensity, background pattern, period, included stats, slide order, privacy preview, live preview |
| Export | PNG at 1080×1920, 1080×1080, 1920×1080; PDF via print |
| Privacy | Discord message text and DM names are never read/stored; delete a dataset, auto-expiry (30/90/365 days), delete everything |
| Motion | Motion for React (transitions, counters, reveals, path drawing, parallax) + GSAP (spinning rings, shape morph) |

Demo data (`src/lib/demo.ts`) is seeded and synthetic (fictional artists, servers and repos) and every slide it feeds shows a **DEMO DATA** badge.

## Honest limits

- **GitHub:** there is no commit-history export. The only secret-free source is the public events API: roughly the **last 90 days / 300 events**, and counts are *events*, not commits or languages.
- **Spotify / Discord formats** are implemented from the documented export layouts (extended + basic Spotify history; Discord `messages/index.json`, `c<id>/channel.json`, `messages.json` or the older `messages.csv`). Fixtures in `src/lib/__tests__` are hand-built from those layouts; validate against a real export before relying on edge cases. Unknown shapes fall through to the column mapper rather than being guessed.
- Parsing runs on the main thread (a Web Worker would be better for very large Discord packages).
- Dedup keys are `platform|ts|kind|entity|item|value`; two genuinely identical records in the same millisecond would collapse.

## Not built (deliberately, rather than faked)

OAuth connections, Supabase Auth/Postgres/Storage/RLS, encrypted token storage, API rate limiting, public share links (password, expiry, revocation), animated video export, HTML/TXT/XLSX imports, other platforms (Steam, YouTube, Reddit, Instagram, TikTok, Netflix, Letterboxd, Last.fm, Strava, AniList/MAL, ChatGPT), optional AI narration. These all need either provider developer credentials or a backend. The in-app text says so wherever it matters.

## Architecture

```
src/lib/types.ts        normalized record: {platform, ts (UTC ms), kind, entity, item?, value}
src/lib/platforms.ts    per-platform units, accents, how-to text
src/lib/parsers/        one module per platform + registry (index.ts). Add a platform = add a Parser
src/lib/files.ts        safe file/ZIP reading, dedupe
src/lib/analytics.ts    pure, deterministic engine + archetype rules
src/lib/recap.ts        recap config, periods, palettes, slide list
src/lib/store.tsx       IndexedDB store (datasets, import log, recaps, retention)
src/components/wrapped/ slide engine: motion primitives, slides, Viewer, export
src/app/                landing, dashboard, import, studio, settings, wrapped/[id]
```
