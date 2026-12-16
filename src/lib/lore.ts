import type { Stats } from "./analytics";
import { fmtDay, fmtNumber, fmtShort, pct } from "./format";
import { DEFAULT_ORDER, type PeriodSpec, type RecapConfig, type SourceData } from "./recap";

/** A config good enough to compute stats for pages other than the recap viewer. Fixed id: nothing is persisted from it. */
export function lightCfg(sources: string[], period: PeriodSpec, tz: string): RecapConfig {
  return { id: "light", name: "", created: 0, sources, period, palette: "signal", font: "grotesk", intensity: "full", pattern: "auto", order: [...DEFAULT_ORDER], hidden: [], tz };
}

// ───────── Lore vs. Lore ─────────
export interface CompareRow { label: string; a: string; b: string; delta?: string }
export interface Comparison { rows: CompareRow[]; flags: string[]; comparable: boolean }

const sameUnit = (a: Stats, b: Stats) => a.unit.kind === b.unit.kind && a.unit.noun === b.unit.noun;
const change = (a: number, b: number) => (a === 0 ? undefined : `${b >= a ? "+" : "−"}${Math.abs(Math.round(((b - a) / a) * 100))}%`);

/** Compares two periods of the same source. It refuses a delta whenever the numbers wouldn't be like for like, and says why. */
export function compare(a: SourceData, b: SourceData, labelA: string, labelB: string, today: string, dataStart?: string): Comparison {
  // dataStart = first day present anywhere in the imported data (not the first active day inside a period).
  const flags: string[] = [];
  const A = a.stats, B = b.stats;
  if (A.empty || B.empty) {
    if (A.empty) flags.push(`No data in ${labelA}.`);
    if (B.empty) flags.push(`No data in ${labelB}.`);
    return { rows: [], flags, comparable: false };
  }
  if (!sameUnit(A, B)) return { rows: [], flags: ["These two use different units, so they can't be compared."], comparable: false };

  let like = true;
  const check = (s: Stats, label: string) => {
    if (s.period && s.period.to > today) { flags.push(`${label} isn't finished yet (it runs to ${fmtDay(s.period.to, { month: "short", day: "numeric", year: "numeric" })}).`); like = false; }
    if (s.period && dataStart && dataStart > s.period.from) { flags.push(`Your imported data only starts on ${fmtDay(dataStart, { month: "short", day: "numeric", year: "numeric" })}, after ${label} began, so earlier days may be missing.`); like = false; }
  };
  check(A, labelA); check(B, labelB);
  if (A.periodDays !== B.periodDays) { flags.push(`The periods have different lengths (${A.periodDays} vs ${B.periodDays} days), so totals aren't directly comparable; per-day figures are.`); like = false; }

  const avgA = A.total / A.activeDays, avgB = B.total / B.activeDays;
  const rows: CompareRow[] = [
    { label: "Total", a: fmtShort(A.total, A.unit), b: fmtShort(B.total, B.unit), delta: like ? change(A.total, B.total) : undefined },
    { label: "Active days", a: fmtNumber(A.activeDays), b: fmtNumber(B.activeDays), delta: like ? change(A.activeDays, B.activeDays) : undefined },
    { label: "Longest streak", a: `${A.longestStreak.length} days`, b: `${B.longestStreak.length} days` },
    { label: "Per active day", a: fmtShort(avgA, A.unit), b: fmtShort(avgB, B.unit), delta: change(avgA, avgB) },
    { label: "Top entry", a: A.topEntities[0]?.name ?? "—", b: B.topEntities[0]?.name ?? "—" },
    { label: "Lore Identity", a: A.archetype.name, b: B.archetype.name },
  ];
  return { rows, flags, comparable: like };
}

// ───────── Lore Timeline ─────────
export interface TimelineEvent { day: string; source: string; accent: string; text: string }

export function timeline(sources: SourceData[]): TimelineEvent[] {
  const out: TimelineEvent[] = [];
  for (const s of sources) {
    const st = s.stats;
    if (st.empty) continue;
    const add = (day: string | undefined, text: string) => day && out.push({ day, source: s.label, accent: s.accent, text });
    add(st.firstDay, "First activity in this period");
    add(st.peakDay?.day, `Biggest day: ${fmtShort(st.peakDay!.value, s.unit)}`);
    if (st.longestStreak.length >= 3) add(st.longestStreak.start, `Started your longest streak (${st.longestStreak.length} days)`);
    for (const m of st.milestones) add(m.day, m.label);
  }
  return out.sort((x, y) => x.day.localeCompare(y.day) || x.source.localeCompare(y.source));
}

// ───────── Lore Identity ─────────
export interface Trait { id: string; name: string; rule: string; evidence: string; earned: boolean }

