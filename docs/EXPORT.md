# Exports

| Export | How | Notes |
|---|---|---|
| PNG (Story 1080×1920, Square 1080×1080, Landscape 1920×1080) | `html-to-image` on a static summary card | summary card only |
| PDF | browser print of a print-only sheet | uses the browser's print dialog |
| Loreprint PNG (1080 / 2160 / 4320 px) | SVG → canvas | very large canvases can fail on some browsers; the UI says so |
| Video (720×1280, 720×720, 1280×720) | every slide rendered as a still, then recorded with `canvas.captureStream` + `MediaRecorder` | see below |

## Video: what it is and isn't
- Feature-detected: needs `MediaRecorder` and `canvas.captureStream`. Without them the dialog says video export is unavailable; nothing is faked.
- **Container is whatever the browser can really record.** Lore asks for MP4 (H.264) first and falls back to WebM (VP9, VP8). The dialog shows which will be produced and the file extension comes from `MediaRecorder.mimeType` after recording, so a `.mp4` is only ever a real MP4. Chromium typically yields WebM; Safari yields MP4. WebM plays in most browsers/players but not in every social-media uploader.
- It is **still slides with slow zoom and cross-fades**, not a capture of the animated viewer. Per-slide duration is configurable (1–8 s), with progress and cancel.
- It records in **real time** (a 30 s video takes ~30 s plus slide preparation) and browsers throttle background tabs, so keep the tab visible. No audio.
- Not investigated: WebCodecs (`VideoEncoder`) + an MP4 muxer would allow faster-than-real-time rendering and guaranteed MP4, but needs a muxing library; listed as a future improvement.
