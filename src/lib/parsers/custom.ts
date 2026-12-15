import Papa from "papaparse";
import type { FileEntry, ParseResult } from "../types";
import { parseTs } from "./util";

export interface Mapping { ts: string; entity?: string; value?: string; noun: string }

export function csvColumns(f: FileEntry): { columns: string[]; sample: Record<string, string>[] } {
  const r = Papa.parse<Record<string, string>>(f.text, { header: true, skipEmptyLines: true, preview: 5 });
  return { columns: r.meta.fields ?? [], sample: r.data };
}

/** Manual column mapping for CSVs no parser recognised. Rows with an unusable date (or number) are counted as skipped, never guessed. */
export function parseCustom(f: FileEntry, m: Mapping): ParseResult {
  const { data } = Papa.parse<Record<string, string>>(f.text, { header: true, skipEmptyLines: true });
  const records: ParseResult["records"] = [];
  let skipped = 0;
  for (const row of data) {
    const ts = parseTs(row[m.ts]);
    const value = m.value ? Number(String(row[m.value]).replace(/,/g, "")) : 1;
    if (!Number.isFinite(ts) || !Number.isFinite(value)) { skipped++; continue; }
    records.push({ platform: "custom", ts, kind: "row", entity: (m.entity && row[m.entity]?.trim()) || "All", value });
  }
  return { records, skipped, warnings: [], schema: "custom-csv", missing: {}, files: [{ name: f.name, used: true, rows: records.length }] };
}
