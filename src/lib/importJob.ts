import { fingerprint, type Quality } from "./diagnostics";
import { ImportError, readFiles } from "./files";
import { parseFiles } from "./parsers";
import { jsonToCsv, mergeCsvs } from "./tables";
import type { FileEntry, ParseOpts, ParseResult, PlatformId } from "./types";

export interface JobInput { files?: File[]; entries?: FileEntry[]; opts?: ParseOpts }
export type JobOutput =
  | { kind: "parsed"; platform: PlatformId; result: ParseResult; quality: Quality; names: string[] }
  /** `tables` are mappable CSV-form tables (from CSV, spreadsheets, HTML tables, TXT or nested JSON); same-header files are already merged. */
  | { kind: "unrecognised"; tables: FileEntry[]; fingerprint: string; names: string[] }
  | { kind: "error"; message: string };

/** Pure import pipeline: read → detect → parse → validate. Runs in the worker, or inline where workers don't exist. */
export async function runJob(i: JobInput, onProgress?: (done: number, total: number) => void): Promise<JobOutput> {
  try {
    const entries = i.entries ?? (await readFiles(i.files ?? [], onProgress));
    const names = entries.map((e) => e.name);
    const parsed = parseFiles(entries, i.opts);
    if (parsed) return { kind: "parsed", platform: parsed.platform, result: parsed.result, quality: parsed.quality, names };
    let tables = entries.filter((e) => /\.csv$/i.test(e.name));
    if (!tables.length) tables = entries.flatMap((e) => (/\.json$/i.test(e.name) ? [jsonToCsv(e.text, e.name)] : [])).filter((x): x is FileEntry => !!x);
    return { kind: "unrecognised", tables: mergeCsvs(tables), fingerprint: fingerprint(entries), names };
  } catch (e) {
    return { kind: "error", message: e instanceof ImportError ? e.message : "Something went wrong reading that file." };
  }
}
