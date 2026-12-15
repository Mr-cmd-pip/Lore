import type { FileEntry } from "../types";

const cache = new WeakMap<FileEntry, unknown>();

/** Parse a file as JSON once; returns undefined when it is not valid JSON. */
export function jsonOf(f: FileEntry): unknown {
  if (cache.has(f)) return cache.get(f);
  let v: unknown;
  if (/\.json$/i.test(f.name)) {
    try {
      v = JSON.parse(f.text);
    } catch {
      v = undefined;
    }
  }
  cache.set(f, v);
  return v;
}

export const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
export const firstObj = (v: unknown) => (Array.isArray(v) && isObj(v[0]) ? v[0] : undefined);
export const str = (x: unknown) => (typeof x === "string" ? x.trim() : "");

/** Parse timestamps like "2023-01-31 12:00", "2023-01-31 12:00:00.123456+00:00" or ISO. Zone-less values are UTC. */
export function parseTs(s: unknown): number {
  if (typeof s === "number") return s;
  if (typeof s !== "string") return NaN;
  let t = s.trim().replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) t += "T00:00:00"; // Safari rejects "2026-01-02Z"
  t = t.replace(/(\.\d{3})\d+/, "$1"); // Safari is strict about fractional-second length
  if (!/(Z|[+-]\d\d:?\d\d)$/.test(t)) t += "Z";
  return Date.parse(t.replace(/([+-]\d\d)(\d\d)$/, "$1:$2")); // "+0100" → "+01:00"
}
