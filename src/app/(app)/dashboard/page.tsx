"use client";
import Link from "next/link";
import { DatasetList, HistoryList } from "@/components/Lists";
import { Spark } from "@/components/Spark";
import { Icon } from "@/components/ui";
import { fmtNumber } from "@/lib/format";
import { PLATFORMS, SUPPORTED } from "@/lib/platforms";
import { resolvePeriod, sourceLabel } from "@/lib/recap";
import { useStore } from "@/lib/store";

export default function Dashboard() {
  const { datasets, recaps, removeRecap, ready } = useStore();
  const by = (p: string) => datasets.filter((d) => d.platform === p);
  const connected = SUPPORTED.filter((p) => by(p).length);
  const records = datasets.reduce((n, d) => n + d.count, 0);
  const first = datasets.length ? Math.min(...datasets.map((d) => d.firstTs)) : 0;
  const last = datasets.length ? Math.max(...datasets.map((d) => d.lastTs)) : 0;
  const years = datasets.length ? Array.from({ length: new Date(last).getUTCFullYear() - new Date(first).getUTCFullYear() + 1 }, (_, i) => new Date(last).getUTCFullYear() - i).slice(0, 4) : [];
  const all = datasets.filter((d) => d.platform !== "custom").map((d) => d.platform);
  const multi = [...new Set(all)];

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-4xl font-bold tracking-tight">Your Lore</h1><p className="mt-1 text-muted">Your data. Your year. Your story.</p></div>
        <Link href="/studio" className="btn btn-primary"><Icon name="spark" className="size-4" />Create Wrapped</Link>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-6 border-y border-line py-6 sm:grid-cols-4">
        {[["Platforms with data", connected.length], ["Datasets", datasets.length], ["Records", records], ["Saved recaps", recaps.length]].map(([k, v]) => (
          <div key={k as string}><dt className="label">{k}</dt><dd className="mt-1 text-4xl font-bold tracking-tight">{fmtNumber(v as number)}</dd></div>
        ))}
      </dl>

      <section className="mt-10" aria-labelledby="src">
        <h2 id="src" className="mb-1 text-lg font-bold">Data sources</h2>
        <p className="mb-4 text-sm text-muted">Status of each supported platform. Data arrives by file import (or GitHub&apos;s public API); there are no account connections to revoke.</p>
        <ul className="grid gap-4 md:grid-cols-3">
          {SUPPORTED.map((p) => {
            const ds = by(p);
            const n = ds.reduce((a, d) => a + d.count, 0);
            return (
              <li key={p} className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
                <div className="flex items-center gap-2 font-semibold"><span className="size-2.5 rounded-full" style={{ background: PLATFORMS[p].accent }} />{PLATFORMS[p].label}
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-xs ${n ? "bg-accent text-on-accent" : "bg-raise text-muted"}`}>{n ? "Data imported" : "No data"}</span></div>
                <div className="text-sm text-muted">{n ? `${fmtNumber(n)} ${PLATFORMS[p].unit.kind === "duration" ? "plays" : PLATFORMS[p].unit.noun}` : PLATFORMS[p].source}</div>
                {n > 0 && <Spark platform={p} />}
                <Link href="/import" className="btn mt-auto">{n ? "Add more" : "Import"}</Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="av">
        <h2 id="av" className="mb-3 text-lg font-bold">Available Wrapped experiences</h2>
        {datasets.length ? (
          <ul className="flex flex-wrap gap-2">
            {years.map((y) => <li key={y}><Link className="btn" href={`/studio?sources=${multi.join(",")}&period=year-${y}`}>{y} Wrapped</Link></li>)}
            <li><Link className="btn" href={`/studio?sources=${multi.join(",")}&period=all`}>All-time</Link></li>
            {multi.length > 1 && <li><Link className="btn btn-primary" href={`/studio?sources=${multi.join(",")}&period=year-${years[0]}`}>Multi-platform {years[0]}</Link></li>}
          </ul>
        ) : <p className="text-sm text-muted">Import data to unlock monthly, quarterly, yearly, all-time, custom-range and multi-platform recaps. Or <Link href="/wrapped/demo" className="underline">watch the demo recap</Link>.</p>}
      </section>

      <section className="mt-10" aria-labelledby="rc">
        <h2 id="rc" className="mb-3 text-lg font-bold">Previously generated recaps</h2>
        {ready && !recaps.length ? <p className="text-sm text-muted">Nothing saved yet.</p> : (
          <ul className="divide-y divide-line border-y border-line">
            {recaps.map((r) => (
              <li key={r.id} className="flex items-center gap-4 py-3">
                <div className="min-w-0 flex-1"><div className="truncate font-semibold">{r.name || `${resolvePeriod(r.period).label} Wrapped`}</div>
                  <div className="text-sm text-muted">{resolvePeriod(r.period).label} · {r.sources.map(sourceLabel).join(", ")}</div></div>
                <Link href={`/wrapped/${r.id}`} className="btn"><Icon name="play" className="size-4" />Open</Link>
                <Link href={`/studio?edit=${r.id}`} className="btn">Edit</Link>
                <button className="btn btn-danger" aria-label={`Delete recap ${r.name}`} onClick={() => removeRecap(r.id)}><Icon name="trash" className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <section><h2 className="mb-3 text-lg font-bold">Imported datasets</h2><DatasetList /></section>
        <section><h2 className="mb-3 text-lg font-bold">Import history</h2><HistoryList /></section>
      </div>
    </div>
  );
}
