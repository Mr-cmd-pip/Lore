"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { Viewer } from "@/components/wrapped/Viewer";
import { useRecap } from "@/components/wrapped/useRecap";
import { defaultLife } from "@/lib/life";
import { SUPPORTED } from "@/lib/platforms";
import { demoConfig, FONTS, PALETTES, type FontId, type Intensity, type PaletteId } from "@/lib/recap";
import { useStore } from "@/lib/store";

export default function Page() {
  return <Suspense fallback={<main className="grid min-h-dvh place-items-center text-muted">Loading…</main>}><WrappedPage /></Suspense>;
}

function WrappedPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { recaps, ready } = useStore();
  const sp = useSearchParams();
  // The demo recap accepts a few query parameters so every platform and look can be opened (and screenshot-tested) directly.
  const cfg = useMemo(() => {
    if (id !== "demo") return recaps.find((r) => r.id === id);
    const picked = (sp.get("sources") ?? "").split(",").filter((k) => k.startsWith("demo:") && SUPPORTED.includes(k.slice(5) as never));
    const base = demoConfig(picked.length ? picked : undefined, (sp.get("palette") as PaletteId) in PALETTES ? (sp.get("palette") as PaletteId) : "signal");
    const font = sp.get("font") as FontId, intensity = sp.get("intensity") as Intensity;
    return { ...base, font: font in FONTS ? font : base.font, intensity: ["full", "calm", "off"].includes(intensity) ? intensity : base.intensity, hidden: sp.get("all") ? [] : base.hidden, ...(sp.get("life") ? { life: defaultLife() } : {}) };
  }, [id, recaps, sp]);
  const sources = useRecap(cfg);
  const close = () => (window.history.length > 1 ? router.back() : router.push(id === "demo" ? "/" : "/dashboard"));

  if (ready && !cfg) return (
    <main className="grid min-h-dvh place-items-center p-8 text-center">
      <div><h1 className="text-2xl font-bold">Recap not found</h1><p className="mt-2 text-muted">Recaps live in the browser they were created in.</p><Link href="/dashboard" className="btn btn-primary mt-6">Back to dashboard</Link></div>
    </main>
  );
  if (!cfg || !sources) return <main className="grid min-h-dvh place-items-center text-muted" aria-busy>Loading…</main>;
  if (sources.every((s) => s.stats.empty)) return (
    <main className="grid min-h-dvh place-items-center p-8 text-center">
      <div><h1 className="text-2xl font-bold">No activity in this period</h1><p className="mt-2 max-w-sm text-muted">The selected data has nothing in this date range. Pick another period in the studio.</p><Link href="/studio" className="btn btn-primary mt-6">Open studio</Link></div>
    </main>
  );
  return <Viewer cfg={cfg} sources={sources} onClose={close} frozen={sp.get("still") === "1"} initialIndex={Number(sp.get("slide") ?? 0) || 0} />;
}
