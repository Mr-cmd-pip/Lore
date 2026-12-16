/** Shared export model: shapes, resolutions and the numbers the export dialog shows. Pure. */
export const RATIOS = {
  "9:16": { label: "Story · 9:16", note: "Stories, Reels, Shorts", w: 1080, h: 1920 },
  "1:1": { label: "Square · 1:1", note: "Square posts", w: 1080, h: 1080 },
  "4:5": { label: "Portrait · 4:5", note: "Portrait posts", w: 1080, h: 1350 },
  "16:9": { label: "Landscape · 16:9", note: "Presentations, video", w: 1920, h: 1080 },
} as const;
export type RatioId = keyof typeof RATIOS;

/** Images are drawn at the logical size above times `scale`; 2× of the 9:16 and 16:9 shapes is 4K (2160×3840 / 3840×2160). */
export const IMAGE_SCALES = { 1: "Standard", 2: "High (up to 4K)" } as const;
export type ImageScale = keyof typeof IMAGE_SCALES;

export const VIDEO_QUALITY = {
  sd: { label: "720p class", scale: 2 / 3, bps: 6_000_000 },
  hd: { label: "1080p class", scale: 1, bps: 10_000_000 },
} as const;
export type VideoQuality = keyof typeof VIDEO_QUALITY;

export const outSize = (r: RatioId, scale: number) => ({ w: Math.round(RATIOS[r].w * scale), h: Math.round(RATIOS[r].h * scale) });
/** Rough size from the requested bitrate. MediaRecorder treats it as a target, so the real file can differ. */
export const estimateVideoBytes = (bps: number, seconds: number) => (bps / 8) * seconds;
export const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
/** Page size in mm for printing a frame of this shape at a 152 mm short side (the sheet the old 9:16 PDF used). */
export const pageMm = (r: RatioId) => { const { w, h } = RATIOS[r], k = 152 / Math.min(w, h); return { w: Math.round(w * k), h: Math.round(h * k) }; };
export const fileSafe = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
