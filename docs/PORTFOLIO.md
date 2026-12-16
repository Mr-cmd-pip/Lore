# Portfolio kit

## One-paragraph description
**Lore** is a privacy-first, local-first web app that turns the data exports you already own (Spotify, Discord, GitHub, Netflix, YouTube, Letterboxd, Strava, ChatGPT, or any CSV) into a Wrapped-style recap, entirely in your browser: parsing in a web worker, storage in IndexedDB, deterministic analytics, and PNG/video/PDF exports in four aspect ratios. Nothing is uploaded; no analytics are installed. Currently a protected private beta (v0.9.0-beta.2). Stack: Next.js 16, React 19, TypeScript, Tailwind 4, Motion/GSAP, Vitest, Playwright, GitHub Actions, Vercel.

## Assets (all synthetic demo data)
**The finished package is in [`portfolio/`](../portfolio/MANIFEST.md)**: cover image, landing/dashboard/feature screenshots (desktop and mobile), recaps for all eight platforms, Life Lore, Loreprint and Identity artwork, timeline and comparison pages, architecture diagram, tech-stack overview, and a 51 s captioned walkthrough video (`portfolio/walkthrough.mp4`, recorded with `qa/walkthrough.mjs`). The manifest lists size and intended use per file. The portfolio website itself was not touched.

- `docs/screenshots/recap-16x9.png`, `docs/screenshots/recap-4x5.png`
- Visual QA gallery: `docs/EXPORT_QA.md` and `docs/screenshots/qa/`
- Architecture diagram: `docs/CASE_STUDY.md` (Mermaid)
- Case study: `docs/CASE_STUDY.md`

## Product walkthrough script (≈90 s read-aloud)
1. "Year-in-review recaps only exist where a company builds one, and they want your data. Lore flips that." (landing page)
2. "Press play on the demo: every number here is counted from sample files, nothing is estimated." (demo recap, three slides)
3. "To make your own, you import the export file you already downloaded. It's parsed in your browser; watch the network tab stay empty." (Import studio with preview and diagnostics)
4. "Before anything is saved you see what Lore detected, the date range, duplicates and skipped rows." (diagnostics panel)
5. "Customise the palette, font and motion; the same renderer draws the story and the exports." (Wrapped studio)
6. "Export for any surface: 9:16 stories, square, portrait or landscape, each composed natively, as image, video or PDF." (Export Studio)
7. "Life Lore tells one story across platforms without ever adding minutes to messages." (Life Lore)
8. "And when you're done, one button deletes everything." (Settings → Delete everything)

## 30–60 s demo video plan (screen recording, 1080p, no personal data)
| Time | Shot | On-screen text |
|---|---|---|
| 0–4 s | Landing hero "Your year, as lore." | Your year, as lore. |
| 4–14 s | Demo recap: intro → top artists → streak | Counted from your own files |
| 14–24 s | Import preview of a *demo* file; network tab visible and empty | Parsed in your browser. Nothing uploaded. |
| 24–34 s | Studio: switch palette and font | Make it yours |
| 34–46 s | Export Studio: 9:16 → 1:1 → 4:5 → 16:9 flip | Four native layouts |
| 46–54 s | Life Lore chapter, Loreprint art | One story, every platform |
| 54–60 s | Settings → Delete everything → empty dashboard | Yours to delete. |
Record with a fresh browser profile and the demo URLs (`/wrapped/demo?sources=demo:spotify,demo:netflix,demo:strava,demo:github&all=1`). Recorded: see `portfolio/walkthrough.mp4`. It has captions and no audio; add narration from the script above if wanted.

## Claims policy
No user counts, testimonials, revenue or performance claims beyond the measured, caveated benchmarks. Label it "private beta".
