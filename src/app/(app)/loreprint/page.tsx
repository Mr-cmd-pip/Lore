"use client";
import { useMemo, useState } from "react";
import { SourceChecks, useOptions } from "@/components/SourcePick";
import { useRecap } from "@/components/wrapped/useRecap";
import { lightCfg } from "@/lib/lore";
import { makePrint, printSvg, PRINT_RATIOS, STYLES, type PrintRatio, type PrintStyle } from "@/lib/prints";
import { browserTz, PALETTES, type PeriodSpec } from "@/lib/recap";
import { useStore } from "@/lib/store";

const SIZES = [1080, 2160, 3840] as const; // pixels on the short side
const BG = { palette: "Theme background", transparent: "Transparent", white: "White", black: "Black" } as const;
type BgId = keyof typeof BG;

export default function LoreprintPage() {
  const { ready } = useStore();
  const options = useOptions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [year, setYear] = useState<number | "all" | "custom">(2026);
  const [range, setRange] = useState({ from: "2026-01-01", to: "2026-12-31" });
  const [style, setStyle] = useState<PrintStyle>("orbit");
  const [pal, setPal] = useState<keyof typeof PALETTES>("signal");
  const [colors, setColors] = useState<string[]>([PALETTES.signal.a, PALETTES.signal.b, PALETTES.signal.c, PALETTES.signal.fg]);
  const [bgId, setBgId] = useState<BgId>("palette");
  const [density, setDensity] = useState(1);
  const [ratio, setRatio] = useState<PrintRatio>("1:1");
  const [titleEdit, setTitleEdit] = useState<string | null>(null);
  const [size, setSize] = useState<(typeof SIZES)[number]>(2160);
  const [err, setErr] = useState("");
  const rangeOk = /^\d{4}-\d{2}-\d{2}$/.test(range.from) && /^\d{4}-\d{2}-\d{2}$/.test(range.to) && range.from <= range.to;
  const sources = picked ?? (options.real.length ? options.real.slice(0, 4).map((o) => o.key) : ["demo:spotify", "demo:github"]);
  const sourceKey = sources.join(",");
  const period: PeriodSpec = year === "all" ? { mode: "all" } : year === "custom" ? { mode: "custom", from: range.from, to: range.to } : { mode: "year", year };
  const periodKey = JSON.stringify(period);
  const cfg = useMemo(() => (ready && rangeOk ? lightCfg(sourceKey.split(","), JSON.parse(periodKey) as PeriodSpec, browserTz()) : undefined), [ready, rangeOk, sourceKey, periodKey]);
  const data = useRecap(cfg);
  const demo = data?.some((s) => s.demo);
  const [rw, rh] = PRINT_RATIOS[ratio];
  const W = 1000, H = Math.round((1000 * rh) / rw);
  const bg = bgId === "palette" ? PALETTES[pal].bg : bgId === "white" ? "#ffffff" : bgId === "black" ? "#000000" : null;
  const periodLabel = year === "all" ? "All time" : year === "custom" ? `${range.from} to ${range.to}` : String(year);
  const title = titleEdit ?? `Loreprint ${periodLabel}`;
  const print = useMemo(() => makePrint(style, data ?? [], { colors, density, w: W, h: H }), [style, data, colors, density, H]);
  const svgFor = (w: number, h: number) => printSvg(print, { w: W, h: H, bg, title }).replace(`width="${W}" height="${H}"`, `width="${w}" height="${h}"`);
  const fileBase = `loreprint-${style}-${ratio.replace(":", "x")}-${year}`;

  const save = (blob: Blob, name: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const downloadSvg = () => save(new Blob([svgFor(W, H)], { type: "image/svg+xml" }), `${fileBase}.svg`);
  const downloadPng = async () => {
    setErr("");
    try {
      const short = size, cw = rw >= rh ? Math.round((short * rw) / rh) : short, ch = rw >= rh ? short : Math.round((short * rh) / rw);
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svgFor(cw, ch)], { type: "image/svg+xml" }));
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error("The artwork couldn't be rendered.")); img.src = url; });
      const c = document.createElement("canvas"); c.width = cw; c.height = ch;
      c.getContext("2d")!.drawImage(img, 0, 0, cw, ch);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (!blob) throw new Error(`A ${cw}×${ch} image is too large for this browser's canvas. Try a smaller size.`);
      save(blob, `${fileBase}-${size}.png`);
    } catch (e) { setErr(e instanceof Error ? e.message : "Export failed."); }
  };
  const how = STYLES.find((s) => s.id === style)!;

  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Loreprint</h1>
        <p className="mt-2 max-w-xl text-muted">A generative artwork drawn from your numbers. Same data and settings, same print, every time. Nothing is random.</p>
        <div className="mt-6 overflow-hidden rounded-2xl border border-line" style={{ background: bg ?? "repeating-conic-gradient(#8883 0% 25%, transparent 0% 50%) 0 0/20px 20px" }}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Your Loreprint, ${how.name} style: ${how.blurb}`} className="block w-full">
            <g transform={print.transform}>{print.shapes.filter((s) => s.d).map((s, i) => s.stroke
              ? <path key={i} d={s.d} fill="none" stroke={s.fill} strokeOpacity={s.opacity} strokeWidth={s.stroke} strokeLinecap="round" strokeLinejoin="round" />
              : <path key={i} d={s.d} fill={s.fill} fillOpacity={s.opacity} />)}</g>
            {title && <text x={W * 0.05} y={H * 0.95} fontFamily="sans-serif" fontSize={Math.round(Math.min(W, H) * 0.035)} fontWeight={700} fill={bgId === "white" || (bgId === "palette" && pal === "paper") ? "#111" : "#fff"} fillOpacity={0.85}>{title}</text>}
          </svg>
        </div>
        {demo && <p className="mt-2 text-sm text-muted">Showing synthetic demo data.</p>}
        {data && !print.shapes.length && <p className="mt-2 text-sm text-muted">No activity in {periodLabel} for these sources.</p>}
        {print.how && <section className="mt-5 rounded-2xl border border-line p-4" aria-labelledby="how"><h2 id="how" className="font-bold">How your data shapes this</h2><p className="mt-1 text-sm text-muted">{print.how}</p></section>}
      </div>
      <aside className="grid content-start gap-5">
        <fieldset className="grid gap-1.5"><legend className="label mb-1">Style</legend>
          {STYLES.map((s) => <label key={s.id} className="flex items-start gap-2 text-sm"><input type="radio" name="style" className="mt-1" checked={style === s.id} onChange={() => setStyle(s.id)} /><span><b>{s.name}</b> <span className="text-muted">· {s.blurb}</span></span></label>)}
        </fieldset>
        <SourceChecks options={options} value={sources} onChange={(v) => setPicked(v.slice(-4))} />
        <p className="-mt-3 text-xs text-muted">Up to four sources.</p>
        <label className="grid gap-1"><span className="label">Period</span><select className="field" value={year} onChange={(e) => setYear(e.target.value === "all" || e.target.value === "custom" ? e.target.value : Number(e.target.value))}>{[2026, 2025, 2024, 2023].map((y) => <option key={y} value={y}>{y}</option>)}<option value="all">All time</option><option value="custom">Custom range…</option></select></label>
        {year === "custom" && <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1"><span className="label">From</span><input className="field" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
          <label className="grid gap-1"><span className="label">To</span><input className="field" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
          {!rangeOk && <p role="alert" className="col-span-2 text-sm text-danger">Pick a start date that is on or before the end date.</p>}
        </div>}
        <label className="grid gap-1"><span className="label">Title</span><input className="field" value={title} maxLength={60} onChange={(e) => setTitleEdit(e.target.value)} /><span className="text-xs text-muted">Printed on the artwork and used as the SVG title. Clear it for none.</span></label>
        <label className="grid gap-1"><span className="label">Aspect ratio</span><select className="field" value={ratio} onChange={(e) => setRatio(e.target.value as PrintRatio)}>{Object.keys(PRINT_RATIOS).map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className="grid gap-1"><span className="label">Pattern density: {density.toFixed(1)}×</span><input type="range" min={0.5} max={1.5} step={0.25} value={density} onChange={(e) => setDensity(Number(e.target.value))} /></label>
        <fieldset className="grid gap-2"><legend className="label mb-1">Colours</legend>
          <div className="flex flex-wrap gap-2">{Object.entries(PALETTES).map(([id, p]) => <button key={id} className="btn" onClick={() => { setPal(id as keyof typeof PALETTES); setColors([p.a, p.b, p.c, p.fg]); }}>{p.name}</button>)}</div>
          {colors.map((c, i) => <label key={i} className="flex items-center gap-2 text-sm"><input type="color" value={c} onChange={(e) => setColors(colors.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Colour ${i + 1}`} />Colour {i + 1}{i === 3 ? " (accents)" : ""}</label>)}
        </fieldset>
        <label className="grid gap-1"><span className="label">Background</span><select className="field" value={bgId} onChange={(e) => setBgId(e.target.value as BgId)}>{Object.entries(BG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="grid gap-1"><span className="label">PNG size (short side)</span><select className="field" value={size} onChange={(e) => setSize(Number(e.target.value) as (typeof SIZES)[number])}>{SIZES.map((s) => <option key={s} value={s}>{s}px{s === 3840 ? " (4K)" : ""}</option>)}</select></label>
        <div className="flex gap-2"><button className="btn btn-primary" onClick={downloadPng} disabled={!print.shapes.length}>Download PNG</button><button className="btn" onClick={downloadSvg} disabled={!print.shapes.length}>Download SVG</button></div>
        <p className="text-xs text-muted">The SVG holds only the shapes and your title: no names, dates or file details.</p>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </aside>
    </div>
  );
}
