"use client";
import { clear, createStore, del, get, set } from "idb-keyval";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { demoRecords } from "./demo";
import { PLATFORMS } from "./platforms";
import type { RecapConfig } from "./recap";
import type { Dataset, ImportLog, PlatformId, Rec, UnitSpec } from "./types";

// DB name predates the Lore rename; changing it would orphan existing users' local data.
const db = typeof indexedDB === "undefined" ? undefined : createStore("rewind", "kv");
const read = <T,>(k: string, d: T) => (db ? get<T>(k, db).then((v) => v ?? d) : Promise.resolve(d));
const write = (k: string, v: unknown) => (db ? set(k, v, db) : Promise.resolve());

interface Ctx {
  ready: boolean;
  datasets: Dataset[];
  logs: ImportLog[];
  recaps: RecapConfig[];
  recordsFor(platform: PlatformId): Promise<Rec[]>;
  loadSource(key: string): Promise<{ records: Rec[]; label: string; unit: UnitSpec }>;
  addImport(i: { platform: PlatformId; label: string; unit: UnitSpec; files: string[]; fresh: Rec[]; duplicates: number; skipped: number; source: Dataset["source"] }): Promise<void>;
  removeDataset(id: string): Promise<void>;
  saveRecap(c: RecapConfig): Promise<void>;
  removeRecap(id: string): Promise<void>;
  wipe(): Promise<void>;
  /** Days to keep imported datasets; 0 = keep until deleted. */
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

  useEffect(() => {
    Promise.all([read<Dataset[]>("datasets", []), read<ImportLog[]>("logs", []), read<RecapConfig[]>("recaps", []), read<number>("retentionDays", 0)]).then(async ([d, l, r, days]) => {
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
      setDatasets(keep); setLogs(l); setRecaps(r); setRetention(days); setReady(true);
    });
  }, []);

  const setRetentionDays = useCallback(async (n: number) => { await write("retentionDays", n); setRetention(n); }, []);

  const recordsFor = useCallback(async (platform: PlatformId) => {
    const lists = await Promise.all(datasets.filter((d) => d.platform === platform).map((d) => read<Rec[]>(`rec:${d.id}`, [])));
    return lists.flat();
  }, [datasets]);

  const loadSource: Ctx["loadSource"] = useCallback(async (key) => {
    if (key.startsWith("demo:")) {
      const p = key.slice(5) as Exclude<PlatformId, "custom">;
      return { records: demoRecords(p), label: `${PLATFORMS[p].label} (demo data)`, unit: PLATFORMS[p].unit };
    }
    if (key.startsWith("custom:")) {
      const d = datasets.find((x) => x.id === key.slice(7));
      return { records: d ? await read<Rec[]>(`rec:${d.id}`, []) : [], label: d?.label ?? "Custom data", unit: d?.unit ?? PLATFORMS.custom.unit };
    }
    return { records: await recordsFor(key as PlatformId), label: PLATFORMS[key as PlatformId].label, unit: PLATFORMS[key as PlatformId].unit };
  }, [datasets, recordsFor]);

  const addImport: Ctx["addImport"] = useCallback(async (i) => {
    const at = Date.now();
    const log: ImportLog = { at, platform: i.platform, files: i.files, added: i.fresh.length, duplicates: i.duplicates, skipped: i.skipped };
    const nextLogs = [log, ...logs].slice(0, 100);
    let nextDs = datasets;
    if (i.fresh.length) {
      const ts = i.fresh.map((r) => r.ts);
      const ds: Dataset = { id: crypto.randomUUID(), platform: i.platform, label: i.label, unit: i.unit, importedAt: at, files: i.files, count: i.fresh.length, firstTs: Math.min(...ts), lastTs: Math.max(...ts), source: i.source };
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
    setDatasets([]); setLogs([]); setRecaps([]); setRetention(0);
  }, []);

  const value = useMemo(() => ({ ready, datasets, logs, recaps, recordsFor, loadSource, addImport, removeDataset, saveRecap, removeRecap, wipe, retentionDays, setRetentionDays }), [ready, datasets, logs, recaps, recordsFor, loadSource, addImport, removeDataset, saveRecap, removeRecap, wipe, retentionDays, setRetentionDays]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
