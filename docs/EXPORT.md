# Exports

All exports go through **Export Studio** (button on the last slide of any recap or Life Lore). One shared renderer (`SlideBody` + `ExportFrame` + `src/lib/backdrop.ts`) draws the viewer and every export, so what the live preview shows is what the file contains.

| Export | How | Notes |
|---|---|---|
| PNG | `html-to-image` on the shared frame | ratios 9:16 (1080×1920), 1:1 (1080×1080), 4:5 (1080×1350), 16:9 (1920×1080); scale ×1 or ×2 (up to 4K); one slide, or several as a STORE zip |
| Video | transparent slide frames composited over a canvas backdrop (morphing between slides), `canvas.captureStream` + `MediaRecorder` | 720p-class (6 Mbps) or 1080p-class (10 Mbps); 1–8 s per slide; progress, cancel, size estimate |
| PDF | hidden print sheet, one page per slide, `@page` size set | opens the browser print dialog; Chromium/Firefox honour the page size, Safari uses default paper |
| Loreprint PNG / SVG | SVG → canvas (PNG, 1080 / 2160 / 3840 short side); SVG is geometry + your optional title only | no metadata, ids, names or data attributes in the SVG (tested) |
| Identity card PNG | SVG → canvas at 2160×2700 | one card at a time |

## Options
Aspect ratio, resolution/quality, theme (palette), background on/off, slide selection (all / current / summary), seconds per slide. Escape or Cancel stops a running export; nothing is half-written.

## What can't be reproduced exactly
- Live slide-in animations and per-element spring motion don't exist in still exports; stills render the settled state (motion level "off" is forced so no mid-animation frames are captured). Video uses cross-fade and push-in on settled frames plus the animated backdrop.
- **Native layouts.** 9:16 is the story composition. 1:1, 4:5 and 16:9 are composed natively, not cropped: landscape frames put the headline pane beside the body; square and 4:5 stack headline over body; slides with no headline get a centred column over full-bleed art. The summary card reflows its columns to the frame. A geometry e2e renders every slide of four platforms at all four ratios through the real Export Studio and fails on text outside the frame or overlapping text (47 slides × 4 ratios). Judged by eye on contact sheets it is good, not perfect: unusually long names can still be tight at 16:9.
- Interactive widgets (e.g. the archetype rules disclosure) carry `data-noexport` and are removed from PNG and PDF output.
- The DOM backdrop (CSS radial gradients) and the canvas backdrop (video) are twin implementations of the same geometry; they match closely but not pixel for pixel. Canvas `filter` is not used (Safari lacks it).

## Video: what it is and isn't
- Feature-detected: needs `MediaRecorder` and `canvas.captureStream`; otherwise the tab says so and nothing is faked.
- **Container is whatever the browser can really record.** MP4 (H.264) is requested first, falling back to WebM (VP9, VP8). The extension comes from `MediaRecorder.mimeType` after recording, so a `.mp4` is always a real MP4. Chromium usually yields WebM; Safari MP4. Not every social uploader accepts WebM.
- Records in **real time** (a 30 s video takes about 30 s plus preparation); keep the tab visible. No audio.
- **Recorded duration is verified.** After recording, Lore reloads the file and compares its real duration with the expected one. If it is under 80%, the result shows a warning (“This browser could only record X s of the expected Y s…”) instead of silently handing you a short video. Cause, found by measurement: Chromium's MediaRecorder can drop most of a recording when the CPU is starved (it happens for both MP4 and WebM and is not caused by Lore's draw loop). Firefox and WebKit stayed within ±0.3 s. Mitigation is the warning plus advice (close other tabs, fewer slides, SD quality); the browser limit itself remains.
- The video e2e is tagged `@video`, runs serially in its own projects (`npm run test:e2e:video`: Chromium, Firefox, WebKit) with 3 slides, asserts duration within 1.5 s of expected and no truncation warning. The old Firefox “flake” was a fixed 60 s wait that a 27-slide, real-time export (~48 s alone) overran under parallel load. WebCodecs + an MP4 muxer would allow faster-than-real-time rendering; not built.
