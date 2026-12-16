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
export async function readZip(buf: ArrayBuffer, prefix = "", limits = LIMITS): Promise<FileEntry[]> {
  const wanted = await safeEntries(await JSZip.loadAsync(buf), READABLE, limits);
  const out: FileEntry[] = [];
  const budget = { left: limits.totalBytes };
  for (const e of wanted) out.push({ name: prefix + e.name, text: await inflateCapped(e, limits.entryBytes, budget) });
  return out;
}

/**
 * Inflates one entry as a stream and stops the moment the REAL output passes the per-entry cap or the shared total budget.
 * Declared sizes in a ZIP are attacker-controlled; `entry.async()` would inflate a forged "1 KB" entry to gigabytes before noticing.
 */
export function inflateCapped(entry: JSZip.JSZipObject, entryBytes: number, budget: { left: number }): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    let n = 0, dead = false;
    const stream = (entry as unknown as { internalStream(t: "uint8array"): { on(ev: string, f: (x: never) => void): unknown; pause(): unknown; resume(): unknown } }).internalStream("uint8array"); // present in JSZip 3 but missing from its typings
    const fail = (m: string) => { if (dead) return; dead = true; stream.pause(); chunks.length = 0; reject(new ImportError(m)); };
    stream.on("data", ((c: Uint8Array) => {
      if (dead) return;
      n += c.length; budget.left -= c.length;
      if (n > entryBytes) return fail(`"${entry.name}" expands to more than the ${entryBytes / 1048576} MB per-file limit and was rejected.`);
      if (budget.left < 0) return fail("This ZIP expands to more than the total size limit and was rejected.");
      chunks.push(c);
    }) as (x: never) => void);
    stream.on("error", ((e: Error) => fail(`"${entry.name}" couldn't be read: ${e.message}`)) as (x: never) => void);
    stream.on("end", () => {
      if (dead) return;
      const all = new Uint8Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
      resolve(new TextDecoder("utf-8").decode(all));
    });
    stream.resume();
  });
}

/** Applies the entry-count, name and size checks, and returns the non-directory entries whose names match `pick`. */
export async function safeEntries(zip: JSZip, pick: RegExp, limits = LIMITS) {
  const entries = Object.values(zip.files).filter((e) => !e.dir);
  if (entries.length > limits.entries) throw new ImportError(`This ZIP has ${entries.length} files; the limit is ${limits.entries}.`);
  let total = 0;
  const wanted = [];
  for (const e of entries) {
    // JSZip sanitises names on load; unsafeOriginalName keeps what the archive actually declared.
    const declared = (e as unknown as { unsafeOriginalName?: string }).unsafeOriginalName ?? e.name;
    if (!isSafeEntryName(declared)) throw new ImportError(`This ZIP contains an unsafe path ("${declared}") and was rejected.`);
    const size = (e as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    if (size > limits.entryBytes) throw new ImportError(`"${e.name}" is larger than the ${limits.entryBytes / 1048576} MB per-file limit.`);
    total += size;
    if (total > limits.totalBytes) throw new ImportError("This ZIP expands to more than the total size limit and was rejected.");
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
