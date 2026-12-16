# User acceptance testing plan (5–10 testers)

**Goal:** learn whether a stranger can get from "what is this?" to a verified, exported recap and a clean deletion, and where trust or accuracy breaks. No analytics or telemetry is added; everything is self-reported or a locally built report.

## Recruiting and access
Pick 5–10 people across platforms (at least 2 on a phone, 2 with a Windows machine, 1 Safari user) who use at least one supported service. Access method: see `docs/TESTER_ACCESS.md` (needs your decision). Tell them first: it's a beta, **never send raw exports or screenshots of personal data**, and they can stop at any time.

## Session script (30–45 min, moderated or self-guided)
| Step | Task | Observe / record |
|---|---|---|
| 1 | Open the link; say aloud (or write) what Lore is and who it is for | understanding of purpose |
| 2 | Watch the demo recap | confusion, delight, time to first "I get it" |
| 3 | Choose a platform; read the export guide | clarity of steps; did they find the Help page |
| 4 | Import their export | success/failure, warnings, detected platform and counts vs their expectation |
| 5 | Verify 2–3 numbers against an independent source | accuracy findings (numbers only, no raw data) |
| 6 | Generate a recap and customise palette/font/motion | discoverability, taste |
| 7 | Export a PNG (their ratio of choice), optionally video/PDF | success, quality, device |
| 8 | Build the Help report and read the preview | do they trust it; would they send it |
| 9 | Delete their data | do they find it; confidence it worked |
| 10 | Fill in the questionnaire (`BETA_TESTING.md`) | scores and free text |

## Measures
Task success (yes/partial/no) per step, time to import, number of blocking issues, and 1–5 ratings for: ease of use, import reliability, statistical accuracy, visual quality, performance, export quality, mobile usability, privacy confidence, overall satisfaction. Report them as counts and quotes from consenting testers only; with 5–10 people they are anecdotes, not statistics, and must not be presented as user numbers.

## Rules
Never ask for raw exports, message text, titles or account identifiers. Importer problems are reported as structure only. Testers can delete their data at the end. Keep notes anonymised.

## Triage
Each finding gets: severity (critical = data loss, wrong numbers presented as right, privacy leak, crash on import; major = flow blocked; minor), platform/browser, reproducibility. Critical findings block v1.0 (`docs/V1_READINESS.md`).
