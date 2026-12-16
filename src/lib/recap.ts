import { demoRecords } from "./demo";
import type { Aggregates } from "./types";
import { analyze, type Period, type Stats } from "./analytics";
import { fmtDay } from "./format";
import { hasHighlights } from "./highlights";
import { lifeSlides, type ChapterId, type LifeOptions } from "./life";
import { PLATFORMS } from "./platforms";
import type { PlatformId, Rec, UnitSpec } from "./types";

export type SlideKind = "total" | "peak" | "top" | "highlights" | "streak" | "discover" | "evolution" | "distance" | "elevation" | "types" | "calendar" | "archetype" | "milestones";
export const KINDS: { id: SlideKind; label: string; reveals: string }[] = [
  { id: "total", label: "Total activity", reveals: "your overall total for the period" },
  { id: "peak", label: "Peak day, week & month", reveals: "the dates you were most active" },
  { id: "top", label: "Top five", reveals: "your top artists / servers / repositories by name" },
  { id: "highlights", label: "Platform highlights", reveals: "platform extras such as albums, replays, first/last message dates, activity types" },
  { id: "streak", label: "Longest streak", reveals: "your longest run of consecutive active days" },
  { id: "discover", label: "Patterns", reveals: "your busiest hours and weekdays" },
  { id: "evolution", label: "Evolution", reveals: "your month-by-month activity" },
  { id: "distance", label: "Distance (Strava)", reveals: "total distance and per-activity-type distance, when the export states its unit" },
  { id: "elevation", label: "Elevation (Strava)", reveals: "total elevation gain and your biggest climb" },
  { id: "types", label: "Activity mix (Strava)", reveals: "how your time splits between activity types" },
  { id: "calendar", label: "Calendar heatmap", reveals: "which days of the last year you were active, and how much" },
  { id: "archetype", label: "Archetype", reveals: "the archetype label and the rule behind it" },
  { id: "milestones", label: "Milestones", reveals: "dates you crossed activity thresholds" },
];
export const DEFAULT_ORDER = KINDS.map((k) => k.id);

export type PeriodSpec =
  | { mode: "year"; year: number }
  | { mode: "quarter"; year: number; q: 1 | 2 | 3 | 4 }
  | { mode: "month"; year: number; month: number }
  | { mode: "custom"; from: string; to: string }
  | { mode: "all" };

export const PALETTES = {
  signal: { name: "Signal", bg: "#0B0B0C", fg: "#F4F1EA", a: "#C8FF3D", b: "#FF4FA3", c: "#6C5CFF" },
  paper: { name: "Paper", bg: "#F1ECE2", fg: "#111111", a: "#E8401F", b: "#1F3BFF", c: "#FFC400" },
  ultraviolet: { name: "Ultraviolet", bg: "#3512D6", fg: "#FFFFFF", a: "#FFE14D", b: "#FF7AD9", c: "#0B0B0C" },
  tangerine: { name: "Tangerine", bg: "#FF6A1F", fg: "#140A05", a: "#FFF1D6", b: "#140A05", c: "#FFD23F" },
} as const;
export type PaletteId = keyof typeof PALETTES;
export const FONTS = { grotesk: "Grotesk", editorial: "Editorial", mono: "Mono" } as const;
export type FontId = keyof typeof FONTS;
export const PATTERNS = { auto: "Per slide", rings: "Rings", stripes: "Stripes", blocks: "Blocks", arcs: "Arcs", none: "None" } as const;
export type PatternId = keyof typeof PATTERNS;
export type Intensity = "full" | "calm" | "off";

export interface RecapConfig {
  id: string;
  name: string;
  created: number;
  /** "spotify" | "discord" | "github" | "custom:<datasetId>" | "demo:<platform>" */
  sources: string[];
  period: PeriodSpec;
  palette: PaletteId;
  font: FontId;
  intensity: Intensity;
  pattern: PatternId;
  order: SlideKind[];
  hidden: SlideKind[];
  /** Present only for a Life Lore recap: replaces the per-platform slides with cross-platform chapters. */
  life?: LifeOptions;
  tz: string;
  /** Present on recaps pulled from the cloud: derived stats so they can be viewed without the raw data. */
  snapshot?: SourceData[];
}

