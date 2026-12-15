import JSZip from "jszip";
import Papa from "papaparse";
import { ImportError, LIMITS, safeEntries } from "./files";
import type { FileEntry } from "./types";

/**
 * Everything here is *data extraction only*. Spreadsheets are read as cached cell values (formulas, macros and
 * external links are never evaluated), HTML is reduced to table text by a tokenizer (no DOM, no scripts, no network),
 * and the result is always plain CSV text that the normal pipeline treats as untrusted input.
 */
const MAX_ROWS = 1_000_000;
const MAX_SHEETS = 20;

const decodeXml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff))).replace(/&amp;/g, "&");

const toCsv = (rows: string[][]) => Papa.unparse(rows);
const col = (ref: string) => [...ref.replace(/\d+/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

// ───────── XLSX ─────────
const BUILTIN_DATE_FMT = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

function dateStyles(styles: string): Set<number> {
  const custom = new Set<number>();
  for (const m of styles.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) {
    const code = decodeXml(m[2]).replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
    if (/[ymdhs]/i.test(code) && !/^0|#/.test(code)) custom.add(+m[1]);
  }
  const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? "";
  const out = new Set<number>();
  [...xfs.matchAll(/<xf\b[^>]*numFmtId="(\d+)"/g)].forEach((m, i) => { if (BUILTIN_DATE_FMT.has(+m[1]) || custom.has(+m[1])) out.add(i); });
  return out;
}

function serialToIso(v: number, epoch1904: boolean): string {
  const ms = Math.round((v - (epoch1904 ? 24107 : 25569)) * 86400000);
  return Number.isFinite(ms) ? new Date(ms).toISOString().replace(".000Z", "Z") : "";
}

export async function xlsxToCsvs(buf: ArrayBuffer, base: string): Promise<FileEntry[]> {
  let zip: JSZip;
  try { zip = await JSZip.loadAsync(buf); } catch { throw new ImportError(`"${base}" isn't a valid .xlsx file.`); }
  const files = await safeEntries(zip, /^xl\/(workbook\.xml|styles\.xml|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/);
  const text = async (name: string) => {
    const e = files.find((f) => f.name === name);
    if (!e) return "";
    const s = await e.async("string");
    if (s.length > LIMITS.entryBytes) throw new ImportError("A spreadsheet part is too large.");
    return s;
  };
  const workbook = await text("xl/workbook.xml");
  const epoch1904 = /<workbookPr\b[^>]*date1904="(1|true)"/.test(workbook);
  const shared = [...(await text("xl/sharedStrings.xml")).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)]
    .map((m) => decodeXml([...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")));
  const dates = dateStyles(await text("xl/styles.xml"));
  const sheetNames = [...workbook.matchAll(/<sheet\b[^>]*name="([^"]*)"/g)].map((m) => decodeXml(m[1]));
  const sheets = files.filter((f) => f.name.startsWith("xl/worksheets/")).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).slice(0, MAX_SHEETS);

  const out: FileEntry[] = [];
  for (const [i, sh] of sheets.entries()) {
    const xml = await text(sh.name);
    const rows: string[][] = [];
    for (const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      if (rows.length >= MAX_ROWS) throw new ImportError(`This spreadsheet has more than ${MAX_ROWS.toLocaleString()} rows.`);
      const cells: string[] = [];
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = c[1], inner = c[2] ?? "";
        const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
        const t = /\bt="(\w+)"/.exec(attrs)?.[1];
        const s = +(/\bs="(\d+)"/.exec(attrs)?.[1] ?? -1);
        const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1]; // cached value; <f> formulas are deliberately ignored
        let val = "";
        if (t === "inlineStr") val = decodeXml([...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(""));
        else if (v !== undefined) {
          if (t === "s") val = shared[+v] ?? "";
          else if (t === "str" || t === "e") val = decodeXml(v);
          else if (t === "b") val = v === "1" ? "TRUE" : "FALSE";
          else val = dates.has(s) && Number.isFinite(+v) ? serialToIso(+v, epoch1904) : v;
        }
        if (ref) cells[col(ref)] = val; else cells.push(val);
      }
      rows.push(Array.from(cells, (x) => x ?? ""));
    }
    const width = Math.max(0, ...rows.map((r) => r.length));
    const body = rows.filter((r) => r.some((x) => x !== "")).map((r) => Array.from({ length: width }, (_, j) => r[j] ?? ""));
    if (body.length >= 2) out.push({ name: `${base}#${sheetNames[i] ?? `Sheet${i + 1}`}.csv`, text: toCsv(body) });
  }
  if (!out.length) throw new ImportError(`"${base}" has no sheet with a header row and data.`);
  return out;
}

// ───────── HTML ─────────
export function htmlTablesToCsvs(html: string, base: string): FileEntry[] {
  const clean = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, "");
  const out: FileEntry[] = [];
  for (const t of clean.matchAll(/<table\b[\s\S]*?<\/table\s*>/gi)) {
    const rows: string[][] = [];
    for (const r of t[0].matchAll(/<tr\b[\s\S]*?<\/tr\s*>/gi)) {
      if (rows.length >= MAX_ROWS) break;
      const cells = [...r[0].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]\s*>/gi)].map((c) => decodeXml(c[1].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim());
      if (cells.length) rows.push(cells);
    }
    const width = Math.max(0, ...rows.map((r) => r.length));
    if (rows.length >= 2) out.push({ name: `${base}#table${out.length + 1}.csv`, text: toCsv(rows.map((r) => Array.from({ length: width }, (_, j) => r[j] ?? ""))) });
  }
  if (!out.length) throw new ImportError(`No data tables were found in "${base}". Lore reads <table> data only; scripts and styles are ignored.`);
  return out;
}

// ───────── TXT / TSV ─────────
export function txtToCsv(text: string, base: string): FileEntry {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 200);
  for (const d of ["\t", ";", "|", ","]) {
    const counts = lines.slice(0, 20).map((l) => l.split(d).length);
    if (counts.length >= 2 && counts[0] > 1 && counts.every((c) => c === counts[0])) {
      const parsed = Papa.parse<string[]>(text, { delimiter: d, skipEmptyLines: true });
      return { name: `${base}.csv`, text: toCsv(parsed.data) };
    }
  }
  // "2024-01-31 12:00 some text" lines
  const m = lines.slice(0, 20).map((l) => /^(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?(?:Z|[+-]\d\d:?\d\d)?)\s*[-–|:,]?\s*(.*)$/.exec(l.trim()));
  if (m.length >= 2 && m.every(Boolean)) {
    const rows = text.split(/\r?\n/).map((l) => /^(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?(?:Z|[+-]\d\d:?\d\d)?)\s*[-–|:,]?\s*(.*)$/.exec(l.trim())).filter((x): x is RegExpExecArray => !!x).map((x) => [x[1], x[2]]);
    return { name: `${base}.csv`, text: toCsv([["date", "text"], ...rows]) };
  }
  throw new ImportError(`"${base}" isn't a delimited table or a log of dated lines, so it can't be mapped.`);
}

// ───────── nested JSON ─────────
type J = unknown;
const isRec = (v: J): v is Record<string, J> => !!v && typeof v === "object" && !Array.isArray(v);

function flatten(o: J, prefix: string, out: Record<string, string>, depth = 0) {
  if (isRec(o) && depth < 4) { for (const [k, v] of Object.entries(o)) flatten(v, prefix ? `${prefix}.${k}` : k, out, depth + 1); return; }
  if (Array.isArray(o)) { out[prefix] = o.every((x) => x === null || typeof x !== "object") ? o.join(", ") : `[${o.length} items]`; return; }
  out[prefix] = o === null || o === undefined ? "" : typeof o === "object" ? "[object]" : String(o);
}

/** Finds the main array of objects (root array, or the largest one up to 3 levels down) and flattens it to one row per element. */
export function jsonToCsv(text: string, base: string): FileEntry | null {
  let root: J;
  try { root = JSON.parse(text); } catch { return null; }
  let best: Record<string, J>[] = [];
  const walk = (v: J, depth: number) => {
    if (Array.isArray(v)) { const objs = v.filter(isRec); if (objs.length >= 2 && objs.length >= v.length / 2 && objs.length > best.length) best = objs; if (depth < 3) v.slice(0, 5).forEach((x) => walk(x, depth + 1)); }
    else if (isRec(v) && depth < 3) Object.values(v).forEach((x) => walk(x, depth + 1));
  };
  walk(root, 0);
  if (!best.length) return null;
  const rows = best.slice(0, MAX_ROWS).map((r) => { const o: Record<string, string> = {}; flatten(r, "", o); return o; });
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return { name: `${base}.csv`, text: Papa.unparse({ fields: cols, data: rows.map((r) => cols.map((c) => r[c] ?? "")) }) };
}

// ───────── multi-CSV ─────────
const headerOf = (t: string) => Papa.parse<string[]>(t, { preview: 1 }).data[0]?.map((h) => h.trim().toLowerCase()).join("\u0001") ?? "";

/** Joins CSVs with identical headers (e.g. one export per year) into one table; different layouts stay separate. */
export function mergeCsvs(files: FileEntry[]): FileEntry[] {
  const groups = new Map<string, FileEntry[]>();
  for (const f of files) { const h = headerOf(f.text); groups.set(h, [...(groups.get(h) ?? []), f]); }
  return [...groups.values()].map((g) => {
    if (g.length === 1) return g[0];
    const [first, ...rest] = g;
    const body = rest.map((f) => f.text.replace(/^[^\n]*\n?/, "").replace(/^﻿/, "")).filter(Boolean);
    return { name: `${g.length} files (${first.name}, …)`, text: [first.text.trimEnd(), ...body.map((b) => b.trimEnd())].join("\n") };
  });
}

/** Turns one dropped non-ZIP file into entries the pipeline understands. */
export async function convertFile(name: string, read: { text(): Promise<string>; buffer(): Promise<ArrayBuffer> }): Promise<FileEntry[]> {
  if (/\.xlsx$/i.test(name)) return xlsxToCsvs(await read.buffer(), name);
  if (/\.html?$/i.test(name)) return htmlTablesToCsvs(await read.text(), name);
  if (/\.(txt|tsv)$/i.test(name)) return [txtToCsv(await read.text(), name)];
  return [{ name, text: await read.text() }];
}
