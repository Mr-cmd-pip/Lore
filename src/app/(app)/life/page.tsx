"use client";
import { useMemo, useState } from "react";
import { SourceChecks, useOptions } from "@/components/SourcePick";
import { useRecap } from "@/components/wrapped/useRecap";
import { fmtDay, fmtNumber, fmtShort } from "@/lib/format";
import { lightCfg, timeline, traits } from "@/lib/lore";
import { browserTz } from "@/lib/recap";
import { useStore } from "@/lib/store";

export default function LifePage() {
  const { ready } = useStore();
  const options = useOptions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [year, setYear] = useState<number | "all">(2026);
  const sources = picked ?? (options.real.length ? options.real.map((o) => o.key) : ["demo:spotify", "demo:github", "demo:netflix"]);
  const sourceKey = sources.join(",");
  const cfg = useMemo(() => (ready ? lightCfg(sourceKey.split(","), year === "all" ? { mode: "all" } : { mode: "year", year }, browserTz()) : undefined), [ready, sourceKey, year]);
  const data = useRecap(cfg);
  const live = data?.filter((s) => !s.stats.empty) ?? [];
  const events = useMemo(() => timeline(live), [data]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-4xl font-bold tracking-tight">Life Lore</h1>
      <p className="mt-2 max-w-2xl text-muted">Every platform side by side, in its own units. Minutes, messages and videos are never added together.</p>
      <section className="mt-6 grid gap-4 rounded-2xl border border-line p-5">
        <SourceChecks options={options} value={sources} onChange={setPicked} />
        <label className="grid max-w-40 gap-1"><span className="label">Period</span>
          <select className="field" value={year} onChange={(e) => setYear(e.target.value === "all" ? "all" : Number(e.target.value))}>
            {[2026, 2025, 2024, 2023].map((y) => <option key={y} value={y}>{y}</option>)}<option value="all">All time</option></select></label>
      </section>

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
