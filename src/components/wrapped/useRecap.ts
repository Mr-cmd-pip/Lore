"use client";
import { useEffect, useState } from "react";
import type { RecapConfig, SourceData } from "@/lib/recap";
import { useStore } from "@/lib/store";
import { sourcesInWorker } from "@/lib/work";

/** Builds recap sources (load + analytics) off the main thread. Only period/sources/tz/data changes trigger recomputation. */
export function useRecap(cfg: RecapConfig | undefined) {
  const { datasets, ready } = useStore();
  const [sources, setSources] = useState<SourceData[] | null>(null);
  const key = cfg ? JSON.stringify([cfg.sources, cfg.period, cfg.tz]) : "";
  useEffect(() => {
    if (!cfg || !ready) return;
    let dead = false;
    sourcesInWorker(cfg, datasets).then((r) => { if (!dead) setSources(r); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, datasets]);
  return sources;
}
