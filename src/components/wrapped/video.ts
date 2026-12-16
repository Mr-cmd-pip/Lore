/** Pure helpers for the video exporter (unit tested). Sizes live in export.ts. */
const CANDIDATES = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];

/** First container the browser can really record. Undefined means video export is unavailable. */
export function pickMime(isSupported: (m: string) => boolean): { mime: string; ext: "mp4" | "webm"; label: string } | undefined {
  const mime = CANDIDATES.find((m) => { try { return isSupported(m); } catch { return false; } });
  if (!mime) return undefined;
  const ext = mime.startsWith("video/mp4") ? "mp4" : "webm";
  return { mime, ext, label: ext === "mp4" ? "MP4" : "WebM" };
}

export function videoSupport(): ReturnType<typeof pickMime> {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined" || !("captureStream" in HTMLCanvasElement.prototype)) return undefined;
  return pickMime((m) => MediaRecorder.isTypeSupported(m));
}

/** What to draw at time t: the current slide with a slow push-in, cross-fading into the next one at the end. */
export function frameAt(t: number, slides: number, secPerSlide: number, fade = 0.45) {
  const total = slides * secPerSlide;
  const clamped = Math.min(Math.max(t, 0), total - 1e-6);
  const index = Math.min(slides - 1, Math.floor(clamped / secPerSlide));
  const local = clamped - index * secPerSlide;
  const f = Math.min(fade, secPerSlide / 2);
  const mix = index < slides - 1 && local > secPerSlide - f ? (local - (secPerSlide - f)) / f : 0;
  // the backdrop starts drifting to the next slide's arrangement a little before the cross-fade, like the live viewer
  const span = Math.min(1.2, secPerSlide * 0.6);
  const morph = index < slides - 1 && local > secPerSlide - span ? (local - (secPerSlide - span)) / span : 0;
  return { index, next: mix > 0 ? index + 1 : undefined, mix, morph, zoom: 1 + 0.04 * (local / secPerSlide), done: t >= total };
}
