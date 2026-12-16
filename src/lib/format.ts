import type { UnitSpec } from "./types";

const nf = new Intl.NumberFormat("en-US");
export const fmtNumber = (n: number) => nf.format(Math.round(n));

/** Big-number form used on slides: durations become minutes, counts keep their noun. */
export function statNumber(value: number, unit: UnitSpec): { n: number; label: string } {
  return unit.kind === "duration"
    ? { n: Math.round(value / 60000), label: "minutes" }
    : { n: Math.round(value), label: unit.noun };
}

/** Compact inline form for lists. */
export function fmtShort(value: number, unit: UnitSpec): string {
  if (unit.kind === "count") return `${fmtNumber(value)} ${unit.noun}`;
  const min = Math.round(value / 60000);
  return min >= 120 ? `${fmtNumber(min / 60)} hours` : `${fmtNumber(min)} min`;
}

export function fmtDay(key: string, opts: Intl.DateTimeFormatOptions = { month: "long", day: "numeric" }) {
  const [y, m, d] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export const fmtMonth = (key: string) => fmtDay(`${key}-01`, { month: "long", year: "numeric" });
export const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Metres → "12.4 km" (one decimal under 100 km) and the exact mile equivalent. */
export const fmtKm = (m: number) => `${nf.format(m >= 1e5 ? Math.round(m / 1000) : Math.round(m / 100) / 10)} km`;
export const fmtMiles = (m: number) => `${nf.format(Math.round(m / 160.9344) / 10)} mi`;
export const fmtMetres = (m: number) => `${nf.format(Math.round(m))} m`;

/** Min and max of a number array of any size. `Math.min(...a)` throws RangeError (stack overflow) from roughly 120k elements, which record arrays easily exceed. */
export function extent(a: ArrayLike<number>): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < a.length; i++) { const v = a[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  return [lo, hi];
}
