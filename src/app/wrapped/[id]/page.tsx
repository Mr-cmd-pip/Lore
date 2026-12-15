"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useMemo } from "react";
import { Viewer } from "@/components/wrapped/Viewer";
import { useRecap } from "@/components/wrapped/useRecap";
import { demoConfig } from "@/lib/recap";
import { useStore } from "@/lib/store";

export default function Page() {
  return <Suspense fallback={<main className="grid min-h-dvh place-items-center text-muted">Loading…</main>}><WrappedPage /></Suspense>;
}

function WrappedPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { recaps, ready } = useStore();
  const cfg = useMemo(() => (id === "demo" ? demoConfig() : recaps.find((r) => r.id === id)), [id, recaps]);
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
  return <Viewer cfg={cfg} sources={sources} onClose={close} />;
}
