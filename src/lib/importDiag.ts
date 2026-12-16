import type { Quality } from "./diagnostics";
import { extent } from "./format";
import type { ParseResult, PlatformId, Rec } from "./types";

export interface ImportDiag {
  coverage?: { from: string; to: string; days: number; activeDays: number };
  processed: number; // records read successfully (before duplicate removal)
  fresh: number;
  duplicates: number;
  skipped: number;
  /** Plain-language things the data will support, derived from the fields that are actually present. */
  stats: string[];
  /** Fields the export lacked, with how many rows lacked them. Never shown as zero. */
  unsupported: { field: string; rows: number }[];
  ignoredFiles: { name: string; note: string }[];
  warnings: string[];
}

const day = (ts: number) => new Date(ts).toISOString().slice(0, 10);
const has = (recs: Rec[], f: (r: Rec) => boolean) => recs.some(f);

/** What a staged import contains and what it can and can't power, from the parsed records themselves (no values leave this function). */
export function diagnose(platform: PlatformId, result: ParseResult, fresh: Rec[], duplicates: number, q?: Quality): ImportDiag {
  const all = result.records;
  const ts = all.map((r) => r.ts);
  const days = new Set(all.map((r) => day(r.ts)));
  const [lo, hi] = extent(ts);
  const coverage = ts.length ? { from: day(lo), to: day(hi), days: Math.round((hi - lo) / 864e5) + 1, activeDays: days.size } : undefined;
  const stats = ["Totals, busiest day, week and month", "Calendar heatmap and hour-of-day rhythm", "Streaks and milestones"];
  if (all.some((r) => r.entity)) stats.push("Top entries and rankings");
  if (platform === "strava") {
    if (has(all, (r) => r.dist !== undefined)) stats.push("Distance and pace by activity type");
    if (has(all, (r) => r.elev !== undefined)) stats.push("Elevation gain");
  }
  if (platform === "github" && has(all, (r) => r.commits !== undefined)) stats.push("Commit counts");
  if (platform === "github" && has(all, (r) => !!r.lang)) stats.push("Languages");
  if (platform === "spotify" && has(all, (r) => r.skipped !== undefined)) stats.push("Skipped tracks");
  if (result.aggregates?.words.length) stats.push("Most-used words and emoji (counts only)");
  const unsupported = Object.entries(result.missing).filter(([, n]) => n > 0).map(([field, rows]) => ({ field, rows }));
  const ignoredFiles = result.files.filter((f) => !f.used).map((f) => ({ name: f.name, note: f.note ?? "not used" }));
  const warnings = [...result.warnings, ...(q && q.level !== "good" ? [`Data quality is ${q.level}: ${Math.round(q.validShare * 100)}% of rows were readable.`] : [])];
  if (coverage && coverage.days > 60 && coverage.activeDays / coverage.days < 0.05) warnings.push(`Only ${coverage.activeDays} active days in a ${coverage.days}-day span: this may be a partial export.`);
  return { coverage, processed: all.length, fresh: fresh.length, duplicates, skipped: result.skipped, stats, unsupported, ignoredFiles, warnings };
}
