/**
 * Geometry of the soft colour shapes behind a recap. Pure and deterministic (a function of the slide index only), so the live viewer,
 * PNG/PDF snapshots and the video canvas all draw the same arrangement. Units are percent of the frame.
 */
export interface Blob { x: number; y: number; w: number; h: number; c: 0 | 1 | 2 }

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
export const BACKDROP_ALPHA = 0.2;

export function backdropBlobs(index: number): Blob[] {
  return ([0, 1, 2] as const).map((k) => {
    const h = Math.abs(hash(`bd${index}-${k}`)), size = 45 + ((h >> 8) % 35);
    return { x: (h % 80) - 10, y: ((h >> 4) % 90) - 10, w: size * 1.5, h: size, c: k };
  });
}

export const lerpBlobs = (a: Blob[], b: Blob[], t: number): Blob[] =>
  a.map((p, i) => ({ c: p.c, x: p.x + (b[i].x - p.x) * t, y: p.y + (b[i].y - p.y) * t, w: p.w + (b[i].w - p.w) * t, h: p.h + (b[i].h - p.h) * t }));

/** Same easing as the live viewer's slide transitions (cubic-bezier .76,0,.24,1 approximated by smootherstep). */
export const easeInOut = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * x * (x * (x * 6 - 15) + 10); };

/** Canvas twin of the DOM backdrop (radial-gradient ellipses, no `ctx.filter`, which Safari lacks). */
export function drawBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number, blobs: Blob[], colors: [string, string, string]) {
  for (const b of blobs) {
    const cx = ((b.x + b.w / 2) / 100) * W, cy = ((b.y + b.h / 2) / 100) * H, rx = ((b.w / 2) / 100) * W, ry = ((b.h / 2) / 100) * H;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, colors[b.c]); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = BACKDROP_ALPHA; ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
}
