import type { Stats } from "../analytics";
import { buildSlides, type RecapConfig, type SourceData } from "../recap";
import { mayUpload, type Mode } from "./config";

/** What leaves the device for a synced recap: its settings and derived statistics. Never raw records. */
export interface RecapSnapshot {
  id: string;
  name: string;
  config: Omit<RecapConfig, "snapshot">;
  sources: SourceData[];
}

export interface CloudRecapRow { id: string; name: string; config: RecapConfig; stats: { sources: SourceData[] }; updated_at: string }

export interface CloudClient {
  upsertRecap(userId: string, snap: RecapSnapshot): Promise<void>;
  listRecaps(): Promise<CloudRecapRow[]>;
  listConnections(): Promise<{ provider: string; display_name: string | null; status: string; last_synced_at: string | null }[]>;
  deleteMyCloudData(): Promise<void>;
  setSyncMode(userId: string, mode: "private" | "account"): Promise<void>;
}

export function snapshotOf(cfg: RecapConfig, sources: SourceData[]): RecapSnapshot {
  const { snapshot: _drop, ...config } = cfg;
  void _drop;
  return { id: cfg.id, name: cfg.name, config, sources };
}

/** Human-readable list of exactly what a snapshot contains, for the consent screen. */
export function describeSnapshot(snap: RecapSnapshot): string[] {
  const items = ["Recap name, period, look and slide order"];
  for (const s of snap.sources) {
    const st: Stats = s.stats;
    if (st.empty) continue;
    const top = st.topEntities.slice(0, 5).map((e) => e.name);
    items.push(`${s.label}: total, peaks, streak, archetype, monthly series, hour/weekday distribution${top.length ? `, and the names of your top ${top.length} (${top.join(", ")})` : ""}`);
    if (st.extras.words.length || st.extras.emojis.length) items.push(`${s.label}: your most-used words and emoji`);
  }
  items.push("Not included: raw records, timestamps of individual events, message text");
  return items;
}

export function syncableSources(cfg: RecapConfig) {
  return !cfg.sources.some((s) => s.startsWith("demo:"));
}

export async function pushRecaps(client: CloudClient, userId: string, mode: Mode, signedIn: boolean, snaps: RecapSnapshot[], configured = true) {
  if (!mayUpload(mode, signedIn, configured)) throw new Error("Cloud sync is off. Switch to Account mode and sign in first.");
  let pushed = 0;
  for (const s of snaps) {
    if (s.sources.some((x) => x.demo)) continue; // demo recaps never leave the device
    await client.upsertRecap(userId, s);
    pushed++;
  }
  return { pushed };
}

/** Slide structure rows mirror what the viewer will build, so other clients can render without recomputing. */
export function slideRows(snap: RecapSnapshot) {
  return buildSlides(snap.config as RecapConfig, snap.sources).map((s, position) => ({ position, kind: s.kind, source: s.source ?? null, hidden: false }));
}
