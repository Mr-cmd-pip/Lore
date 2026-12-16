# Lore: implementation report

## v0.9.0-beta.3 maintenance sprint (2026-12-16)
Approved scope only: Node 24 LTS standardisation, five Dependabot merges, four visual polish fixes, portfolio package (`portfolio/`), docs. No features, cloud still off, protection untouched, v1.0 not published. Results are in `RELEASE_CHECKLIST.md` and `CHANGELOG.md`.

## Post-beta.2 validation (2026-12-16)
Deployment and security re-verified (`RELEASE_CHECKLIST.md`), Dependabot reviewed (`docs/DEPENDENCIES.md`), exports visually inspected (`docs/EXPORT_QA.md`), tester access options (`docs/TESTER_ACCESS.md`), UAT plan, device sheet, v1.0 criteria (`docs/V1_READINESS.md`: **not ready**, blocked on devices and tester feedback), portfolio kit (`docs/PORTFOLIO.md`, `docs/CASE_STUDY.md`). Real exports and physical devices remain unavailable.

## v0.9.0-beta.1 (release candidate), 2026-12-16
Controlled private beta; no new product features. Details: `CHANGELOG.md`, `RELEASE_CHECKLIST.md`, `docs/SECURITY.md`, `docs/PERFORMANCE.md`, `docs/DEPLOY.md`.

| Check (final tested commit `6f58f62`) | Result |
|---|---|
| ESLint / `tsc` | clean / clean |
| Vitest | 223 passed, 17 skipped (live Supabase, needs Docker); intermittent single failure seen once, unidentified, see checklist |
| Playwright desktop + mobile + Firefox + WebKit + visual | **242 passed**, 8.6 min |
| Video (serial, 3 engines) | 3 passed |
| Fresh clone, `npm ci`, `next build`, no env vars | pass; all routes served |
| `npm audit` | 0 vulnerabilities |

**Bugs found by this pass:** import of >120k records overflowed the stack; forged-header ZIP bombs; archetype widget baked into exports; 1:1 summary overlap; silent video truncation (browser limit, now detected); a WebKit-only breakage caused by my own `upgrade-insecure-requests` directive, caught by the WebKit run and fixed.
**Blocked:** real exports for 7 importers (none available), live Supabase tests (Docker off), Linux visual baselines (need a CI run, i.e. a push, which needs approval).
**Not claimed:** real-world compatibility beyond ChatGPT; production readiness of any cloud feature; absolute security or regulatory compliance.

---


> Updated for the Visual Refinement / Export Fidelity / Release Candidate pass. Latest numbers are in the first table; the milestone table below it is the original build. Release status: `RELEASE_CHECKLIST.md`.

## Verified results
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| `eslint` | clean (0 errors, 0 warnings) |
| Vitest | **213 / 213** (19 files; adds Strava units, export model, Life Lore, prints, identity, compare/timeline, import diagnostics, rate store) |
| Playwright desktop + mobile + Firefox + WebKit + visual | **224 / 224** in one run (8.0 min); includes 37 visual baselines (Chromium 390×844) |
| axe (WCAG 2 A/AA, 12 pages × light/dark) | 0 violations (desktop re-run after adding `/identity`: 25 / 25) |
| `next build` | passes (run by the Playwright web server) |
| `npm audit` | 0 vulnerabilities |
| Route audit | 14 routes: 200 (404 for an unknown path), 0 console errors, 0 dead internal links, no placeholder text |
| Export files | PNG header-checked for exact pixel size (1080×1350, 1920×1080, 2160×2160, identity 2160×2700, Loreprint 1080×1350); video decoded in a `<video>`: 720×720, finite duration ≈ slides, playback advances; PDF flow asserts one page per slide and `@page` size; SVG asserted free of metadata/ids/names |
Screenshots: `qa/visual.mjs` sweeps 10 targets (8 platforms, multi-platform, Life Lore) × 6 viewports (320–1440) and records geometry overflows to `qa-screens/` (git-ignored; regenerate with `node qa/visual.mjs`, contact sheets with `node qa/sheet.mjs`). Final sweep (re-run after the last change): no geometry issues on any of the 10 targets at all six viewports.

## Release-candidate pass (this session)
| Phase | Delivered | Commit |
|---|---|---|
| Viewer upgrades | calendar heatmap, per-platform intros, resolving rankings, milestone reveals, morphing backdrop | 2c7c11a |
| 1 Visual QA | demo query params + frozen viewer, overflow/contrast/footer fixes, screenshot regression suite | c679f5a |
| 3 Strava | unit-proven distance, elevation, elapsed, per-type speed; 3 new slides; 13 tests | bd7ed2e |
| 4+5 Rendering + Export Studio | one `SlideBody`/`ExportFrame`/backdrop for viewer, PNG, video, PDF; ratios 9:16/1:1/4:5/16:9, up to 4K, slide selection, theme, background, progress, cancel, size estimate | cf53452 |
| 2 Platform motifs | original signature compositions per platform | 72249c4 |
| 6 Life Lore 2.0 | chaptered story, customisation, shared viewer and export | ba349e9 |
| 7 Loreprint 2.0 | six styles, full customisation, PNG + metadata-free SVG | 6d1e316 |
| 8 Lore Identity 2.0 | ten identities, original artwork, rules + evidence, neutral fallback, per-card PNG | 312b671 |
| 9 Timeline + Lore vs. Lore | filters, month navigation, peaks; month/quarter/year/custom, per-day normalisation, missing-vs-zero, rankings, new milestones | c3a202b |
| 10 Guided import | 7 steps, diagnostics, cancel, retry, expected-source check | 26de555 |
| 11–13 | measurements, CSP decision, `RateStore`, audit, docs, `RELEASE_CHECKLIST.md` | (this commit) |

