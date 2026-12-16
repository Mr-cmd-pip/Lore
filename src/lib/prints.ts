import { dayNum } from "./analytics";
import { hash, loreprint, type PrintShape } from "./lore";
import type { SourceData } from "./recap";

/**
 * Loreprint styles. Every print is a pure function of the selected sources' statistics and the options: same input, same artwork,
 * no randomness beyond a seeded jitter. Shapes are anonymous geometry: no names, text or identifiers are ever written into them.
 */
export type PrintStyle = "orbit" | "pulse" | "mosaic" | "constellation" | "bloom" | "chronicle";
export const STYLES: { id: PrintStyle; name: string; blurb: string }[] = [
  { id: "orbit", name: "Orbit", blurb: "circular patterns from your activity distribution" },
  { id: "pulse", name: "Pulse", blurb: "waveforms of day-by-day intensity" },
  { id: "mosaic", name: "Mosaic", blurb: "geometric tiles for each activity category" },
  { id: "constellation", name: "Constellation", blurb: "connected points for your milestones" },
  { id: "bloom", name: "Bloom", blurb: "radial petals from how often you were active" },
  { id: "chronicle", name: "Chronicle", blurb: "layered bands across time" },
];
export const PRINT_RATIOS = { "1:1": [1, 1], "4:5": [4, 5], "9:16": [9, 16], "16:9": [16, 9] } as const;
export type PrintRatio = keyof typeof PRINT_RATIOS;

export interface PrintOpts { colors: string[]; density: number; w: number; h: number }
export interface Print { shapes: PrintShape[]; /** wrap the shapes in this transform (orbit is drawn in a square and centred) */ transform?: string; how: string }

function rng(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (n: number) => Math.round(n * 10) / 10;
const seedOf = (s: SourceData) => hash(`${s.key}|${s.stats.total}|${s.stats.firstDay}|${s.stats.events}`);
const rect = (x: number, y: number, w: number, h: number) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;

/** A smooth path through points using midpoint quadratic curves. */
function smooth(pts: [number, number][]): string {
  if (pts.length < 2) return "";
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) d += ` Q${f(pts[i][0])} ${f(pts[i][1])} ${f((pts[i][0] + pts[i + 1][0]) / 2)} ${f((pts[i][1] + pts[i + 1][1]) / 2)}`;
  const l = pts[pts.length - 1];
  return `${d} L${f(l[0])} ${f(l[1])}`;
}

/** Day-by-day series for the last ≤371 days of a source (zeros are real "no activity" days). */
function series(s: SourceData): number[] {
  const d = s.stats.extras.daily;
  if (d.length < 3) return [];
  const a = dayNum(d[0][0]), b = dayNum(d[d.length - 1][0]), out = Array<number>(b - a + 1).fill(0);
  for (const [day, v] of d) out[dayNum(day) - a] = v;
  return out;
}

