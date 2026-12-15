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
| 3 | Guest / account / private modes | todo |
| 4 | Auth + GitHub OAuth | todo |
| 5 | Public sharing | todo |
| 6 | Extra import formats | todo |
| 7 | More platforms (ChatGPT first) | todo |
| 8 | Recap experience (Life Lore, Loreprint, Identity, Timeline, Lore vs Lore) | todo |
| 9 | Export (video) | todo |
| 10 | Security audit, QA, deployment prep | todo |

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
