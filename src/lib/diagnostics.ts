import { isObj, jsonOf } from "./parsers/util";
import type { FileEntry, ParseResult } from "./types";

export const MIN_TS = Date.UTC(1990, 0, 1);

/** Drop records with impossible dates (before 1990 or more than a day in the future) and report them. */
export function validateDates(r: ParseResult, now = Date.now()): { result: ParseResult; outOfRange: number } {
  const ok = r.records.filter((x) => x.ts >= MIN_TS && x.ts <= now + 864e5);
  const outOfRange = r.records.length - ok.length;
  if (!outOfRange) return { result: r, outOfRange: 0 };
  return {
    outOfRange,
    result: { ...r, records: ok, skipped: r.skipped + outOfRange, warnings: [...r.warnings, `${outOfRange} records had dates before 1990 or in the future and were left out.`] },
  };
}

export interface Quality { total: number; valid: number; validShare: number; level: "good" | "fair" | "poor"; notes: string[] }

export function quality(r: ParseResult, outOfRange: number): Quality {
  const valid = r.records.length;
  const total = valid + r.skipped;
  const validShare = total ? valid / total : 0;
  const notes: string[] = [];
  if (r.skipped) notes.push(`${r.skipped} of ${total} rows couldn't be read`);
  if (outOfRange) notes.push(`${outOfRange} had impossible dates`);
  for (const [k, n] of Object.entries(r.missing)) notes.push(`${k} missing on ${n} rows`);
  for (const f of r.files) if (!f.used) notes.push(`${f.name}: ${f.note ?? "ignored"}`);
  return { total, valid, validShare, level: validShare >= 0.98 ? "good" : validShare >= 0.8 ? "fair" : "poor", notes };
}

const mask = (n: string) => n.replace(/\d+/g, "#");
function keysOf(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return v.length ? [keysOf(v[0], depth)] : [];
  if (!isObj(v)) return typeof v;
  if (depth >= 2) return "{…}";
  return Object.fromEntries(Object.keys(v).slice(0, 25).map((k) => [k, keysOf(v[k], depth + 1)]));
}

/**
 * Structure-only description of files nobody recognised: masked paths, JSON key names, CSV headers.
 * It never includes a value, so it can be pasted into a bug report without exposing personal data.
 */
export function fingerprint(files: FileEntry[]): string {
  const seen = new Map<string, { n: number; shape: string }>();
  for (const f of files) {
    const key = mask(f.name);
    const prev = seen.get(key);
    if (prev) { prev.n++; continue; }
    let shape = "";
    if (/\.json$/i.test(f.name)) {
      const j = jsonOf(f);
      shape = j === undefined ? "invalid JSON" : JSON.stringify(keysOf(j));
    } else if (/\.csv$/i.test(f.name)) shape = `columns: ${f.text.split(/\r?\n/, 1)[0].slice(0, 300)}`;
    seen.set(key, { n: 1, shape: shape.slice(0, 600) });
  }
  return [...seen].slice(0, 30).map(([k, v]) => `${k} ×${v.n}  ${v.shape}`).join("\n");
}
