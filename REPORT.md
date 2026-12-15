# Lore: implementation report (2026-12-16)

## Verified results
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| `eslint` | clean (0 errors, 0 warnings) |
| Vitest | **151 / 151** (12 files: parsers, analytics, formats, platforms, lore, share, cloud, oauth, video, malicious inputs, Supabase RLS on PGlite) |
| Playwright Chromium + mobile (Pixel 7) | **51 / 51** |
| Playwright Firefox | **50 / 50** |
| Playwright WebKit | **50 / 50** |
| axe (WCAG 2 A/AA, 11 pages × light/dark) | 0 violations (after one palette contrast fix) |
| `next build` | passes (run by the Playwright web server) |
| `npm audit` | 0 vulnerabilities |
| Video export | records a real file in Chromium (e2e); Firefox/WebKit pass the same test |
Screenshots at 390 / 820 / 1440 px for 11 pages are in `qa-screens/` (git-ignored, regenerate by screenshotting each route).

## Milestones
| # | Milestone | Status | Commit |
|---|---|---|---|
| 1 | Parser depth, analytics, workers, diagnostics | done | 7d4c3f0 |
| 2 | Supabase schema, RLS, tests | done on PGlite; local Docker stack **not run** (daemon was off) | 02baa42 |
| 3 | Guest / private / account modes, consent sync | done | e52c647 |
| 4 | Auth, provider registry, GitHub OAuth | code + unit tests; **not run live** | 4b5a2df |
| 5 | Public sharing `/r/[slug]` | done; DB logic tested, UI not run against live Supabase | 51046ea |
| 6 | XLSX / HTML / TXT / nested JSON / multi-CSV, mapper | done | a32e71d |
| 7 | More platforms | **partial**: Netflix, ChatGPT, YouTube, Letterboxd, Strava | 4e3acd4 |
| 8 | Recap experience + signature features | **partial**: Life Lore, Timeline, Lore vs. Lore, Identity traits, Loreprint done; viewer upgrades not | c45f3bb |
| 9 | Export | PNG/PDF kept; MediaRecorder video done; WebCodecs not built | 1e9864c |
| 10 | Security / QA / deploy prep | done except items below | 358e8bf |
Baseline commit preserved: ab95552. No remote repository was created.

## Not done / remaining
- Platforms: Reddit, MAL/AniList, Last.fm, Steam (not representable without inventing dates), Instagram/TikTok. Reasons in `docs/PLATFORMS.md`.
- Viewer: platform-specific intros, calendar heatmaps, animated rankings, milestone reveals, morphing backgrounds; platform-specific highlight slides for the new platforms.
- Life Lore as a recap slide (it is a page); cross-platform "days active" union.
- Spotify/Discord OAuth (deliberately export-only, see `docs/OAUTH.md`); Google/GitHub sign-in and magic link are coded but never exercised.
- Per-link OG images, WebCodecs MP4, nonce-based CSP, distributed rate limiting, CI jobs for Firefox/WebKit/axe.

## Unverified claims to resolve
1. **No parser has met a real export.** Spotify/Discord/GitHub were built from documented/known layouts; the five new platforms from community docs. Put real exports in `private-data/` (git-ignored) and run them locally.
2. Supabase: run `supabase start && supabase db reset` once Docker is up, and re-run `supabase/tests/rls.test.ts` equivalents against it.
3. OAuth flows end to end (needs a Supabase project and GitHub OAuth apps).
4. GitHub PKCE on OAuth Apps (state + client secret still protect the flow if ignored).

## Security findings (audit of this build)
- Fixed during the audit: Safari-incompatible date parsing (`2026-01-02Z`), low-contrast Paper palette accent, CSP/test interplay. Added CSP, HSTS, `X-Frame-Options`, `nosniff`, referrer/permissions policies, no `X-Powered-By`.
- By design: tokens AES-GCM encrypted and not selectable by clients; share-link hashes not selectable; share pages expose only approved stats; same-origin checks on mutating routes; open-redirect guard; `server-only` on service-role code.
- Residual risks: CSP allows inline scripts; rate limits are per-instance memory (add edge limits); share-link password guessing relies on 144-bit slugs + bcrypt (no DB-level throttle); parsers' ZIP size checks trust declared sizes plus JSZip's inflate checks.
- Removed the `@babel/helpers` override: `7.29.20` is now on the registry; install, lint, tests and build pass without it.

## Migrations / env vars
Migration: `supabase/migrations/20261216000000_init.sql`. Env vars: see `.env.example` and `docs/DEPLOY.md`. Deploy steps: `docs/DEPLOY.md`.

## Performance
150k-row Spotify parse is covered by a unit test (see `depth.test.ts`); parsing and analytics run in a Web Worker with main-thread fallback. No formal profiling or Lighthouse run was done.

## Next steps
Real-export validation → live Supabase/OAuth pass → remaining platforms → viewer upgrades → CI for all browsers.
