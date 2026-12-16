# Lore — development progress

Resume point for future sessions. Update at the end of every milestone.

## Decisions (user-approved)
- Local-first; guest mode must work with zero backend credentials.
- IndexedDB name stays `rewind` (renaming would orphan users' data).
- Supabase: migrations + RLS written and tested on a LOCAL stack; never touch the existing connected project (students/journals); no paid infra; no remote repo; no deploy without approval.
- Real Spotify/Discord exports are NOT yet validated. Parsers are fixture-tested against documented layouts only. Real files go in git-ignored `private-data/`.
- Don't stop between milestones unless blocked; document blockers and continue.

## Milestones
| # | Milestone | Status |
|---|---|---|
| 0 | Baseline, Lore rebrand, CI, .env.example | done (ab95552) |
| 1 | Parser depth, diagnostics, workers | done |
| 2 | Supabase schema/migrations/RLS (local) | done |
| 3 | Guest / account / private modes | done |
| 4 | Auth + provider adapters + GitHub integration | code + unit tests done; NOT verified live (needs Supabase + OAuth apps) |
| 4 | Auth + GitHub OAuth | todo |
| 5 | Public sharing | done (not verified live) |
| 6 | Extra import formats | done |
| 7 | More platforms (ChatGPT first) | partial: 5 of 10 platforms (Documented, not Verified) |
| 8 | Recap experience (Life Lore, Loreprint, Identity, Timeline, Lore vs Lore) | partial: signature features done, viewer polish not done |
| 9 | Export (video) | done (MediaRecorder; WebCodecs not built) |
| 10 | Security audit, QA, deployment prep | done (see REPORT.md) |

## Blockers / needs from user
- Real Spotify + Discord exports for compatibility verification.
- OAuth app registration (Google, GitHub, Spotify) and a Supabase project: instructions go in docs/.

## Milestone 1 notes (parser depth)
- Rec gained optional fields (album, skipped, commits, lang). `undefined` = "export didn't say"; never rendered as zero.
- Spotify: albums, replays (by play count), skip rate (only over rows with a boolean `skipped`), multi-year totals. Basic export has no album/skip data and says so.
- GitHub: pushes are events, never commits; commit totals only from payloads that report `size`/`commits`; languages only from PR payloads. Public API ≈ 90 days. A real commit/language history needs the OAuth + GraphQL integration (milestone 4).
- Discord: first/latest message, opt-in word/emoji counts (text read in memory, counts only stored; top-100 words are kept, so very personal words could appear in the highlights slide).
- Diagnostics: schema id, data-quality grade, date validation (<1990 / future dropped), per-file notes, structure-only fingerprint for unrecognised files.
- Web Worker (`lore.worker.ts`, `work.ts`): import pipeline and recap analytics run off-thread; analytics worker reads IndexedDB itself. Falls back to main thread.
- Perf (vitest, 150k Spotify rows): see `large datasets` test; thresholds 8s parse / 8s analyze, actual well under.
- NOT verified against real exports.

## Milestone 2 notes (Supabase)
- `supabase/migrations/20261216000000_init.sql`: 9 tables, RLS, column-level grants, `create_share_link`, `get_shared_recap`, `delete_my_cloud_data`.
- Verified with 20 PGlite tests (`supabase/tests/rls.test.ts`); mutation-checked (disabling RLS makes 5 fail).
- Docker daemon was not running, so `supabase start` is NOT yet verified. Docs in docs/SUPABASE.md.
- Cloud stores derived stats only, never raw records.

## Milestone 3 notes (modes + auth scaffolding)
- Modes live in IDB (`mode`): guest (default) | private (hard-blocks all cloud calls incl. sign-in) | account (requires config + sign-in).
- `src/lib/cloud/`: config gate (`cloudAllowed`, `mayUpload`), sync (consent-based, derived stats only, demo never), supabase adapter, browser/server clients, AuthProvider.
- No auto-upload of anything, ever. Sync UI lists recaps with a per-recap "what will be sent" description.
- Pulled cloud recaps carry `snapshot` (derived SourceData) so they can be viewed without raw data.
- Routes: /login, /auth/callback (PKCE exchange, `safeNext` open-redirect guard), POST /api/account/delete (same-origin check, server-verified user, rate limit, service role).
- Security helpers in `src/lib/security.ts` (sameOrigin, safeNext, rateLimit — in-memory, per-instance).
- UNVERIFIED live: sign-in flows, sync against a real Supabase. Verified: gating, payload contents, helpers, fail-closed routes.

## Milestone 4 notes (auth + GitHub integration)
- Provider registry (`src/lib/providers`) states permissions, coverage, limits per provider; only GitHub is "available", Spotify/Discord are export-only (documented why).
- GitHub flow: start/callback/sync/disconnect routes; AES-256-GCM token storage; state+PKCE cookie; same-origin checks; rate limits; fail-closed 501s (e2e covered).
- Synced data: contribution-day records (unit: contributions) + account aggregates (commits/PRs/reviews/languages) shown in GitHub highlights, labelled by source.
- Limits: GraphQL only returns counts per day/year (no commit timestamps); rate limit is per-instance memory.
- Docs: docs/OAUTH.md (registration steps).

## Milestone 5 notes (public sharing)
- Owner picks exact statistics (`src/lib/share.ts`); identifying ones (top artist/channel/repo) are off by default; demo never shareable.
- DB `create_share_link` stores a 24-char (144-bit) slug, bcrypt password, expiry, approved stats; `get_shared_recap` returns only those and `null` for unknown/expired/revoked.
- `/r/[slug]`: client page, anonymous RPC, password form, `noindex`, generic metadata (no per-recap OG so link-preview bots learn nothing). `robots.ts` disallows /r/.
- QR (qrcode, generated client-side), copy, revoke, delete in Settings.
- Not built: per-recap OG images (would need a server render of approved stats; decided against to keep unlisted links opaque), view analytics beyond a counter, public directory (visibility "public" only means "not described as unlisted").
- Limits: password attempts aren't rate-limited at DB level (bcrypt cost 10 slows guessing; add edge rate limiting before launch).

## Milestone 6 notes (more import formats)
- `src/lib/tables.ts`: .xlsx (JSZip + cached-value XML scan; date-styled serials → ISO; formulas/macros/external links never read), .html (tokenizer, scripts/styles dropped, tables only), .txt/.tsv (delimiter or dated-line detection), nested JSON → flattened rows, multi-CSV merge by header. All become plain CSV text, then the usual mapper.
- Legacy binary .xls is rejected with guidance (no safe parser bundled; SheetJS on npm is unmaintained/vulnerable).
- Mapper: column suggestions, explicit date formats (day-first/month-first/epoch), ambiguous slash dates refused rather than guessed, "dates as Lore reads them" preview, per-layout presets in IndexedDB (`mapperPresets`), multi-sheet table picker.
- Limits: XLSX shared-string rich text is concatenated; merged cells/hidden sheets aren't interpreted; ZIP-nested spreadsheets aren't opened (only top-level files); 1M-row cap.

## Milestone 7 notes (platforms)
- Researched export layouts first (web search): all community-documented, none official. Built Netflix, ChatGPT, YouTube, Letterboxd, Strava as tolerant parsers (`parsers/more.ts`) with metadata, demo data and tests; each says in its UI copy that it is not yet checked against a real export.
- Skipped with reasons: Reddit, MAL/AniList, Last.fm, Steam, Instagram/TikTok (docs/PLATFORMS.md).
- Not yet done for new platforms: bespoke intro/visual identity beyond accent color; platform-specific highlights slides (generic slides only).

## Milestone 8 notes (signature features)
- `src/lib/lore.ts` (pure, tested): `compare` (refuses deltas for unfinished/short/late-starting periods and explains), `timeline`, `traits` (7 Lore Identity traits with rule + evidence), `loreprint` (deterministic SVG shapes from monthly/hour data, FNV-seeded).
- Pages: /life (Life Lore: per-source cards in own units, traits, timeline), /compare, /loreprint (custom colours, 1080/2160/4320 PNG via canvas).
- NOT done: platform-specific intro slides, calendar heatmap, animated rankings, milestone reveals, morphing backgrounds in the viewer; Loreprint inside the recap viewer; Life Lore as a slide (the existing overview slide stays per-source).
- Life Lore does not compute a combined "days active across platforms" (stats don't carry day sets); it shows per-source values only.

## Milestone 9 notes (video export)
- `VideoExport` + `video.ts`: still slides + push-in + cross-fade, 3 shapes, 1–8 s/slide, progress, cancel, feature detection, extension from the real recorded mimeType. docs/EXPORT.md.
- e2e records a real file in Chromium (>5 KB, honest extension). Firefox/WebKit not yet run (M10).

## Viewer upgrades + platform highlights (done)
- analytics: `extras.daily` (371 days) and `extras.longest`.
- highlights for ChatGPT (counts only, no titles), YouTube, Netflix, Letterboxd, Strava.
- New `calendar` slide (12 months × days heatmap); per-platform intro line + pattern; ranking that re-sorts into place with counting values; milestone reveals with ring bursts and an emphasised latest; `MorphBackdrop` behind the viewer that morphs per slide (static when motion is off).
- Not done: backdrop is viewer-only (video/PNG exports don't include it); Strava highlights omit distance/elevation (parser reads time only).

## Release-candidate pass (2026-12-16)
- **Visual QA**: `qa/visual.mjs` sweep (10 targets × 6 viewports) fixed summary-card overflow (≥3 sources), intro title contrast, long peak dates, ChatGPT footer, highlights scaling, Life chapter crowding; 37 Chromium baselines in `e2e/visual.spec.ts-snapshots/` (`--project=visual`).
- **Motion**: `useTr()` makes raw `motion.*` transitions respect the motion level, fixing mid-animation bars in PNGs/reduced motion.
- **Strava**: distance/elevation/elapsed/speed with unit proof; plain single `Distance` stays unavailable with a warning.
- **Rendering**: one `SlideBody`/`ExportFrame`/`backdrop.ts` shared by viewer and exports. **Export Studio** replaces the old video dialog (ratios, 4K, selection, theme, background, progress, cancel, estimates).
- **Life Lore 2.0, Loreprint 2.0, Lore Identity 2.0, Timeline, Lore vs. Lore, guided import**: see REPORT.md table for commits; `/identity` is a new nav entry.
- **Parser/import improvements**: `importDiag.ts` (coverage, processed/duplicate/skipped, unlocked stats, unsupported fields, unused files), cancellable worker (`cancelImports`).
- **Security/perf**: CSP nonce decision documented in `next.config.ts`; `RateStore`; measurements in REPORT.md.
- **Blockers**: real Spotify/Discord exports (user waiting on the services), live Supabase/OAuth credentials. Neither blocked the work above.

## v0.9 beta pass (2026-12-16)
- **Freeze:** no new importers or features; classification in RELEASE_CHECKLIST.md.
- **Phase 2 (real exports) blocked:** `private-data/` absent. Importers other than ChatGPT labelled Experimental in-app.
- **Tests:** import-cancel e2e (worker terminated, nothing persisted); `@video` serial projects; Firefox flake root-caused (fixed 60 s wait vs ~48 s serial export under load); Chromium MediaRecorder truncation detected and warned; deterministic visual settle; Linux baseline CI job (never run).
- **Performance:** measured 10k to 1M records; fixed a stack overflow and a 10x redundant analysis on the landing page. See docs/PERFORMANCE.md.
- **Native exports:** 1:1, 4:5, 16:9 composed natively, geometry-tested across 47 slides x 4 ratios.
- **Security:** streaming capped ZIP inflate; Upstash rate-limit adapter with honest instance fallback; release-channel gate; error/404 pages; deletion test checks the database is empty. Decision: nonce CSP rejected (forces dynamic rendering of every page).
- **Supabase:** live integration tests + runner script written, not run (Docker down). PGlite tests kept.
- **Beta mode:** /help page (availability states, per-platform guides, data flow, local-only previewable report).
- **Lesson:** `upgrade-insecure-requests` breaks http://localhost in WebKit; now only sent for https sites. The 4-engine run is what caught it, so partial runs are not enough.

## Beta deployment pass (2026-12-16)
- MIT license, third-party notices (GSAP's non-OSI "no charge" license documented), GitHub security settings verified through the API, branch protection with required checks (admin bypass so the sole maintainer can still push).
- Vercel project created and protected before the first deploy; env limited to channel=beta and site URL.
- Found and fixed with new checks: /help hydration mismatch; false claim that ChatGPT titles are not stored.
- Blocked: live smoke tests (bypass credential not permitted), real exports, devices.
