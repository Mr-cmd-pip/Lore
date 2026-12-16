"use client";
import { clear, del, set } from "idb-keyval";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { extent } from "./format";
import { db, loadSource as loadFrom, read } from "./records";
import type { Mode } from "./cloud/config";
import type { RecapConfig } from "./recap";
import type { Aggregates, Dataset, ImportLog, PlatformId, Rec, UnitSpec } from "./types";

const write = (k: string, v: unknown) => (db ? set(k, v, db) : Promise.resolve());

interface Ctx {
  ready: boolean;
  datasets: Dataset[];
  logs: ImportLog[];
  recaps: RecapConfig[];
  recordsFor(platform: PlatformId): Promise<Rec[]>;
  loadSource(key: string): Promise<{ records: Rec[]; label: string; unit: UnitSpec; aggregates?: Aggregates }>;
  addImport(i: { platform: PlatformId; label: string; unit: UnitSpec; files: string[]; fresh: Rec[]; duplicates: number; skipped: number; source: Dataset["source"]; schema?: string; aggregates?: Aggregates }): Promise<void>;
  removeDataset(id: string): Promise<void>;
  saveRecap(c: RecapConfig): Promise<void>;
  removeRecap(id: string): Promise<void>;
  wipe(): Promise<void>;
  /** Days to keep imported datasets; 0 = keep until deleted. */
  mode: Mode;
  setMode(m: Mode): Promise<void>;
  retentionDays: number;
  setRetentionDays(n: number): Promise<void>;
}
const C = createContext<Ctx | null>(null);
export const useStore = () => {
  const c = useContext(C);
  if (!c) throw new Error("StoreProvider missing");
  return c;
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [logs, setLogs] = useState<ImportLog[]>([]);
  const [recaps, setRecaps] = useState<RecapConfig[]>([]);
  const [retentionDays, setRetention] = useState(0);
  const [mode, setModeState] = useState<Mode>("guest");

  useEffect(() => {
    Promise.all([read<Dataset[]>("datasets", []), read<ImportLog[]>("logs", []), read<RecapConfig[]>("recaps", []), read<number>("retentionDays", 0), read<Mode>("mode", "guest")]).then(async ([d, l, r, days, m]) => {
      let keep = d;
      if (days > 0) { // retention: expired datasets are deleted for real, records included
        const cutoff = Date.now() - days * 864e5;
        const expired = d.filter((x) => x.importedAt < cutoff);
        if (expired.length) {
          await Promise.all(expired.map((x) => (db ? del(`rec:${x.id}`, db) : undefined)));
          keep = d.filter((x) => x.importedAt >= cutoff);
          await write("datasets", keep);
        }
      }
      setDatasets(keep); setLogs(l); setRecaps(r); setRetention(days); setModeState(m); setReady(true);
    });
  }, []);

  const setMode = useCallback(async (m: Mode) => { setModeState(m); await write("mode", m); }, []);
  const setRetentionDays = useCallback(async (n: number) => { await write("retentionDays", n); setRetention(n); }, []);

  const recordsFor = useCallback(async (platform: PlatformId) => {
    const lists = await Promise.all(datasets.filter((d) => d.platform === platform).map((d) => read<Rec[]>(`rec:${d.id}`, [])));
    return lists.flat();
  }, [datasets]);

  const loadSource: Ctx["loadSource"] = useCallback((key) => loadFrom(datasets, key), [datasets]);

  const addImport: Ctx["addImport"] = useCallback(async (i) => {
    const at = Date.now();
    const log: ImportLog = { at, platform: i.platform, files: i.files, added: i.fresh.length, duplicates: i.duplicates, skipped: i.skipped };
    const nextLogs = [log, ...logs].slice(0, 100);
    let nextDs = datasets;
    if (i.fresh.length) {
      const ts = i.fresh.map((r) => r.ts);
      const ds: Dataset = { id: crypto.randomUUID(), platform: i.platform, label: i.label, unit: i.unit, importedAt: at, files: i.files, count: i.fresh.length, firstTs: extent(ts)[0], lastTs: extent(ts)[1], source: i.source, schema: i.schema, aggregates: i.aggregates };
      await write(`rec:${ds.id}`, i.fresh);
      nextDs = [ds, ...datasets];
      await write("datasets", nextDs);
    }
    await write("logs", nextLogs);
    setDatasets(nextDs); setLogs(nextLogs);
  }, [datasets, logs]);

  const removeDataset: Ctx["removeDataset"] = useCallback(async (id) => {
    if (db) await del(`rec:${id}`, db);
    const next = datasets.filter((d) => d.id !== id);
    await write("datasets", next);
    setDatasets(next);
  }, [datasets]);

  const saveRecap: Ctx["saveRecap"] = useCallback(async (c) => {
    const next = [c, ...recaps.filter((r) => r.id !== c.id)];
    await write("recaps", next);
    setRecaps(next);
  }, [recaps]);

  const removeRecap: Ctx["removeRecap"] = useCallback(async (id) => {
    const next = recaps.filter((r) => r.id !== id);
    await write("recaps", next);
    setRecaps(next);
  }, [recaps]);

  const wipe = useCallback(async () => {
    if (db) await clear(db);
    setDatasets([]); setLogs([]); setRecaps([]); setRetention(0); setModeState("guest");
  }, []);

  const value = useMemo(() => ({ ready, datasets, logs, recaps, recordsFor, loadSource, addImport, removeDataset, saveRecap, removeRecap, wipe, retentionDays, setRetentionDays, mode, setMode }), [ready, datasets, logs, recaps, recordsFor, loadSource, addImport, removeDataset, saveRecap, removeRecap, wipe, retentionDays, setRetentionDays, mode, setMode]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
