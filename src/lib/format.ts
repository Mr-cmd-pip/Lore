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