export const browserTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export function newConfig(sources: string[]): RecapConfig {
  const multi = sources.length > 1;
  return {
    id: crypto.randomUUID(), name: "", created: Date.now(), sources, period: { mode: "year", year: new Date().getFullYear() },
    palette: "signal", font: "grotesk", intensity: "full", pattern: "auto", order: [...DEFAULT_ORDER],
    hidden: multi ? ["discover", "milestones"] : [], tz: browserTz(),
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
const lastDom = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function resolvePeriod(p: PeriodSpec): { period?: Period; label: string } {
  switch (p.mode) {
    case "year": return { period: { from: `${p.year}-01-01`, to: `${p.year}-12-31` }, label: String(p.year) };
    case "quarter": {
      const m1 = (p.q - 1) * 3 + 1;
      return { period: { from: `${p.year}-${pad(m1)}-01`, to: `${p.year}-${pad(m1 + 2)}-${lastDom(p.year, m1 + 2)}` }, label: `Q${p.q} ${p.year}` };
    }
    case "month": return { period: { from: `${p.year}-${pad(p.month)}-01`, to: `${p.year}-${pad(p.month)}-${lastDom(p.year, p.month)}` }, label: fmtDay(`${p.year}-${pad(p.month)}-01`, { month: "long", year: "numeric" }) };
    case "custom": return { period: { from: p.from, to: p.to }, label: `${fmtDay(p.from, { month: "short", day: "numeric", year: "numeric" })} – ${fmtDay(p.to, { month: "short", day: "numeric", year: "numeric" })}` };
    default: return { label: "All time" };
  }
}

export interface SourceData {
  key: string;
  platform: PlatformId;
  label: string;
  accent: string;
  unit: UnitSpec;
  demo: boolean;
  stats: Stats;
}

export const DEMO_NOW = Date.UTC(2026, 11, 15);

export function buildSource(key: string, records: Rec[], cfg: RecapConfig, meta?: { label: string; unit: UnitSpec; aggregates?: Aggregates }): SourceData {
  const demo = key.startsWith("demo:");
  const platform = (demo ? key.slice(5) : key.split(":")[0]) as PlatformId;
  const pm = PLATFORMS[platform];
  const unit = meta?.unit ?? pm.unit;
  const stats = analyze(records, { tz: cfg.tz, unit, period: resolvePeriod(cfg.period).period, steps: pm.steps, aggregates: meta?.aggregates, now: demo ? DEMO_NOW : undefined });
  return { key, platform, label: meta?.label ?? pm.label, accent: pm.accent, unit, demo, stats };
}

export interface Slide { id: string; kind: "intro" | "overview" | "summary" | "chapter" | SlideKind; source?: string; chapter?: ChapterId }

export function buildSlides(cfg: RecapConfig, sources: SourceData[]): Slide[] {
  if (cfg.life) return lifeSlides(cfg, sources);
  const kinds = [...cfg.order, ...DEFAULT_ORDER.filter((k) => !cfg.order.includes(k))].filter((k) => !cfg.hidden.includes(k));
  const live = sources.filter((s) => !s.stats.empty);
  const out: Slide[] = [{ id: "intro", kind: "intro" }];
  if (live.length > 1) out.push({ id: "overview", kind: "overview" });
  for (const s of live) for (const k of kinds) {
    if (k === "highlights" && !hasHighlights(s)) continue;
    const sx = s.stats.extras.strava;
    if (k === "distance" && !sx?.distance) continue; // Strava only, and only with a proven distance unit
    if (k === "elevation" && !sx?.elevation) continue;
    if (k === "types" && !(sx && sx.byType.length >= 2)) continue;
    if (k === "calendar" && s.stats.extras.daily.length < 3) continue; // too sparse to draw
    if (k === "milestones" && s.stats.milestones.length < 2) continue; // nothing beyond "first activity" to show
    out.push({ id: `${s.key}:${k}`, kind: k, source: s.key });
  }
  out.push({ id: "summary", kind: "summary" });
  return out;
}

/** Fixed demo recap. Every slide it produces carries a "DEMO DATA" badge. */
export function demoConfig(sources: string[] = ["demo:spotify", "demo:discord", "demo:github"], palette: PaletteId = "signal"): RecapConfig {
  // fully literal (no clock, no random id) so it can be prerendered
  return { id: "demo", name: "Demo recap", created: 0, sources, period: { mode: "year", year: 2026 }, palette, font: "grotesk", intensity: "full", pattern: "auto", order: [...DEFAULT_ORDER], hidden: sources.length > 1 ? ["discover", "milestones"] : [], tz: "UTC" };
}

export function sourceLabel(key: string): string {
  const demo = key.startsWith("demo:");
  const p = (demo ? key.slice(5) : key.split(":")[0]) as PlatformId;
  return (PLATFORMS[p]?.label ?? "Custom") + (demo ? " (demo)" : "");
}

export function demoSources(cfg: RecapConfig): SourceData[] {
  return cfg.sources.map((k) => buildSource(k, demoRecords(k.slice(5) as "spotify"), cfg));
}

/** Older saved recaps predate newer slide kinds; make them editable. */
export function normalize(cfg: RecapConfig): RecapConfig {
  return { ...cfg, order: [...cfg.order, ...DEFAULT_ORDER.filter((k) => !cfg.order.includes(k))] };
}
