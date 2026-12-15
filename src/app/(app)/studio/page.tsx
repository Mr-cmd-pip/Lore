"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Viewer } from "@/components/wrapped/Viewer";
import { useRecap } from "@/components/wrapped/useRecap";
import { ARCHETYPE_RULES } from "@/lib/analytics";
import { PLATFORMS, SUPPORTED } from "@/lib/platforms";
import { FONTS, KINDS, newConfig, normalize, PALETTES, PATTERNS, resolvePeriod, sourceLabel, type FontId, type Intensity, type PaletteId, type PatternId, type PeriodSpec, type RecapConfig, type SlideKind } from "@/lib/recap";
import { useStore } from "@/lib/store";

export default function Page() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><Studio /></Suspense>;
}

function parsePeriod(v: string | null): PeriodSpec | undefined {
  if (v === "all") return { mode: "all" };
  const m = v?.match(/^year-(\d{4})$/);
  return m ? { mode: "year", year: Number(m[1]) } : undefined;
}

function Studio() {
  const { datasets, recaps, saveRecap, ready } = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const [cfg, setCfg] = useState<RecapConfig | null>(null);

  const options = useMemo(() => {
    const real = [...SUPPORTED.filter((p) => datasets.some((d) => d.platform === p)).map((p) => ({ key: p as string, label: PLATFORMS[p].label })),
      ...datasets.filter((d) => d.platform === "custom").map((d) => ({ key: `custom:${d.id}`, label: d.label }))];
    return { real, demo: SUPPORTED.map((p) => ({ key: `demo:${p}`, label: `${PLATFORMS[p].label} — demo data` })) };
  }, [datasets]);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time init once the async local store has loaded */
  useEffect(() => {
    if (!ready || cfg) return;
    const edit = recaps.find((r) => r.id === sp.get("edit"));
    if (edit) return setCfg(normalize(edit));
    const asked = (sp.get("sources") ?? "").split(",").filter((k) => options.real.some((o) => o.key === k));
    const sources = asked.length ? asked : options.real.length ? options.real.map((o) => o.key).slice(0, 1) : ["demo:spotify"];
    const c = newConfig(sources);
    const p = parsePeriod(sp.get("period"));
    setCfg(p ? { ...c, period: p } : c);
  }, [ready, cfg, recaps, sp, options]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const sources = useRecap(cfg ?? undefined);
  if (!cfg) return <p className="text-muted">Loading…</p>;
  const set = <K extends keyof RecapConfig>(k: K, v: RecapConfig[K]) => setCfg({ ...cfg, [k]: v });
  const toggleSource = (k: string) => {
    const has = cfg.sources.includes(k);
    const next = has ? cfg.sources.filter((x) => x !== k) : [...cfg.sources, k];
    if (next.length) setCfg({ ...cfg, sources: next, hidden: next.length > 1 && cfg.sources.length === 1 ? ["discover", "milestones"] : cfg.hidden });
  };
  const toggleKind = (k: SlideKind) => set("hidden", cfg.hidden.includes(k) ? cfg.hidden.filter((x) => x !== k) : [...cfg.hidden, k]);
  const move = (i: number, d: number) => { const o = [...cfg.order]; const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; set("order", o); };
  const per = cfg.period;
  const yr = "year" in per ? per.year : new Date().getFullYear();
  const included = KINDS.filter((k) => !cfg.hidden.includes(k.id));
  const save = async () => { const c = { ...cfg, name: cfg.name.trim() || `${resolvePeriod(cfg.period).label} Wrapped` }; await saveRecap(c); router.push(`/wrapped/${c.id}`); };
  const previewKey = JSON.stringify([cfg.palette, cfg.font, cfg.intensity, cfg.pattern, cfg.order, cfg.hidden, cfg.period, cfg.sources]);
  const preview = sources && !sources.every((s) => s.stats.empty);

  return (
    <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        <h1 className="text-4xl font-bold tracking-tight">Wrapped studio</h1>
        <p className="mt-2 text-muted">Everything you change updates the live preview. Statistics come straight from your data; the studio only changes how they&apos;re shown.</p>

        <Group title="Name"><input className="field max-w-sm" placeholder={`${resolvePeriod(cfg.period).label} Wrapped`} value={cfg.name} onChange={(e) => set("name", e.target.value)} aria-label="Recap name" /></Group>

        <Group title="Sources" hint="Platforms stay separate in a multi-platform recap; minutes and messages are never added together.">
          <ul className="grid gap-2">
            {options.real.map((o) => <Check key={o.key} checked={cfg.sources.includes(o.key)} onChange={() => toggleSource(o.key)} label={o.label} />)}
            {!options.real.length && <li className="text-sm text-muted">No imported data yet. <Link href="/import" className="underline">Import some</Link>, or use the labeled demo data below.</li>}
            {options.demo.map((o) => <Check key={o.key} checked={cfg.sources.includes(o.key)} onChange={() => toggleSource(o.key)} label={o.label} muted />)}
          </ul>
        </Group>

        <Group title="Period">
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1"><span className="label">Type</span>
              <select className="field w-40" value={per.mode} onChange={(e) => {
                const m = e.target.value;
                set("period", m === "all" ? { mode: "all" } : m === "year" ? { mode: "year", year: yr } : m === "quarter" ? { mode: "quarter", year: yr, q: 1 } : m === "month" ? { mode: "month", year: yr, month: 1 } : { mode: "custom", from: `${yr}-01-01`, to: `${yr}-12-31` });
              }}><option value="year">Yearly</option><option value="quarter">Quarterly</option><option value="month">Monthly</option><option value="all">All time</option><option value="custom">Custom range</option></select></label>
            {(per.mode === "year" || per.mode === "quarter" || per.mode === "month") && <label className="grid gap-1"><span className="label">Year</span><input type="number" className="field w-24" value={per.year} min={1990} max={2100} onChange={(e) => set("period", { ...per, year: Number(e.target.value) || yr })} /></label>}
            {per.mode === "quarter" && <label className="grid gap-1"><span className="label">Quarter</span><select className="field w-24" value={per.q} onChange={(e) => set("period", { ...per, q: Number(e.target.value) as 1 | 2 | 3 | 4 })}>{[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}</select></label>}
            {per.mode === "month" && <label className="grid gap-1"><span className="label">Month</span><select className="field w-36" value={per.month} onChange={(e) => set("period", { ...per, month: Number(e.target.value) })}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2000, i).toLocaleString("en", { month: "long" })}</option>)}</select></label>}
            {per.mode === "custom" && <>
              <label className="grid gap-1"><span className="label">From</span><input type="date" className="field w-40" value={per.from} onChange={(e) => set("period", { ...per, from: e.target.value })} /></label>
              <label className="grid gap-1"><span className="label">To</span><input type="date" className="field w-40" value={per.to} min={per.from} onChange={(e) => set("period", { ...per, to: e.target.value })} /></label></>}
          </div>
          <p className="mt-2 text-sm text-muted">Days are counted in your time zone ({cfg.tz}).</p>
        </Group>

        <Group title="Look">
          <div className="grid gap-4">
            <div><div className="label mb-1.5">Color palette</div>
              <div className="flex flex-wrap gap-2">{(Object.keys(PALETTES) as PaletteId[]).map((id) => {
                const p = PALETTES[id];
                return <button key={id} onClick={() => set("palette", id)} aria-pressed={cfg.palette === id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${cfg.palette === id ? "border-accent" : "border-line"}`}>
                  <span className="flex"><i className="size-4 rounded-l-full" style={{ background: p.bg, outline: "1px solid var(--line)" }} /><i className="size-4" style={{ background: p.a }} /><i className="size-4" style={{ background: p.b }} /><i className="size-4 rounded-r-full" style={{ background: p.c }} /></span>{p.name}</button>;
              })}</div></div>
            <div className="flex flex-wrap gap-4">
              <Select label="Typography" value={cfg.font} onChange={(v) => set("font", v as FontId)} options={FONTS} />
              <Select label="Animation intensity" value={cfg.intensity} onChange={(v) => set("intensity", v as Intensity)} options={{ full: "Full", calm: "Calm", off: "Off" }} />
              <Select label="Background pattern" value={cfg.pattern} onChange={(v) => set("pattern", v as PatternId)} options={PATTERNS} />
            </div>
            <p className="text-sm text-muted">Your system&apos;s “reduce motion” setting always wins: slides then stop auto-playing and use simple fades.</p>
          </div>
        </Group>

        <Group title="Included statistics & slide order" hint="Unchecked statistics are left out of the slides and of every exported card.">
          <ol className="grid gap-1.5">
            {cfg.order.map((id, i) => {
              const k = KINDS.find((x) => x.id === id)!;
              return (
                <li key={id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
                  <input type="checkbox" id={`k-${id}`} checked={!cfg.hidden.includes(id)} onChange={() => toggleKind(id)} className="size-4 accent-[var(--accent)]" />
                  <label htmlFor={`k-${id}`} className="flex-1 text-sm font-medium">{k.label}</label>
                  <button className="btn size-8 px-0" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${k.label} up`}>↑</button>
                  <button className="btn size-8 px-0" onClick={() => move(i, 1)} disabled={i === cfg.order.length - 1} aria-label={`Move ${k.label} down`}>↓</button>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-sm text-muted">The intro and final summary card always bookend the recap. Archetype rules: {ARCHETYPE_RULES.slice(1, -1).map((r) => r.name).join(", ")}.</p>
        </Group>

        <Group title="Privacy preview" hint="Review before you export or share a screenshot.">
          <div className="rounded-lg bg-raise p-4 text-sm">
            <p className="font-semibold">Exported cards and the PDF will show, per platform:</p>
            <ul className="mt-2 list-disc pl-5">
              {included.some((k) => k.id === "total") && <li>your total for the period</li>}
              {included.some((k) => k.id === "top") && <li>the name of your #1 {"artist / server / repository"}</li>}
              {included.some((k) => k.id === "streak") && <li>your longest streak length</li>}
              {included.some((k) => k.id === "archetype") && <li>your archetype label</li>}
              {!included.some((k) => ["total", "top", "streak", "archetype"].includes(k.id)) && <li>nothing but the title</li>}
            </ul>
            <p className="mt-2 text-muted">Slides also reveal: {included.map((k) => k.reveals).join("; ")}. Recaps are private to this browser; there are no public links.</p>
          </div>
        </Group>

        <div className="mt-10 flex gap-3">
          <button className="btn btn-primary" onClick={save} disabled={!preview}>Save recap & open</button>
          <Link href="/dashboard" className="btn">Cancel</Link>
        </div>
      </div>

      <aside className="lg:sticky lg:top-8 lg:self-start" aria-label="Live preview">
        <div className="mx-auto aspect-[9/16] max-h-[78dvh] overflow-hidden rounded-2xl border border-line" data-testid="preview">
          {!sources ? <div className="grid size-full place-items-center text-muted">Loading…</div>
            : preview ? <Viewer key={previewKey} cfg={cfg} sources={sources} embedded />
            : <div className="grid size-full place-items-center p-6 text-center text-muted">No activity in {resolvePeriod(cfg.period).label} for {cfg.sources.map(sourceLabel).join(", ")}. Try another period.</div>}
        </div>
      </aside>
    </div>
  );
}

const Group = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="mt-8 border-t border-line pt-5"><h2 className="text-lg font-bold">{title}</h2>{hint && <p className="mb-3 text-sm text-muted">{hint}</p>}<div className={hint ? "" : "mt-3"}>{children}</div></section>
);
const Check = ({ checked, onChange, label, muted }: { checked: boolean; onChange: () => void; label: string; muted?: boolean }) => (
  <li><label className={`flex items-center gap-2 text-sm font-medium ${muted ? "text-muted" : ""}`}><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={checked} onChange={onChange} />{label}</label></li>
);
const Select = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Record<string, string> }) => (
  <label className="grid gap-1"><span className="label">{label}</span><select className="field w-44" value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
);
