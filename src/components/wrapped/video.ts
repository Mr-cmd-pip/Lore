/** Pure helpers for the video exporter (unit tested). */
export const VIDEO_SIZES = {
  story: { label: "Story 9:16", w: 720, h: 1280 },
  square: { label: "Square 1:1", w: 720, h: 720 },
  landscape: { label: "Landscape 16:9", w: 1280, h: 720 },
} as const;
export type VideoSize = keyof typeof VIDEO_SIZES;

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
  return { index, next: mix > 0 ? index + 1 : undefined, mix, zoom: 1 + 0.04 * (local / secPerSlide), done: t >= total };
}
