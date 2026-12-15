import JSZip from "jszip";
import { convertFile } from "./tables";
import type { FileEntry, Rec } from "./types";

export const LIMITS = {
  fileBytes: 300 * 1024 * 1024, // one dropped file
  entries: 20_000, // files inside one ZIP
  entryBytes: 150 * 1024 * 1024, // one uncompressed entry
  totalBytes: 600 * 1024 * 1024, // all uncompressed entries
};
const ALLOWED = /\.(json|csv|zip|xlsx|html?|txt|tsv)$/i;
const READABLE = /\.(json|csv)$/i;

/** Reject absolute paths, drive letters, backslashes and `..` segments (zip-slip). */
export function isSafeEntryName(name: string): boolean {
  if (!name || name.startsWith("/") || name.includes("\\") || /^[a-z]:/i.test(name) || name.includes("\0")) return false;
  return !name.split("/").includes("..");
}

export class ImportError extends Error {}

/** Extracts only .json/.csv entries after checking counts, names and declared sizes. Declared sizes are re-checked by JSZip while inflating. */
export async function readZip(buf: ArrayBuffer, prefix = ""): Promise<FileEntry[]> {
  const wanted = await safeEntries(await JSZip.loadAsync(buf), READABLE);
  const out: FileEntry[] = [];
  for (const e of wanted) out.push({ name: prefix + e.name, text: await e.async("string") });
  return out;
}

/** Applies the entry-count, name and size checks, and returns the non-directory entries whose names match `pick`. */
export async function safeEntries(zip: JSZip, pick: RegExp) {
  const entries = Object.values(zip.files).filter((e) => !e.dir);
  if (entries.length > LIMITS.entries) throw new ImportError(`This ZIP has ${entries.length} files; the limit is ${LIMITS.entries}.`);
  let total = 0;
  const wanted = [];
  for (const e of entries) {
    // JSZip sanitises names on load; unsafeOriginalName keeps what the archive actually declared.
    const declared = (e as unknown as { unsafeOriginalName?: string }).unsafeOriginalName ?? e.name;
    if (!isSafeEntryName(declared)) throw new ImportError(`This ZIP contains an unsafe path ("${declared}") and was rejected.`);
    const size = (e as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    if (size > LIMITS.entryBytes) throw new ImportError(`"${e.name}" is larger than the ${LIMITS.entryBytes / 1048576} MB per-file limit.`);
    total += size;
    if (total > LIMITS.totalBytes) throw new ImportError("This ZIP expands to more than the 600 MB limit and was rejected.");
    if (pick.test(e.name)) wanted.push(e);
  }
  return wanted;
}

export async function readFiles(files: File[], onProgress?: (done: number, total: number) => void): Promise<FileEntry[]> {
  const out: FileEntry[] = [];
  let i = 0;
  for (const f of files) {
    if (!ALLOWED.test(f.name)) throw new ImportError(`"${f.name}" isn't supported. Upload .json, .csv or .zip files (.xlsx, .html, .txt and .tsv are read as tables only; macros, formulas and scripts are never run). Legacy .xls files must be re-saved as .xlsx or .csv.`);
    if (f.size > LIMITS.fileBytes) throw new ImportError(`"${f.name}" is ${(f.size / 1048576).toFixed(0)} MB; the limit is ${LIMITS.fileBytes / 1048576} MB.`);
    if (/\.zip$/i.test(f.name)) out.push(...(await readZip(await f.arrayBuffer())));
    else out.push(...(await convertFile(f.name, { text: () => f.text(), buffer: () => f.arrayBuffer() })));
    onProgress?.(++i, files.length);
  }
  return out;
}

export const recKey = (r: Rec) => `${r.platform}|${r.ts}|${r.kind}|${r.entity}|${r.item ?? ""}|${r.value}`;

/** Splits incoming records into new ones and ones already present (also de-duplicates within the incoming batch). */
export function dedupe(incoming: Rec[], existing: Rec[]): { fresh: Rec[]; duplicates: number } {
  const seen = new Set(existing.map(recKey));
  const fresh: Rec[] = [];
  for (const r of incoming) {
    const k = recKey(r);
    if (!seen.has(k)) { seen.add(k); fresh.push(r); }
  }
  return { fresh, duplicates: incoming.length - fresh.length };
}
