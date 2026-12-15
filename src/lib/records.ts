import { createStore, get } from "idb-keyval";
import { demoRecords } from "./demo";
import { PLATFORMS } from "./platforms";
import type { Aggregates, Dataset, PlatformId, Rec, UnitSpec } from "./types";

// DB name predates the Lore rename; changing it would orphan existing users' local data.
export const db = typeof indexedDB === "undefined" ? undefined : createStore("rewind", "kv");
export const read = <T,>(k: string, d: T) => (db ? get<T>(k, db).then((v) => v ?? d) : Promise.resolve(d));

export function mergeAgg(list: (Aggregates | undefined)[]): Aggregates | undefined {
  const live = list.filter((x): x is Aggregates => !!x);
  if (!live.length) return undefined;
  const sum = (pick: (a: Aggregates) => [string, number][]) => {
    const m = new Map<string, number>();
    for (const a of live) for (const [k, n] of pick(a)) m.set(k, (m.get(k) ?? 0) + n);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 100);
  };
  return { words: sum((a) => a.words), emojis: sum((a) => a.emojis), github: live.find((a) => a.github)?.github };
}

export interface Loaded { records: Rec[]; label: string; unit: UnitSpec; aggregates?: Aggregates }

/** Load a recap source ("spotify", "custom:<id>", "demo:<platform>") from IndexedDB or the demo generator. Runs on the main thread or in the worker. */
export async function loadSource(datasets: Dataset[], key: string): Promise<Loaded> {
  if (key.startsWith("demo:")) {
    const p = key.slice(5) as Exclude<PlatformId, "custom">;
    return { records: demoRecords(p), label: `${PLATFORMS[p].label} (demo data)`, unit: PLATFORMS[p].unit };
  }
  if (key.startsWith("custom:")) {
    const d = datasets.find((x) => x.id === key.slice(7));
    return { records: d ? await read<Rec[]>(`rec:${d.id}`, []) : [], label: d?.label ?? "Custom data", unit: d?.unit ?? PLATFORMS.custom.unit };
  }
  const mine = datasets.filter((d) => d.platform === key);
  const records = (await Promise.all(mine.map((d) => read<Rec[]>(`rec:${d.id}`, [])))).flat();
  return { records, label: PLATFORMS[key as PlatformId].label, unit: PLATFORMS[key as PlatformId].unit, aggregates: mergeAgg(mine.map((d) => d.aggregates)) };
}
