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
- Non-9:16 ratios place the portrait card centred with a feathered backdrop; the summary card reflows to the full frame.
- The DOM backdrop (CSS radial gradients) and the canvas backdrop (video) are twin implementations of the same geometry; they match closely but not pixel for pixel. Canvas `filter` is not used (Safari lacks it).

## Video: what it is and isn't
- Feature-detected: needs `MediaRecorder` and `canvas.captureStream`; otherwise the tab says so and nothing is faked.
- **Container is whatever the browser can really record.** MP4 (H.264) is requested first, falling back to WebM (VP9, VP8). The extension comes from `MediaRecorder.mimeType` after recording, so a `.mp4` is always a real MP4. Chromium usually yields WebM; Safari MP4. Not every social uploader accepts WebM.
- Records in **real time** (a 30 s video takes about 30 s plus preparation); keep the tab visible. No audio.
- e2e records a real file and verifies it in a `<video>` element (dimensions, finite duration within 2.5 s of expected, playback advances). WebCodecs + an MP4 muxer would allow faster-than-real-time rendering; not built.
