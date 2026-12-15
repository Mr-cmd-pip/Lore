"use client";
import { useMemo, useState } from "react";
import { SourceChecks, useOptions } from "@/components/SourcePick";
import { useRecap } from "@/components/wrapped/useRecap";
import { lightCfg, loreprint } from "@/lib/lore";
import { browserTz, PALETTES } from "@/lib/recap";
import { useStore } from "@/lib/store";

const SIZES = [1080, 2160, 4320] as const;

export default function LoreprintPage() {
  const { ready } = useStore();
  const options = useOptions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [year, setYear] = useState(2026);
  const [bg, setBg] = useState<string>(PALETTES.signal.bg);
  const [colors, setColors] = useState<string[]>([PALETTES.signal.a, PALETTES.signal.b, PALETTES.signal.c, PALETTES.signal.fg]);
  const [size, setSize] = useState<(typeof SIZES)[number]>(2160);
  const [err, setErr] = useState("");
  const sources = picked ?? (options.real.length ? options.real.slice(0, 4).map((o) => o.key) : ["demo:spotify", "demo:github"]);
  const sourceKey = sources.join(",");
  const cfg = useMemo(() => (ready ? lightCfg(sourceKey.split(","), { mode: "year", year }, browserTz()) : undefined), [ready, sourceKey, year]);
  const data = useRecap(cfg);
  const shapes = useMemo(() => (data ? loreprint(data, colors, 1000) : []), [data, colors]);
  const demo = data?.some((s) => s.demo);

  const svg = (px: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="${bg}"/>${loreprint(data ?? [], colors, 1000).map((s) => `<path d="${s.d}" fill="${s.fill}" fill-opacity="${s.opacity}"/>`).join("")}</svg>`;
  const download = async () => {
    setErr("");
    try {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg(size)], { type: "image/svg+xml" }));
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error("render")); img.src = url; });
      const c = document.createElement("canvas"); c.width = c.height = size;
      c.getContext("2d")!.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (!blob) throw new Error("This size is too large for your browser's canvas. Try a smaller one.");
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `loreprint-${year}-${size}.png`; a.click();
    } catch (e) { setErr(e instanceof Error ? e.message : "Export failed."); }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Loreprint</h1>
        <p className="mt-2 max-w-xl text-muted">A generative print drawn from your numbers: a petal per month, a dot per hour, one ring per source. Same data, same print, every time. Nothing random.</p>
        <div className="mt-6 overflow-hidden rounded-2xl border border-line" style={{ background: bg }}>
          <svg viewBox="0 0 1000 1000" role="img" aria-label="Your Loreprint, a circular generative artwork of your activity" className="block w-full">
            {shapes.map((s, i) => <path key={i} d={s.d} fill={s.fill} fillOpacity={s.opacity} />)}
          </svg>
        </div>
        {demo && <p className="mt-2 text-sm text-muted">Showing synthetic demo data.</p>}
        {data && !shapes.length && <p className="mt-2 text-sm text-muted">No activity in {year} for these sources.</p>}
      </div>
      <aside className="grid content-start gap-5">
        <SourceChecks options={options} value={sources} onChange={(v) => setPicked(v.slice(-4))} />
        <p className="-mt-3 text-xs text-muted">Up to four sources, one ring each.</p>
        <label className="grid gap-1"><span className="label">Year</span><select className="field" value={year} onChange={(e) => setYear(Number(e.target.value))}>{[2026, 2025, 2024, 2023].map((y) => <option key={y}>{y}</option>)}</select></label>
        <fieldset className="grid gap-2"><legend className="label mb-1">Colours</legend>
          <div className="flex flex-wrap gap-2">{Object.entries(PALETTES).map(([id, p]) => <button key={id} className="btn" onClick={() => { setBg(p.bg); setColors([p.a, p.b, p.c, p.fg]); }}>{p.name}</button>)}</div>
          <label className="flex items-center gap-2 text-sm"><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} aria-label="Background colour" />Background</label>
          {colors.map((c, i) => <label key={i} className="flex items-center gap-2 text-sm"><input type="color" value={c} onChange={(e) => setColors(colors.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Ring ${i + 1} colour`} />Ring {i + 1}</label>)}
        </fieldset>
        <label className="grid gap-1"><span className="label">Download size</span><select className="field" value={size} onChange={(e) => setSize(Number(e.target.value) as (typeof SIZES)[number])}>{SIZES.map((s) => <option key={s} value={s}>{s} × {s}px</option>)}</select></label>
        <button className="btn btn-primary" onClick={download} disabled={!shapes.length}>Download PNG</button>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </aside>
    </div>
  );
}
