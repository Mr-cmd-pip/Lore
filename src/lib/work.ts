import { runJob, type JobInput, type JobOutput } from "./importJob";
import { loadSource } from "./records";
import { buildSource, type RecapConfig, type SourceData } from "./recap";
import type { Dataset } from "./types";

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; onProgress?: (d: number, t: number) => void };
let worker: Worker | null | undefined;
let seq = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = typeof Worker === "undefined" ? null : new Worker(new URL("./lore.worker.ts", import.meta.url), { type: "module" });
    worker?.addEventListener("message", (e: MessageEvent) => {
      const { id, out, error, progress } = e.data;
      const p = pending.get(id);
      if (!p) return;
      if (progress) return p.onProgress?.(progress[0], progress[1]);
      pending.delete(id);
      if (error) p.reject(new Error(error)); else p.resolve(out);
    });
    worker?.addEventListener("error", () => { worker = null; pending.forEach((p) => p.reject(new Error("worker crashed"))); pending.clear(); });
  } catch { worker = null; }
  return worker;
}

function call<T>(msg: Record<string, unknown>, onProgress?: Pending["onProgress"]): Promise<T> | null {
  const w = getWorker();
  if (!w) return null;
  const id = ++seq;
  return new Promise<T>((resolve, reject) => { pending.set(id, { resolve: resolve as Pending["resolve"], reject, onProgress }); w.postMessage({ id, ...msg }); });
}

export const CANCELLED = "Import cancelled.";

/** Stops running imports: the worker is terminated (and recreated on demand) and waiting callers get CANCELLED. */
export function cancelImports() {
  worker?.terminate();
  worker = undefined;
  pending.forEach((p) => p.reject(new Error(CANCELLED)));
  pending.clear();
}

export async function importInWorker(input: JobInput, onProgress?: (d: number, t: number) => void): Promise<JobOutput> {
  try { const r = call<JobOutput>({ op: "import", input }, onProgress); if (r) return await r; } catch (e) { if (e instanceof Error && e.message === CANCELLED) throw e; /* otherwise fall through to main thread */ }
  return runJob(input, onProgress);
}

export async function sourcesInWorker(cfg: RecapConfig, datasets: Dataset[]): Promise<SourceData[]> {
  try { const r = call<SourceData[]>({ op: "sources", cfg, datasets }); if (r) return await r; } catch { /* fall through */ }
  return Promise.all(cfg.sources.map(async (k) => {
    const { records, label, unit, aggregates } = await loadSource(datasets, k);
    return buildSource(k, records, cfg, { label, unit, aggregates });
  }));
}
