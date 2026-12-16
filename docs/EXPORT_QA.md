# Visual export QA (2026-12-16, v0.9.0-beta.2, synthetic demo data only)

**Method.** Real files were produced through the real UI with `qa/ratios.mjs` and `qa/artifacts.mjs` against a production build on localhost (Chromium, macOS). 396 PNGs (8 platforms × all slides × 9:16, 1:1, 4:5, 16:9), 6 Loreprints, 3 identity cards, 3 PDFs, 1 video and 4 Life Lore chapters were opened and looked at. I viewed contact sheets of every platform at 16:9 and a spread of the others at 1:1, 4:5 and 9:16 (not every one of the 32 sheets individually) plus full-size renders of suspect slides. Automated geometry checks (47 slides × 4 ratios) already cover text outside the frame and text overlap; this review is about how it *looks*. **Not covered:** other browsers' rendering of the files, files opened on a phone, PDF pages rendered by Safari/Firefox.

## Results
| Export | Verdict | Notes |
|---|---|---|
| PNG 16:9 (all platforms) | **Pass** | side-by-side headline/body composition is consistent; charts, rankings, calendar heatmap and milestone timeline read well. Gallery: `png-discord-16x9.png`, `png-chatgpt-16x9.png` |
| PNG 1:1 | **Pass, 1 minor** | stacked layout, text sharp at 1080 px. Minor: Strava "How far you went" footnote sits ~8 px under the last bar. `png-strava-1x1.png` |
| PNG 4:5, 9:16 | **Pass** | `png-netflix-4x5.png`; 9:16 is the baseline composition |
| PDF | **Pass** | one 152×270 mm page per selected slide (checked 3 files), backgrounds and colours print, text sharp; multi-page break behaviour was not exercised beyond single-slide files in this pass. `pdf-pages.png` |
| Video (SD, 3 slides, H.264 MP4, 720×1280) | **Pass** | 9.0 s for 9 s expected, no truncation warning, cross-fades between slides, text crisp. `video-frames.png` |
| Loreprint (6 styles, 4:5, 1080×1350) | **Pass** | all six render distinct, clean art; Pulse and Constellation use little of the canvas by design. `loreprint-styles.png` |
| Lore Identity cards (2160×2700) | **Pass** | rule text legible; artwork distinct per identity. `identity-and-life.png` |
| Life Lore (4:5) | **Pass, 1 minor** | chapter pages put small body text in the upper half and leave the lower half empty. `identity-and-life.png` |

## Defects and polish items
**Status (beta.3): items 1–4 below were fixed after approval and re-checked in the story viewer, Export Studio PNG output at 1:1/4:5/16:9 and the Life Lore exports; Linux baseline for the Strava slide updated after inspection.** The list is kept as found.
1. **Archetype slide shows a plain lime square or circle above the archetype name** in every platform's export. It is the settled state of the decorative `MorphShape`; it can read as a missing icon. *Polish, P2.*
2. Strava 1:1 "How far you went": footnote crowds the last row. *P3.*
3. Life Lore chapter slides at 4:5: small text and a large empty area. *P3.*
4. ChatGPT "top chats" truncates long titles with an ellipsis (intended); the "details" footnote says chat titles aren't shown "here" while the adjacent slide does show them. *Wording, P3.*

## Not verified
Video in Firefox/WebKit and PDF in Safari were not visually inspected; the serial e2e only checks their duration and structure.
