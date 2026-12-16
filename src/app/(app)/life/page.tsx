"use client";
import { useMemo, useState } from "react";
import { SourceChecks, useOptions } from "@/components/SourcePick";
import { useRecap } from "@/components/wrapped/useRecap";
import { fmtDay, fmtNumber, fmtShort } from "@/lib/format";
import { CHAPTERS, defaultLife, type ChapterId } from "@/lib/life";
import { lightCfg, timeline, traits } from "@/lib/lore";
import { browserTz, PALETTES, type PaletteId, type PeriodSpec } from "@/lib/recap";
import { Viewer } from "@/components/wrapped/Viewer";
import { useStore } from "@/lib/store";

export default function LifePage() {
  const { ready } = useStore();
  const options = useOptions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [year, setYear] = useState<number | "all" | "custom">(2026);
  const [range, setRange] = useState({ from: "2026-01-01", to: "2026-12-31" });
  const [chapters, setChapters] = useState<ChapterId[]>(defaultLife().chapters);
  const [hideNames, setHideNames] = useState(false);
  const [palette, setPalette] = useState<PaletteId>("signal");
  const [playing, setPlaying] = useState(false);
  const rangeOk = /^\d{4}-\d{2}-\d{2}$/.test(range.from) && /^\d{4}-\d{2}-\d{2}$/.test(range.to) && range.from <= range.to;
  const sources = picked ?? (options.real.length ? options.real.map((o) => o.key) : ["demo:spotify", "demo:github", "demo:netflix"]);
  const sourceKey = sources.join(",");
  const period: PeriodSpec = year === "all" ? { mode: "all" } : year === "custom" ? { mode: "custom", from: range.from, to: range.to } : { mode: "year", year };
  const periodKey = JSON.stringify(period);
  const cfg = useMemo(() => (ready && rangeOk ? { ...lightCfg(sourceKey.split(","), JSON.parse(periodKey) as PeriodSpec, browserTz()), palette, life: { chapters, hideNames } } : undefined), [ready, sourceKey, periodKey, rangeOk, palette, chapters, hideNames]);
  const data = useRecap(cfg);
  const live = data?.filter((s) => !s.stats.empty) ?? [];
  const events = useMemo(() => timeline(live), [data]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-4xl font-bold tracking-tight">Life Lore</h1>
      <p className="mt-2 max-w-2xl text-muted">Every platform side by side, in its own units. Minutes, messages and videos are never added together.</p>
      <section className="mt-6 grid gap-4 rounded-2xl border border-line p-5">
        <SourceChecks options={options} value={sources} onChange={setPicked} />
        <div className="flex flex-wrap items-end gap-4">
          <label className="grid gap-1"><span className="label">Period</span>
            <select className="field" value={year} onChange={(e) => setYear(e.target.value === "all" || e.target.value === "custom" ? e.target.value : Number(e.target.value))}>
              {[2026, 2025, 2024, 2023].map((y) => <option key={y} value={y}>{y}</option>)}<option value="all">All time</option><option value="custom">Custom range…</option></select></label>
          {year === "custom" && <>
            <label className="grid gap-1"><span className="label">From</span><input className="field" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
            <label className="grid gap-1"><span className="label">To</span><input className="field" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
            {!rangeOk && <p role="alert" className="text-sm text-[var(--danger,#c0392b)]">Pick a start date that is on or before the end date.</p>}
          </>}
          <label className="grid gap-1"><span className="label">Theme</span>
            <select className="field" value={palette} onChange={(e) => setPalette(e.target.value as PaletteId)}>{Object.entries(PALETTES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></label>
        </div>
        <fieldset className="grid gap-1.5"><legend className="label mb-1">Chapters</legend>
          <div className="grid gap-1 sm:grid-cols-2">{CHAPTERS.map((c) => (
            <label key={c.id} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={chapters.includes(c.id)} onChange={(e) => setChapters(e.target.checked ? CHAPTERS.map((x) => x.id).filter((id) => id === c.id || chapters.includes(id)) : chapters.filter((x) => x !== c.id))} /><span><b>{c.title}</b> <span className="text-muted">· {c.blurb}</span></span></label>))}</div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hideNames} onChange={(e) => setHideNames(e.target.checked)} /> Hide names (artists, repositories, channels…) and show counts only</label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" disabled={!live.length || !cfg} onClick={() => setPlaying(true)}>Play Life Lore</button>
          <span className="text-sm text-muted">Opens the story; the last slide has Export (images, PDF, video).</span>
        </div>
      </section>
      {playing && cfg && data && <Viewer cfg={cfg} sources={data} onClose={() => setPlaying(false)} />}

      {!data && <p className="mt-6 text-muted" role="status">Crunching…</p>}
      {data && !live.length && <p className="mt-6 text-muted">No activity in this period for the chosen sources.</p>}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {live.map((s) => (
          <article key={s.key} className="rounded-2xl border border-line p-5" style={{ borderTopColor: s.accent, borderTopWidth: 4 }}>
            <h2 className="text-lg font-bold">{s.label}</h2>
            <p className="mt-1 text-3xl font-extrabold">{fmtShort(s.stats.total, s.unit)}</p>
            <p className="text-sm text-muted">active on {fmtNumber(s.stats.activeDays)} days · longest streak {s.stats.longestStreak.length} days</p>
            <p className="mt-2 text-sm"><b>{s.stats.archetype.name}</b>: {s.stats.archetype.why}</p>
            <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Lore Identity traits</summary>
              <p className="mt-1 text-muted">Rules applied to the numbers in this data. They describe activity patterns, not who you are.</p>
              <ul className="mt-2 grid gap-1.5">{traits(s).map((t) => (
                <li key={t.id}><b>{t.earned ? "✓" : "✗"} {t.name}</b> <span className="text-muted">— {t.rule}. {t.evidence}.</span></li>))}</ul></details>
          </article>
        ))}
      </div>

      {events.length > 0 && (
        <section className="mt-10" aria-labelledby="tl">
          <h2 id="tl" className="text-2xl font-bold">Lore Timeline</h2>
          <ol className="mt-4 grid gap-0 border-l border-line">
            {events.map((e, i) => (
              <li key={i} className="relative pb-4 pl-5">
                <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full" style={{ background: e.accent }} />
                <p className="text-sm text-muted">{fmtDay(e.day, { month: "short", day: "numeric", year: "numeric" })} · {e.source}</p>
                <p>{e.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