export function makePrint(style: PrintStyle, sources: SourceData[], o: PrintOpts): Print {
  const live = sources.filter((s) => !s.stats.empty).slice(0, 4);
  const { w: W, h: H } = o, shapes: PrintShape[] = [], col = (i: number) => o.colors[i % o.colors.length];
  const n = live.length;
  if (!n) return { shapes, how: "" };

  if (style === "orbit") {
    const S = Math.min(W, H);
    return { shapes: loreprint(live, o.colors, 1000, Math.round(36 * o.density)), transform: `translate(${f((W - S) / 2)} ${f((H - S) / 2)}) scale(${S / 1000})`,
      how: "One ring per source. Each petal is a month: its length and brightness are that month's share of the source's own busiest month. The 24 dots around each ring are the hours of the day, larger where you were more active. Density sets how many months are shown." };
  }

  if (style === "pulse") {
    live.forEach((s, i) => {
      const v = series(s); if (!v.length) return;
      const step = Math.max(1, Math.round(2 / o.density)), max = Math.max(...v), cy = (H * (i + 1)) / (n + 1), amp = (H / (n + 1)) * 0.42;
      const avg = (k: number) => { let t = 0, c = 0; for (let j = k - 1; j <= k + 1; j++) if (v[j] !== undefined) { t += v[j]; c++; } return t / c; };
      const top: [number, number][] = [], bot: [number, number][] = [];
      for (let k = 0; k < v.length; k += step) { const x = (W * 0.06) + ((W * 0.88) * k) / Math.max(1, v.length - 1), a = (avg(k) / max) * amp; top.push([x, cy - a]); bot.push([x, cy + a]); }
      shapes.push({ d: `${smooth(top)} L${f(bot[bot.length - 1][0])} ${f(bot[bot.length - 1][1])} ${smooth([...bot].reverse()).replace(/^M[^QL]+/, "")}Z`, fill: col(i), opacity: 0.45 });
      shapes.push({ d: smooth(top), fill: col(i), opacity: 0.95, stroke: Math.max(1.5, W / 500) });
      shapes.push({ d: smooth(bot), fill: col(i), opacity: 0.95, stroke: Math.max(1.5, W / 500) });
    });
    return { shapes, how: "One waveform per source across its last 12 months at most. Height at each point is that day's activity compared with the source's own busiest day, mirrored above and below the centre line and lightly smoothed over three days. Flat stretches are days with no activity. Density sets how many days are sampled." };
  }

  if (style === "mosaic") {
    live.forEach((s, i) => {
      const st = s.stats, top = st.topEntities.slice(0, 5), rest = Math.max(0, st.total - top.reduce((a, t) => a + t.value, 0));
      const vals = [...top.map((t) => t.value), ...(rest > 0 ? [rest] : [])], sum = vals.reduce((a, b) => a + b, 0) || 1;
      const rand = rng(seedOf(s)), y0 = (H * i) / n + H * 0.03, bh = H / n - H * 0.06;
      let x = W * 0.04; const bw = W * 0.92, gap = W * 0.008;
      vals.forEach((v, k) => {
        const tw = Math.max(0, (v / sum) * bw - gap), cells = Math.max(1, Math.round((3 + k) * o.density)), cw = tw / cells;
        for (let c = 0; c < cells; c++) for (let r = 0; r < 3; r++) shapes.push({ d: rect(x + c * cw + 1, y0 + r * (bh / 3) + 1, Math.max(0, cw - 2), bh / 3 - 2), fill: col(i), opacity: k === vals.length - 1 && rest > 0 ? 0.12 + rand() * 0.15 : 0.3 + rand() * 0.6 });
        x += tw + gap;
      });
    });
    return { shapes, how: "One row per source. Tile columns are the source's five biggest entries (artists, channels, repositories…) plus everything else, with width proportional to that entry's share of the source's own total. Each column is cut into cells; their brightness is seeded decoration. No names appear in the artwork. Density sets the cell count." };
  }

  if (style === "constellation") {
    const rand = rng(hash(live.map((s) => s.key).join("|")));
    for (let k = 0; k < Math.round(70 * o.density); k++) shapes.push({ d: `M${f(rand() * W)} ${f(rand() * H)}h${f(1 + rand() * 1.5)}v${f(1 + rand() * 1.5)}h${f(-(1 + rand() * 1.5))}z`, fill: col(3), opacity: 0.3 + rand() * 0.5 });
    live.forEach((s, i) => {
      const st = s.stats, m = st.monthly, max = Math.max(1, ...m.map((q) => q.value)), band = H / (n + 0.5), base = band * (i + 0.9);
      const pts = m.map((q, k): [number, number] => [W * 0.07 + ((W * 0.86) * k) / Math.max(1, m.length - 1), base - (q.value / max) * band * 0.8]);
      shapes.push({ d: pts.length > 1 ? pts.map((p, k) => `${k ? "L" : "M"}${f(p[0])} ${f(p[1])}`).join("") : "", fill: col(i), opacity: 0.75, stroke: Math.max(1.6, W / 450) });
      const mi = new Map(m.map((q, k) => [q.month, k]));
      const star = (x: number, y: number, r: number, op: number) => ({ d: `M${f(x)} ${f(y - r)}L${f(x + r * 0.28)} ${f(y - r * 0.28)}L${f(x + r)} ${f(y)}L${f(x + r * 0.28)} ${f(y + r * 0.28)}L${f(x)} ${f(y + r)}L${f(x - r * 0.28)} ${f(y + r * 0.28)}L${f(x - r)} ${f(y)}L${f(x - r * 0.28)} ${f(y - r * 0.28)}Z`, fill: col(i), opacity: op });
      pts.forEach((p, k) => shapes.push(star(p[0], p[1], (m[k].value / max) * W * 0.012 + W * 0.003, 0.7)));
      st.milestones.slice(0, 8).forEach((ms) => { const k = mi.get(ms.day.slice(0, 7)); if (k !== undefined) shapes.push(star(pts[k][0], pts[k][1], W * 0.026, 0.95)); });
    });
    return { shapes, how: "One line per source, left to right through its months. Height is that month's activity against the source's own busiest month; each point is a month, sized by activity. The large stars mark milestones you crossed (like your 100th or 1,000th event). The faint dust is seeded decoration. Density sets how much dust." };
  }

  if (style === "bloom") {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.46;
    live.forEach((s, i) => {
      const v = series(s); if (!v.length) return;
      const P = Math.max(6, Math.round(12 * o.density)), size = Math.ceil(v.length / P), rr = R * (1 - i * 0.2);
      for (let p = 0; p < P; p++) {
        const chunk = v.slice(p * size, (p + 1) * size), freq = chunk.length ? chunk.filter((x) => x > 0).length / chunk.length : 0; // share of days active
        const a = (p / P) * Math.PI * 2 + (i * Math.PI) / (2 * P) - Math.PI / 2, wid = (Math.PI * 2) / P / 2.1, L = rr * (0.18 + 0.82 * freq);
        const pt = (ang: number, r: number) => `${f(cx + Math.cos(ang) * r)} ${f(cy + Math.sin(ang) * r)}`;
        shapes.push({ d: `M${f(cx)} ${f(cy)} Q${pt(a - wid, L * 0.7)} ${pt(a, L)} Q${pt(a + wid, L * 0.7)} ${f(cx)} ${f(cy)}Z`, fill: col(i), opacity: 0.3 + 0.4 * freq });
        shapes.push({ d: `M${f(cx)} ${f(cy)} Q${pt(a - wid, L * 0.7)} ${pt(a, L)} Q${pt(a + wid, L * 0.7)} ${f(cx)} ${f(cy)}Z`, fill: col(i), opacity: 0.8, stroke: Math.max(1, W / 900) });
      }
    });
    shapes.push({ d: `M${f(cx - W * 0.012)} ${f(cy)}a${f(W * 0.012)} ${f(W * 0.012)} 0 1 0 ${f(W * 0.024)} 0a${f(W * 0.012)} ${f(W * 0.012)} 0 1 0 ${f(-W * 0.024)} 0Z`, fill: col(3), opacity: 0.9 });
    return { shapes, how: "One layer of petals per source, the outer layer first. The last 12 months at most are divided into petals; a petal's length is the share of days in that stretch with any activity, so longer petals mean you showed up more often. Density sets the number of petals." };
  }

  // chronicle
  const months = [...new Set(live.flatMap((s) => s.stats.monthly.map((m) => m.month)))].sort();
  const x = (k: number) => W * 0.05 + ((W * 0.9) * k) / Math.max(1, months.length - 1), band = (H * 0.62) / n, base = H * 0.86;
  let acc = months.map(() => 0);
  live.forEach((s, i) => {
    const by = new Map(s.stats.monthly.map((m) => [m.month, m.value])), max = Math.max(1, ...s.stats.monthly.map((m) => m.value));
    const lower = acc, upper = months.map((mo, k) => lower[k] + ((by.get(mo) ?? 0) / max) * band * (0.5 + 0.5 * o.density));
    const up: [number, number][] = upper.map((u, k) => [x(k), base - u]), lo: [number, number][] = lower.map((l, k): [number, number] => [x(k), base - l]).reverse();
    if (months.length > 1) shapes.push({ d: `${smooth(up)} L${f(lo[0][0])} ${f(lo[0][1])} ${smooth(lo).replace(/^M[^QL]+/, "")}Z`, fill: col(i), opacity: 0.6 });
    if (months.length > 1) shapes.push({ d: smooth(up), fill: col(i), opacity: 0.95, stroke: Math.max(1.2, W / 700) });
    acc = upper.map((u, k) => Math.max(u, lower[k]) + band * 0.04);
  });
  return { shapes, how: "Months run left to right. Each source is one layered band stacked on the one below; a band's thickness is that month's activity compared with the source's own busiest month, so bands show each source's rhythm, not its size relative to others. Density sets band thickness." };
}

/** Standalone SVG. Contains only the geometry and the title you typed: no source names, file names, dates or other metadata. */
export function printSvg(p: Print, o: { w: number; h: number; bg: string | null; title: string }): string {
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const paths = p.shapes.filter((s) => s.d).map((s) => s.stroke ? `<path d="${s.d}" fill="none" stroke="${s.fill}" stroke-opacity="${s.opacity}" stroke-width="${s.stroke}" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="${s.d}" fill="${s.fill}" fill-opacity="${s.opacity}"/>`).join("");
  const text = o.title ? `<text x="${o.w * 0.05}" y="${o.h * 0.95}" font-family="sans-serif" font-size="${Math.round(Math.min(o.w, o.h) * 0.035)}" font-weight="700" fill="${/^#?(f|e|d|c)/i.test(o.bg ?? "") ? "#111" : "#fff"}" fill-opacity="0.85">${esc(o.title)}</text>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}">${o.title ? `<title>${esc(o.title)}</title>` : ""}${o.bg ? `<rect width="${o.w}" height="${o.h}" fill="${o.bg}"/>` : ""}<g${p.transform ? ` transform="${p.transform}"` : ""}>${paths}</g>${text}</svg>`;
}
