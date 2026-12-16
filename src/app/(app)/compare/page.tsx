"use client";
import { useEffect, useMemo, useState } from "react";
import { SourceChecks, useOptions } from "@/components/SourcePick";
import { useRecap } from "@/components/wrapped/useRecap";
import { localDayHour } from "@/lib/analytics";
import { compare, lightCfg } from "@/lib/lore";
import { browserTz, resolvePeriod, type PeriodSpec } from "@/lib/recap";
import { useStore } from "@/lib/store";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type Kind = "month" | "quarter" | "year" | "custom";
type P = { kind: Kind; year: number; month: number; q: 1 | 2 | 3 | 4; from: string; to: string };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const spec = (p: P): PeriodSpec | undefined =>
  p.kind === "month" ? { mode: "month", year: p.year, month: p.month }
  : p.kind === "quarter" ? { mode: "quarter", year: p.year, q: p.q }
  : p.kind === "year" ? { mode: "year", year: p.year }
  : ISO.test(p.from) && ISO.test(p.to) && p.from <= p.to ? { mode: "custom", from: p.from, to: p.to } : undefined;

function Period({ label, v, onChange }: { label: string; v: P; onChange: (p: P) => void }) {
  const bad = v.kind === "custom" && !spec(v);
  return (
    <fieldset className="grid grid-cols-2 gap-2"><legend className="label mb-1">{label}</legend>
      <select aria-label={`${label} type`} className="field col-span-2" value={v.kind} onChange={(e) => onChange({ ...v, kind: e.target.value as Kind })}><option value="month">Month</option><option value="quarter">Quarter</option><option value="year">Year</option><option value="custom">Custom range</option></select>
      {v.kind !== "custom" && <select aria-label={`${label} year`} className="field" value={v.year} onChange={(e) => onChange({ ...v, year: Number(e.target.value) })}>{[2026, 2025, 2024, 2023, 2022].map((y) => <option key={y}>{y}</option>)}</select>}
      {v.kind === "month" && <select aria-label={`${label} month`} className="field" value={v.month} onChange={(e) => onChange({ ...v, month: Number(e.target.value) })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>}
      {v.kind === "quarter" && <select aria-label={`${label} quarter`} className="field" value={v.q} onChange={(e) => onChange({ ...v, q: Number(e.target.value) as P["q"] })}>{[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}</select>}
      {v.kind === "custom" && <>
        <input aria-label={`${label} from`} className="field" type="date" value={v.from} onChange={(e) => onChange({ ...v, from: e.target.value })} />
        <input aria-label={`${label} to`} className="field" type="date" value={v.to} onChange={(e) => onChange({ ...v, to: e.target.value })} />
        {bad && <p role="alert" className="col-span-2 text-sm text-danger">Pick a start date on or before the end date.</p>}
      </>}
    </fieldset>
  );
}

export default function ComparePage() {
  const { ready, datasets } = useStore();
  const options = useOptions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const base = { year: 2026, q: 1 as const, from: "2026-01-01", to: "2026-03-31" };
  const [a, setA] = useState<P>({ ...base, kind: "month", month: 3 });
  const [b, setB] = useState<P>({ ...base, kind: "month", month: 5 });
  const key = picked?.[0] ?? options.real[0]?.key ?? "demo:spotify";
  const tz = useMemo(() => (ready ? browserTz() : "UTC"), [ready]);
  const [today, setToday] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the current date can only be read on the client, after mount
  useEffect(() => { setToday(localDayHour(Date.now(), tz).day); }, [tz]);
  const sa = spec(a), sb = spec(b);
  const ka = JSON.stringify(sa ?? null), kb = JSON.stringify(sb ?? null);
  const cfgA = useMemo(() => (ready && sa ? lightCfg([key], JSON.parse(ka) as PeriodSpec, tz) : undefined), [ready, key, ka, tz]); // eslint-disable-line react-hooks/exhaustive-deps
  const cfgB = useMemo(() => (ready && sb ? lightCfg([key], JSON.parse(kb) as PeriodSpec, tz) : undefined), [ready, key, kb, tz]); // eslint-disable-line react-hooks/exhaustive-deps
  const A = useRecap(cfgA)?.[0], B = useRecap(cfgB)?.[0];
  const labelA = sa ? resolvePeriod(sa).label : "Period A", labelB = sb ? resolvePeriod(sb).label : "Period B";

  const cover = useMemo(() => {
    const mine = datasets.filter((d) => (key.startsWith("custom:") ? d.id === key.slice(7) : d.platform === key));
    if (key.startsWith("demo:")) return { start: "2026-01-01", end: "2026-12-15" };
    return mine.length ? { start: localDayHour(Math.min(...mine.map((d) => d.firstTs)), tz).day, end: localDayHour(Math.max(...mine.map((d) => d.lastTs)), tz).day } : undefined;
  }, [datasets, key, tz]);
  const result = useMemo(() => (A && B && today && sa && sb ? compare(A, B, labelA, labelB, key.startsWith("demo:") ? "2026-12-15" : today, cover?.start, cover?.end) : undefined), [A, B, today, labelA, labelB, key, cover]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-4xl font-bold tracking-tight">Lore vs. Lore</h1>
      <p className="mt-2 max-w-2xl text-muted">Compare two periods of one source: months, quarters, years or any date range. Lore only shows a change when the comparison is fair, tells you when it isn&apos;t, and keeps &ldquo;no data&rdquo; apart from &ldquo;no activity&rdquo;.</p>
      <section className="mt-6 grid gap-5 rounded-2xl border border-line p-5">
        <SourceChecks options={options} value={[key]} onChange={setPicked} single />
        <div className="grid gap-4 sm:grid-cols-2"><Period label="Period A" v={a} onChange={setA} /><Period label="Period B" v={b} onChange={setB} /></div>
        {cover && <p className="text-sm text-muted">Your imported data covers {cover.start} to {cover.end}.</p>}
      </section>
      {!result && sa && sb && <p className="mt-6 text-muted" role="status">Comparing…</p>}
      {result && (
        <section className="mt-8" aria-live="polite">
          {result.flags.map((f) => <p key={f} className="mb-2 rounded-lg bg-raise p-3 text-sm" role="note">⚠ {f}</p>)}
          {result.rows.length > 0 && (
            <table className="mt-4 w-full text-left text-sm">
              <thead className="label"><tr><th className="py-2">Measure</th><th>{labelA}</th><th>{labelB}</th><th>Change</th></tr></thead>
              <tbody>{result.rows.map((r) => <tr key={r.label} className="border-t border-line"><th scope="row" className="py-2 font-medium">{r.label}</th><td>{r.a}</td><td>{r.b}</td><td>{r.delta ?? "—"}</td></tr>)}</tbody>
            </table>
          )}
          {result.rankings.length > 0 && (
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              <div><h2 className="text-lg font-bold">Ranking in {labelB}</h2>
                <ol className="mt-2 grid gap-1 text-sm">{result.rankings.map((r) => <li key={r.name} className="flex justify-between gap-3 border-t border-line py-1"><span><b>{r.rank}.</b> {r.name}</span><span className="text-muted">{r.move === undefined ? "new in top 5" : r.move > 0 ? `▲ ${r.move}` : r.move < 0 ? `▼ ${-r.move}` : "no change"}</span></li>)}</ol>
                {result.dropped.length > 0 && <p className="mt-2 text-sm text-muted">Left the top 5: {result.dropped.join(", ")}.</p>}</div>
              <div><h2 className="text-lg font-bold">New milestones in {labelB}</h2>
                {result.newMilestones.length ? <ul className="mt-2 grid gap-1 text-sm">{result.newMilestones.map((m) => <li key={m} className="border-t border-line py-1">{m}</li>)}</ul> : <p className="mt-2 text-sm text-muted">No milestone that {labelA} didn&apos;t also reach.</p>}</div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