## Milestones (original build)
| # | Milestone | Status | Commit |
|---|---|---|---|
| 1 | Parser depth, analytics, workers, diagnostics | done | 7d4c3f0 |
| 2 | Supabase schema, RLS, tests | done on PGlite; local Docker stack **not run** (daemon was off) | 02baa42 |
| 3 | Guest / private / account modes, consent sync | done | e52c647 |
| 4 | Auth, provider registry, GitHub OAuth | code + unit tests; **not run live** | 4b5a2df |
| 5 | Public sharing `/r/[slug]` | done; DB logic tested, UI not run against live Supabase | 51046ea |
| 6 | XLSX / HTML / TXT / nested JSON / multi-CSV, mapper | done | a32e71d |
| 7 | More platforms | **partial**: Netflix, ChatGPT, YouTube, Letterboxd, Strava | 4e3acd4 |
| 8 | Recap experience + signature features | done (superseded by the 2.0 pass above) | c45f3bb |
| 9 | Export | PNG/PDF kept; MediaRecorder video done; WebCodecs not built | 1e9864c |
| 10 | Security / QA / deploy prep | done except items below | 358e8bf |
Baseline commit preserved: ab95552. No remote repository was created.

## Not done / remaining
- Platforms: Reddit, MAL/AniList, Last.fm, Steam (not representable without inventing dates), Instagram/TikTok. Reasons in `docs/PLATFORMS.md`.
- Spotify/Discord OAuth (deliberately export-only, see `docs/OAUTH.md`); Google/GitHub sign-in and magic link are coded but never exercised.
- Per-link OG images, WebCodecs MP4, CI jobs for Firefox/WebKit/axe, Linux visual baselines.
- Known export limits: video uses cross-fade/push-in, not live slide-in motion; DOM and canvas backdrops are twin implementations kept in sync by tests of the shared geometry; PDF goes through the browser print dialog.

## Unverified claims to resolve
1. **No parser has met a real export.** Spotify/Discord/GitHub were built from documented/known layouts; the five new platforms from community docs. Put real exports in `private-data/` (git-ignored) and run them locally.
2. Supabase: run `supabase start && supabase db reset` once Docker is up, and re-run `supabase/tests/rls.test.ts` equivalents against it.
3. OAuth flows end to end (needs a Supabase project and GitHub OAuth apps).
4. GitHub PKCE on OAuth Apps (state + client secret still protect the flow if ignored).

## Security findings (audit of this build)
- Fixed during the audit: Safari-incompatible date parsing (`2026-01-02Z`), low-contrast Paper palette accent, CSP/test interplay. Added CSP, HSTS, `X-Frame-Options`, `nosniff`, referrer/permissions policies, no `X-Powered-By`.
- By design: tokens AES-GCM encrypted and not selectable by clients; share-link hashes not selectable; share pages expose only approved stats; same-origin checks on mutating routes; open-redirect guard; `server-only` on service-role code.
- CSP: nonce-based CSP was investigated against Next's docs and rejected for now: it requires per-request rendering of every page, ending static prerendering, and hashes cannot work because Next's inline bootstrap scripts change per build. Compensating controls: no user HTML rendered, `object-src 'none'`, `base-uri`, `form-action`, `frame-ancestors 'none'`, allow-listed `connect-src`.
- Rate limiting: `RateStore` / `rateLimitWith` (src/lib/security.ts) lets a shared counter (e.g. Redis INCR+EXPIRE, free tier) replace the per-instance map with a one-line change per route; routes still use the in-memory limiter, so nothing paid was provisioned.
- Residual risks: CSP allows inline scripts; rate limits are per-instance memory (add edge limits); share-link password guessing relies on 144-bit slugs + bcrypt (no DB-level throttle); parsers' ZIP size checks trust declared sizes plus JSZip's inflate checks.
- Removed the `@babel/helpers` override: `7.29.20` is now on the registry; install, lint, tests and build pass without it.

## Migrations / env vars
Migration: `supabase/migrations/20261216000000_init.sql`. Env vars: see `.env.example` and `docs/DEPLOY.md`. Deploy steps: `docs/DEPLOY.md`.

## Performance (measured, Node 26, Apple silicon, this repo's code)
| Measurement | Result |
|---|---|
| Parse a 95 MB Spotify extended-history JSON (500,000 rows) | 0.39 s → 366,068 records (the rest had future dates and were dropped by the date check) |
| De-duplicate 366k new records / 50k new against 500k stored | 0.18 s / 0.22 s |
| Analyse 366k records, all-time | 1.3 s |
| Production JS chunks | 39 files, 2.3 MB raw; largest chunk 113 KB gzip, next five 48–76 KB gzip |
| Parsing/analytics run in a Web Worker (main-thread fallback); timeline renders month sections with `content-visibility: auto` and pages 120 events at a time |
Not measured: IndexedDB write throughput, heap use, mobile-device frame rates, export times on low-end hardware, Lighthouse. Nothing was optimised blindly: the numbers above showed no hot spot worth changing.

## Next steps
Real-export validation → live Supabase/OAuth pass → remaining platforms → viewer upgrades → CI for all browsers.
