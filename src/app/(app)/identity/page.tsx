"use client";
import { renderToStaticMarkup } from "react-dom/server";
import { useMemo, useState } from "react";
import { CARD_H, CARD_W, IdentityCard } from "@/components/IdentityCard";
import { SourceChecks, useOptions } from "@/components/SourcePick";
import { useRecap } from "@/components/wrapped/useRecap";
import { cardFor, crossIdentity, identities, MIN_EVENTS, PRIORITY } from "@/lib/identity";
import { lightCfg } from "@/lib/lore";
import { browserTz, PALETTES, type PaletteId, type PeriodSpec } from "@/lib/recap";
import { useStore } from "@/lib/store";

export default function IdentityPage() {
  const { ready } = useStore();
  const options = useOptions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [year, setYear] = useState<number | "all">(2026);
  const [pal, setPal] = useState<PaletteId>("signal");
  const [err, setErr] = useState("");
  const sources = picked ?? (options.real.length ? options.real.map((o) => o.key) : ["demo:spotify", "demo:github", "demo:netflix"]);
  const sourceKey = sources.join(",");
  const period: PeriodSpec = year === "all" ? { mode: "all" } : { mode: "year", year };
  const periodKey = JSON.stringify(period);
  const cfg = useMemo(() => (ready ? lightCfg(sourceKey.split(","), JSON.parse(periodKey) as PeriodSpec, browserTz()) : undefined), [ready, sourceKey, periodKey]);
  const data = useRecap(cfg);
  const live = data?.filter((s) => !s.stats.empty) ?? [];
  const cross = crossIdentity(live);
  const label = year === "all" ? "All time" : String(year);
  const p = PALETTES[pal];

  const png = async (name: string, markup: string) => {
    setErr("");
    try {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error("The card couldn't be rendered.")); img.src = url; });
      const c = document.createElement("canvas"); c.width = CARD_W * 2; c.height = CARD_H * 2;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (!blob) throw new Error("This browser couldn't create the image.");
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { setErr(e instanceof Error ? e.message : "Export failed."); }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-4xl font-bold tracking-tight">Lore Identity</h1>
      <p className="mt-2 max-w-2xl text-muted">A label for the pattern in each platform&apos;s data, from fixed rules you can read below. It describes how the numbers look, not who you are. With fewer than {MIN_EVENTS} events you get a neutral card instead.</p>
      <section className="mt-6 grid gap-4 rounded-2xl border border-line p-5">
        <SourceChecks options={options} value={sources} onChange={setPicked} />
        <div className="flex flex-wrap gap-4">
          <label className="grid gap-1"><span className="label">Period</span><select className="field" value={year} onChange={(e) => setYear(e.target.value === "all" ? "all" : Number(e.target.value))}>{[2026, 2025, 2024, 2023].map((y) => <option key={y} value={y}>{y}</option>)}<option value="all">All time</option></select></label>
          <label className="grid gap-1"><span className="label">Card theme</span><select className="field" value={pal} onChange={(e) => setPal(e.target.value as PaletteId)}>{Object.entries(PALETTES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></label>
        </div>
      </section>
      {!data && <p className="mt-6 text-muted" role="status">Working it out…</p>}
      {data && !live.length && <p className="mt-6 text-muted">No activity in this period for the chosen sources.</p>}
      {err && <p role="alert" className="mt-4 text-sm text-danger">{err}</p>}

      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        {live.map((s) => {
          const card = cardFor(s, cross?.earned ? cross : undefined)!;
          const list = [...identities(s), ...(cross ? [cross] : [])];
          return (
            <article key={s.key} aria-label={`${s.label} identity`}>
              <div className="overflow-hidden rounded-2xl border border-line"><IdentityCard card={card} p={p} period={label} /></div>
              <button className="btn mt-3" onClick={() => png(`lore-identity-${s.platform}-${card.id}.png`, renderToStaticMarkup(<IdentityCard card={card} p={p} period={label} />))}>Download card (PNG)</button>
              <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">How this was decided</summary>
                <p className="mt-1 text-muted">The first earned identity in this order is the headline: {PRIORITY.map((i) => list.find((x) => x.id === i)?.name.replace(/^The /, "")).filter(Boolean).join(" › ")}.</p>
                <ul className="mt-2 grid gap-1.5">{list.map((i) => <li key={i.id}><b>{i.earned ? "✓" : "✗"} {i.name}</b> <span className="text-muted">— {i.rule}. {i.evidence}.</span></li>)}</ul>
              </details>
            </article>
          );
        })}
      </div>
    </div>
  );
}
