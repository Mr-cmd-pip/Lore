# Platforms: formats, status and limits

**Beta note (v0.9.0-beta.1).** `private-data/` held no real exports when this beta was cut, so Spotify, Discord, GitHub, YouTube, Netflix, Letterboxd and Strava are labelled **Experimental** in the app. They are fixture-tested only. As soon as a real export is available it is validated locally (aggregate counts and date ranges only, compared with an independent count) and the label changes. No export content is ever committed.

**Status key.** *Verified* = tested against a real export. *Documented* = built from public descriptions of the export, with synthetic test fixtures only. **Only ChatGPT is *Verified*, and only against one real export (below).** Lore must not claim real-world compatibility until real exports are tested (drop them in git-ignored `private-data/` and run them locally).

Format sources are community documentation (tutorials, parser projects), not official specs; none of these services publishes a stable schema. Parsers therefore match on header/field names, tolerate missing optional fields, and count unreadable rows as *skipped* rather than guessing.

| Platform | Status | File read | Unit | Entity / item | Notes and limits |
|---|---|---|---|---|---|
| Spotify | Documented (extended + basic) | `Streaming_History_Audio_*.json`, `StreamingHistory*.json` | minutes | artist / track | podcasts excluded; skip flag only in extended |
| Discord | Documented | `messages/…` in the data package | messages | server / channel | text never stored; opt-in word counts |
| GitHub | Documented (public events) + OAuth integration | events JSON / API | events (or contributions via OAuth) | repo / activity | public events ≈ 90 days, 300 max |
| Netflix | Documented | `ViewingActivity.csv` (`Start Time`, `Duration`, `Title`) | minutes | show / title | profiles combined; trailers (`Supplemental Video Type`) dropped; "Show: Season: Episode" split on the first colon, so titles containing a colon are grouped by their first segment; Start Time assumed UTC (per community data dictionary) |
| ChatGPT | **Verified on 1 real export** (2026-12-16) | `conversations.json` (`mapping`, `create_time`) | prompts | chat title / message | only your prompts counted; message text never read or stored (conversation titles ARE stored locally, as the item name for “top chats”); community sources disagree on whether `create_time` is seconds or ms, so values above 1e11 are treated as ms; branched/edited prompts each count |
| YouTube | Documented | Takeout `watch-history.json` | videos | channel / video | no watch duration exists in the export; YouTube Music, searches, ads and removed videos excluded; Takeout HTML history is not parsed (choose JSON) |
| Letterboxd | Documented | `diary.csv` (`Name`, `Year`, `Letterboxd URI`, `Watched Date`/`Date`) | films | decade / film | falls back to the *logged* `Date` if there is no `Watched Date`, with a warning; ratings not used yet |
| Strava | Documented | `activities.csv` (`Activity ID`, `Activity Date`, `Activity Type`, `Moving Time`/`Elapsed Time`, optionally `Distance`, `Elevation Gain`) | minutes | activity type / activity | dates are English-locale and UTC; non-English exports fall back to ISO parsing and otherwise skip the row; duplicate column names in the CSV are resolved by the first occurrence; **units**: distance is used only when stated in the header suffix (`Distance (km)`) or provable from two `Distance` columns (ratio ≈1000 → km vs m, ≈1609.344 → mi vs m); a single plain `Distance` is treated as unavailable with a warning (never guessed); plain elevation is assumed metres with a warning; speed only per type over activities with both distance and true moving time, at least 3; missing values stay unavailable, never zero. Layout still unverified against a real export |

## Real-export validation log
- **ChatGPT**, export dated 2026-12-07: ZIP contents were split `conversations-000.json` … `-005.json` (plus unrelated files); 515 conversations, 2,572 user prompts, all with `create_time` in float **seconds**; roles seen: `user`, `assistant` only; parser detected it, kept 2,572, skipped 0, 100% valid dates (2024-10-04 → 2026-12-07), UI import preview matched. Not yet seen: `system`/`tool` roles, non-English exports, older single-file `conversations.json`. The data itself stays in the user's Downloads/`private-data/`; nothing from it is in the repo.

## Not built, and why
- **Reddit**: couldn't confirm the request-export column layout from any reliable source. The generic mapper handles its CSVs today.
- **MyAnimeList / AniList**: MAL XML export fields are known (`my_start_date`, `my_finish_date`, `my_watched_episodes`, zero-date placeholders), but an XML path needs its own safe parser; AniList has no official export. Deferred.
- **Last.fm**: no official export (third-party tools only); the API needs a key. Deferred.
- **Steam**: playtime totals have no timestamps, so they cannot be placed in a year-in-review without inventing dates. Deliberately not built.
- **Instagram / TikTok**: export schemas change frequently and vary by account language; not safe to claim. Deferred until real exports are available.

Every platform's data is local-only (IndexedDB). Analytics, slides, archetypes, Life Lore and sharing work on any platform through the same normalized record; units are never mixed across platforms.
