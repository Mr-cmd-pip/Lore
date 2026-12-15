/// <reference lib="webworker" />
import { runJob, type JobInput } from "./importJob";
import { loadSource } from "./records";
import { buildSource, type RecapConfig } from "./recap";
import type { Dataset } from "./types";

type Msg =
  | { id: number; op: "import"; input: JobInput }
  | { id: number; op: "sources"; cfg: RecapConfig; datasets: Dataset[] };

self.onmessage = async (e: MessageEvent<Msg>) => {
  const m = e.data;
  try {
    if (m.op === "import") {
      const out = await runJob(m.input, (done, total) => self.postMessage({ id: m.id, progress: [done, total] }));
      self.postMessage({ id: m.id, out });
    } else {
      const out = await Promise.all(m.cfg.sources.map(async (k) => {
        const { records, label, unit, aggregates } = await loadSource(m.datasets, k);
        return buildSource(k, records, m.cfg, { label, unit, aggregates });
      }));
      self.postMessage({ id: m.id, out });
    }
  } catch (err) {
    self.postMessage({ id: m.id, error: err instanceof Error ? err.message : "worker failed" });
  }
};
