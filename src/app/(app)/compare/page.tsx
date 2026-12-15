"use client";
import { useEffect, useMemo, useState } from "react";
import { SourceChecks, useOptions } from "@/components/SourcePick";
import { useRecap } from "@/components/wrapped/useRecap";
import { localDayHour } from "@/lib/analytics";
import { compare, lightCfg } from "@/lib/lore";
import { browserTz, resolvePeriod, type PeriodSpec } from "@/lib/recap";
import { useStore } from "@/lib/store";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type P = { year: number; month: number }; // month 0 = whole year

function Period({ label, v, onChange }: { label: string; v: P; onChange: (p: P) => void }) {
  return (
    <fieldset className="grid grid-cols-2 gap-2"><legend className="label mb-1">{label}</legend>
      <select aria-label={`${label} year`} className="field" value={v.year} onChange={(e) => onChange({ ...v, year: Number(e.target.value) })}>{[2026, 2025, 2024, 2023, 2022].map((y) => <option key={y}>{y}</option>)}</select>
      <select aria-label={`${label} month`} className="field" value={v.month} onChange={(e) => onChange({ ...v, month: Number(e.target.value) })}><option value={0}>Whole year</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
    </fieldset>
  );
}
const spec = (p: P): PeriodSpec => (p.month ? { mode: "month", year: p.year, month: p.month } : { mode: "year", year: p.year });

export default function ComparePage() {
  const { ready, datasets } = useStore();
  const options = useOptions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [a, setA] = useState<P>({ year: 2026, month: 3 });
  const [b, setB] = useState<P>({ year: 2026, month: 5 });
  const key = picked?.[0] ?? options.real[0]?.key ?? "demo:spotify";
  const tz = useMemo(() => (ready ? browserTz() : "UTC"), [ready]);
  const [today, setToday] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the current date can only be read on the client, after mount
  useEffect(() => { setToday(localDayHour(Date.now(), tz).day); }, [tz]);
  const cfgA = useMemo(() => (ready ? lightCfg([key], spec(a), tz) : undefined), [ready, key, a, tz]);
  const cfgB = useMemo(() => (ready ? lightCfg([key], spec(b), tz) : undefined), [ready, key, b, tz]);
  const A = useRecap(cfgA)?.[0], B = useRecap(cfgB)?.[0];

  const result = useMemo(() => {
    if (!A || !B || !today) return undefined;
    const mine = datasets.filter((d) => (key.startsWith("custom:") ? d.id === key.slice(7) : d.platform === key));
    const start = key.startsWith("demo:") ? "2026-01-01" : mine.length ? localDayHour(Math.min(...mine.map((d) => d.firstTs)), tz).day : undefined;
    return compare(A, B, resolvePeriod(spec(a)).label, resolvePeriod(spec(b)).label, key.startsWith("demo:") ? "2026-12-15" : today, start);
  }, [A, B, a, b, datasets, key, tz, today]);

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-4xl font-bold tracking-tight">Lore vs. Lore</h1>
      <p className="mt-2 max-w-2xl text-muted">Compare two periods of one source. Lore only shows a change when the comparison is fair, and tells you when it isn&apos;t.</p>
      <section className="mt-6 grid gap-5 rounded-2xl border border-line p-5">
        <SourceChecks options={options} value={[key]} onChange={setPicked} single />
        <div className="grid gap-4 sm:grid-cols-2"><Period label="Period A" v={a} onChange={setA} /><Period label="Period B" v={b} onChange={setB} /></div>
      </section>
      {!result && <p className="mt-6 text-muted" role="status">Comparing…</p>}
      {result && (
        <section className="mt-8" aria-live="polite">
          {result.flags.map((f) => <p key={f} className="mb-2 rounded-lg bg-raise p-3 text-sm" role="note">⚠ {f}</p>)}
          {result.rows.length > 0 && (
            <table className="mt-4 w-full text-left text-sm">
              <thead className="label"><tr><th className="py-2">Measure</th><th>{resolvePeriod(spec(a)).label}</th><th>{resolvePeriod(spec(b)).label}</th><th>Change</th></tr></thead>
              <tbody>{result.rows.map((r) => <tr key={r.label} className="border-t border-line"><th scope="row" className="py-2 font-medium">{r.label}</th><td>{r.a}</td><td>{r.b}</td><td>{r.delta ?? "—"}</td></tr>)}</tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
