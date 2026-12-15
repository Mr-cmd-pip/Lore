"use client";
import { useEffect, useState } from "react";
import { buildSource, type RecapConfig, type SourceData } from "@/lib/recap";
import { useStore } from "@/lib/store";

/** Loads records for each source and runs the analytics engine. Only period/sources/tz trigger recomputation. */
export function useRecap(cfg: RecapConfig | undefined) {
  const { loadSource, ready } = useStore();
  const [sources, setSources] = useState<SourceData[] | null>(null);
  const key = cfg ? JSON.stringify([cfg.sources, cfg.period, cfg.tz]) : "";
  useEffect(() => {
    if (!cfg || !ready) return;
    let dead = false;
    Promise.all(cfg.sources.map(async (k) => {
      const { records, label, unit } = await loadSource(k);
      return buildSource(k, records, cfg, { label, unit });
    })).then((r) => { if (!dead) setSources(r); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, loadSource]);
  return sources;
}
