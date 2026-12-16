"use client";
import { useMemo, useState } from "react";
import { fmtDay, fmtMonth } from "@/lib/format";
import type { TimelineEvent, TimelineKind } from "@/lib/lore";

const KIND: Record<TimelineKind, { label: string; dot: string }> = {
  milestone: { label: "Milestone", dot: "size-3.5 ring-4 ring-[color:var(--ring,#8884)]" },
  peak: { label: "Peak", dot: "size-3 ring-2 ring-offset-2 ring-offset-[var(--bg,transparent)]" },
  streak: { label: "Streak", dot: "size-2.5 rounded-sm rotate-45" },
  first: { label: "Start", dot: "size-2 opacity-70" },
};
const PAGE = 120;

/** Chronological timeline grouped by month, with platform/kind filters, month navigation and lazy rendering of off-screen months. */
export function TimelineView({ events }: { events: TimelineEvent[] }) {
  const sources = useMemo(() => [...new Set(events.map((e) => e.source))], [events]);
  const [off, setOff] = useState<string[]>([]);
  const [kinds, setKinds] = useState<TimelineKind[]>(["milestone", "peak", "streak", "first"]);
  const [limit, setLimit] = useState(PAGE);
  const shown = useMemo(() => events.filter((e) => !off.includes(e.source) && kinds.includes(e.kind)), [events, off, kinds]);
  const visible = shown.slice(0, limit);
  const groups = useMemo(() => { const m = new Map<string, TimelineEvent[]>(); for (const e of visible) { const k = e.day.slice(0, 7); m.set(k, [...(m.get(k) ?? []), e]); } return [...m]; }, [visible]);
  const months = useMemo(() => [...new Set(shown.map((e) => e.day.slice(0, 7)))], [shown]);
  const jump = (m: string) => document.getElementById(`tl-${m}`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  const [cur, setCur] = useState("");
  const idx = months.indexOf(cur);
  const go = (m: string | undefined) => { if (m) { setCur(m); if (shown.slice(0, limit).some((e) => e.day.startsWith(m))) jump(m); else { setLimit(shown.length); setTimeout(() => jump(m), 50); } } };

  return (
    <section className="mt-10" aria-labelledby="tl">
      <h2 id="tl" className="text-2xl font-bold">Lore Timeline</h2>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        {sources.map((s) => (
          <label key={s} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1"><input type="checkbox" checked={!off.includes(s)} onChange={(e) => { setOff(e.target.checked ? off.filter((x) => x !== s) : [...off, s]); setLimit(PAGE); }} /> {s}</label>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        {(Object.keys(KIND) as TimelineKind[]).map((k) => (
          <label key={k} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1"><input type="checkbox" checked={kinds.includes(k)} onChange={(e) => { setKinds(e.target.checked ? [...kinds, k] : kinds.filter((x) => x !== k)); setLimit(PAGE); }} /> {KIND[k].label}s</label>
        ))}
      </div>
      {months.length > 0 && (
        <div className="mt-3 flex items-center gap-2 text-sm" role="group" aria-label="Month navigation">
          <button className="btn" disabled={idx <= 0 && cur !== ""} onClick={() => go(months[idx < 0 ? 0 : idx - 1])} aria-label="Previous month">‹</button>
          <select className="field max-w-48" aria-label="Jump to month" value={cur} onChange={(e) => go(e.target.value)}><option value="" disabled>Jump to month…</option>{months.map((m) => <option key={m} value={m}>{fmtMonth(m)}</option>)}</select>
          <button className="btn" disabled={idx >= months.length - 1} onClick={() => go(months[idx + 1])} aria-label="Next month">›</button>
          <span className="text-muted">{shown.length} event{shown.length === 1 ? "" : "s"}</span>
        </div>
      )}
      {!shown.length && <p className="mt-4 text-muted">Nothing matches these filters.</p>}
      <div className="mt-4">
        {groups.map(([m, list]) => (
          <section key={m} id={`tl-${m}`} aria-label={fmtMonth(m)} className="scroll-mt-4" style={{ contentVisibility: "auto", containIntrinsicSize: `auto ${list.length * 64 + 40}px` }}>
            <h3 className="sticky top-0 z-10 bg-[var(--bg,Canvas)] py-1 text-sm font-bold uppercase tracking-wide text-muted">{fmtMonth(m)}</h3>
            <ol className="ml-1 grid border-l border-line">
              {list.map((e, i) => (
                <li key={`${e.day}${e.source}${i}`} className="relative pb-4 pl-6">
                  <span className={`absolute -left-[7px] top-1.5 rounded-full ${KIND[e.kind].dot}`} style={{ background: e.accent }} aria-hidden />
                  <p className="text-sm text-muted">{fmtDay(e.day, { month: "short", day: "numeric", year: "numeric" })} · {e.source} · {KIND[e.kind].label}</p>
                  <p className={e.kind === "milestone" ? "font-bold" : ""}>{e.text}</p>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      {shown.length > visible.length && <button className="btn mt-2" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, shown.length - visible.length)} more of {shown.length - visible.length} remaining</button>}
    </section>
  );
}
