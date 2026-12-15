import { get, set } from "idb-keyval";
import { db } from "./records";
import type { Mapping } from "./parsers/custom";

const KEY = "mapperPresets";
/** Same set of column names (any order, any case) ⇒ same preset. */
export const signature = (columns: string[]) => columns.map((c) => c.trim().toLowerCase()).sort().join("|");

export async function loadPreset(columns: string[]): Promise<Mapping | undefined> {
  if (!db) return undefined;
  return ((await get<Record<string, Mapping>>(KEY, db)) ?? {})[signature(columns)];
}
export async function savePreset(columns: string[], m: Mapping) {
  if (!db) return;
  await set(KEY, { ...((await get<Record<string, Mapping>>(KEY, db)) ?? {}), [signature(columns)]: m }, db);
}
