import Papa from "papaparse";
import type { FileEntry, ParseResult } from "../types";
import { parseTs } from "./util";

export type DateFormat = "auto" | "dmy" | "mdy" | "epoch-s" | "epoch-ms";
export interface Mapping { ts: string; entity?: string; value?: string; noun: string; dateFormat?: DateFormat }

export function csvColumns(f: FileEntry): { columns: string[]; sample: Record<string, string>[] } {
  const r = Papa.parse<Record<string, string>>(f.text, { header: true, skipEmptyLines: true, preview: 5 });
  return { columns: r.meta.fields ?? [], sample: r.data };
}

const SLASH = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?)?$/i;

/** Parses one cell. Anything ambiguous or out of range is NaN (counted as skipped), never guessed. */
export function parseDate(raw: unknown, fmt: DateFormat = "auto"): number {
  const s = String(raw ?? "").trim();
  if (!s) return NaN;
  if (fmt === "epoch-s" || fmt === "epoch-ms" || /^\d{9,13}$/.test(s)) {
    const n = Number(s);
    if (!Number.isFinite(n)) return NaN;
    return fmt === "epoch-ms" || (fmt === "auto" && s.length >= 12) ? n : n * 1000;
  }
  const m = SLASH.exec(s);
  if (m && (fmt === "dmy" || fmt === "mdy")) {
    const [a, b] = [+m[1], +m[2]];
    const [d, mo] = fmt === "dmy" ? [a, b] : [b, a];
    let y = +m[3]; if (m[3].length === 2) y += 2000;
    let h = +(m[4] ?? 0); const min = +(m[5] ?? 0), sec = +(m[6] ?? 0);
    if (m[7]) { if (h < 1 || h > 12) return NaN; h = (h % 12) + (m[7].toUpperCase() === "PM" ? 12 : 0); }
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || min > 59 || sec > 59) return NaN;
    const t = Date.UTC(y, mo - 1, d, h, min, sec);
    return new Date(t).getUTCDate() === d ? t : NaN; // rejects 31 Feb etc.
  }
  return m ? NaN : parseTs(s); // slash dates in "auto" are refused until the user picks day-first or month-first
}

/** For slash dates: day-first or month-first if the sample proves it, otherwise `ambiguous`. */
export function detectDateFormat(values: string[]): { format: DateFormat; ambiguous: boolean; slash: boolean } {
  let dayFirst = false, monthFirst = false, slash = false;
  for (const v of values) {
    const m = SLASH.exec(v.trim());
    if (!m) continue;
    slash = true;
    if (+m[1] > 12) dayFirst = true;
    if (+m[2] > 12) monthFirst = true;
  }
  if (!slash) return { format: "auto", ambiguous: false, slash };
  if (dayFirst && !monthFirst) return { format: "dmy", ambiguous: false, slash };
  if (monthFirst && !dayFirst) return { format: "mdy", ambiguous: false, slash };
  return { format: "auto", ambiguous: true, slash };
}

const TS = [/^(timestamp|datetime|date_?time|created_?(at|on)?|date|time|when|day)$/i, /date|time|when|day/i];
const ENT = [/^(artist|channel|repo(sitory)?|project|category|name|title|genre|type|user|author|activity|sport|show|game|app)$/i];
const VAL = [/^(amount|count|duration|minutes|seconds|value|quantity|distance|score|total|price|calories|steps)$/i];

/** Suggests columns from header names; sample values break ties for the timestamp. */
export function suggestMapping(columns: string[], sample: Record<string, string>[]): { ts: string; entity: string; value: string } {
  const find = (res: RegExp[], ok: (c: string) => boolean = () => true) => { for (const r of res) { const c = columns.find((x) => r.test(x) && ok(x)); if (c) return c; } return ""; };
  const numeric = (c: string) => sample.length > 0 && sample.every((r) => r[c] === "" || Number.isFinite(Number(String(r[c]).replace(/,/g, ""))));
  const ts = find(TS, (c) => sample.some((r) => Number.isFinite(parseDate(r[c], "dmy")) || Number.isFinite(parseDate(r[c], "auto")))) || find(TS) || columns[0] || "";
  return { ts, entity: find(ENT, (c) => c !== ts), value: find(VAL, (c) => c !== ts && numeric(c)) };
}

/** Manual column mapping for tables no parser recognised. Rows with an unusable date (or number) are counted as skipped, never guessed. */
export function parseCustom(f: FileEntry, m: Mapping): ParseResult {
  const { data } = Papa.parse<Record<string, string>>(f.text, { header: true, skipEmptyLines: true });
  const records: ParseResult["records"] = [];
  let skipped = 0;
  for (const row of data) {
    const ts = parseDate(row[m.ts], m.dateFormat ?? "auto");
    const value = m.value ? Number(String(row[m.value]).replace(/,/g, "")) : 1;
    if (!Number.isFinite(ts) || !Number.isFinite(value)) { skipped++; continue; }
    records.push({ platform: "custom", ts, kind: "row", entity: (m.entity && row[m.entity]?.trim()) || "All", value });
  }
  return { records, skipped, warnings: [], schema: "custom-table", missing: {}, files: [{ name: f.name, used: true, rows: records.length }] };
}
