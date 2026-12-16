# Prioritised beta issue backlog (2026-12-16)

| P | Item | Source | Needs |
|---|---|---|---|
| P0 | Physical-device pass (iPhone Safari, Android Chrome, macOS Safari, Windows Chrome/Edge) | v1.0 criterion 8 | devices/testers |
| P0 | Collect and triage tester feedback; fix critical items | v1.0 criterion 9 | testers + access decision |
| P1 | Real-export validation for Spotify, Discord (then GitHub, YouTube, Netflix, Letterboxd, Strava) | importers Experimental | exports from user |
| P1 | Decide tester access method (shareable links vs local run vs Pro) | `docs/TESTER_ACCESS.md` | user decision |
| ~~P1~~ done in beta.3 | Node 24 LTS chosen and applied; Dependabot #4 (`@types/node` 26) deferred by decision | `docs/DEPENDENCIES.md` | none |
| ~~P2~~ done in beta.3 | Archetype slide shows a bare square/circle in stills (reads as missing icon) | `docs/EXPORT_QA.md` | small design fix |
| ~~P2~~ done in beta.3 | Merge Tailwind 4.3.5 pair and Actions v7 bumps after visual check | `docs/DEPENDENCIES.md` | approval |
| P2 | Video recording truncates on CPU-starved Chromium (detected + warned; browser limit) | known limitation | none; monitor |
| ~~P3~~ done in beta.3 | Strava 1:1 footnote crowding; Life Lore 4:5 chapter whitespace; "details" footnote wording | `docs/EXPORT_QA.md` | polish |
| P3 | Re-test bypass-secret revocation after propagation; consider protection rotation | release checklist | user/time |
| P3 | `unsafe-inline` CSP; Firefox console note about guarded eval | `docs/SECURITY.md` | none before v1.0 |
| Later | Live Supabase/OAuth verification (Docker), then cloud features | separate gate | Docker |