/** Every trait states its rule and the numbers behind it. These describe activity patterns in this data, not personality. */
export function traits(s: SourceData): Trait[] {
  const st = s.stats;
  if (st.empty) return [];
  const t = (id: string, name: string, rule: string, earned: boolean, evidence: string): Trait => ({ id, name, rule, earned, evidence });
  const night = (st.hours.slice(22).reduce((n, x) => n + x, 0) + st.hours.slice(0, 5).reduce((n, x) => n + x, 0)) / st.total;
  const activeShare = st.activeDays / Math.max(1, st.periodDays);
  const top5 = st.topItems.reduce((n, x) => n + x.count, 0) / st.events;
  const build = s.platform === "github" ? st.extras.kinds.filter((k) => /Push|PullRequest(?!Review)|Create/.test(k.kind)).reduce((n, k) => n + k.count, 0) / st.events : 0;
  const talk = ["discord", "chatgpt"].includes(s.platform);
  return [
    t("night-owl", "Night Owl", "35% or more of activity between 22:00 and 04:59", night >= 0.35, `${pct(night)} of activity was in those hours`),
    t("builder", "Builder", "GitHub only: pushes, pull requests and new branches or repos make up 60% or more of events", build >= 0.6, s.platform === "github" ? `${pct(build)} of events` : "Only applies to GitHub data"),
    t("explorer", "Explorer", `at least 25 different ${s.platform === "spotify" ? "tracks" : "items"} and more than half of events are a different item`, st.distinctItems >= 25 && st.distinctItems / st.events > 0.5, `${fmtNumber(st.distinctItems)} different items across ${fmtNumber(st.events)} events`),
    t("completionist", "Completionist", "active on 80% or more of the days in the period", activeShare >= 0.8, `active on ${pct(Math.min(1, activeShare))} of days`),
    t("curator", "Curator", "your top five items make up 25% or more of all events", top5 >= 0.25 && st.events >= 20, `top five hold ${pct(top5)}`),
    t("collector", "Collector", "50 or more different artists, channels, shows or repositories", st.distinctEntities >= 50, `${fmtNumber(st.distinctEntities)} different`),
    t("storyteller", "Storyteller", "Discord or ChatGPT only: 1,000 or more messages in the period", talk && st.events >= 1000, talk ? `${fmtNumber(st.events)} messages` : "Only applies to Discord and ChatGPT data"),
  ];
}

// ───────── Loreprint ─────────
export interface PrintShape { d: string; fill: string; opacity: number; /** stroke-only shapes (lines, outlines) */ stroke?: number }

/** FNV-1a: stable 32-bit hash so the same data always draws the same print. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f = (n: number) => Math.round(n * 10) / 10;

/** One ring per source: a petal per month (length = that month's share of the source's busiest month), 24 hour dots, 7 weekday arcs. Nothing random except a seeded jitter. */
export function loreprint(sources: SourceData[], colors: string[], size = 1000, monthsShown = 36): PrintShape[] {
  const live = sources.filter((s) => !s.stats.empty).slice(0, 4);
  const shapes: PrintShape[] = [];
  const c = size / 2, unit = size / 1000;
  live.forEach((s, i) => {
    const st = s.stats, color = colors[i % colors.length];
    const r0 = (110 + i * 105) * unit;
    const rand = rng(hash(`${s.key}|${st.total}|${st.firstDay}|${st.events}`));
    const months = st.monthly.slice(-monthsShown), maxM = Math.max(1, ...months.map((m) => m.value));
    months.forEach((m, k) => {
      const a = (k / months.length) * Math.PI * 2 - Math.PI / 2, w = (Math.PI * 2) / months.length / 2.2;
      const len = (8 + (m.value / maxM) * 88) * unit, jitter = (rand() - 0.5) * 0.04;
      const p = (ang: number, r: number) => `${f(c + Math.cos(ang) * r)} ${f(c + Math.sin(ang) * r)}`;
      shapes.push({ d: `M ${p(a - w, r0)} Q ${p(a + jitter, r0 + len * 1.4)} ${p(a + w, r0)} Z`, fill: color, opacity: 0.35 + 0.6 * (m.value / maxM) });
    });
    const maxH = Math.max(1, ...st.hours);
    st.hours.forEach((v, h) => {
      const a = (h / 24) * Math.PI * 2 - Math.PI / 2, r = r0 - 14 * unit, rad = (1.5 + (v / maxH) * 6) * unit;
      shapes.push({ d: `M ${f(c + Math.cos(a) * r - rad)} ${f(c + Math.sin(a) * r)} a ${f(rad)} ${f(rad)} 0 1 0 ${f(rad * 2)} 0 a ${f(rad)} ${f(rad)} 0 1 0 ${f(-rad * 2)} 0 Z`, fill: color, opacity: 0.9 });
    });
  });
  return shapes;
}
