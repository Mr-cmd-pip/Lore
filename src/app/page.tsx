"use client";
import { useMotionValue, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useMemo, type CSSProperties } from "react";
import { Logo, ThemeToggle } from "@/components/ui";
import { LevelCtx, Pattern, Rise, Words } from "@/components/wrapped/motion";
import { Stage, SummaryCard } from "@/components/wrapped/slides";
import { Viewer } from "@/components/wrapped/Viewer";
import { PLATFORMS, SUPPORTED } from "@/lib/platforms";
import { demoConfig, demoSources, DEFAULT_ORDER } from "@/lib/recap";

const ALL = new Set(DEFAULT_ORDER);

export default function Landing() {
  const reduced = useReducedMotion();
  const level = reduced ? "off" : "full";
  const progress = useMotionValue(0.5);
  // Palette only restyles; the analysed data is identical, so analyse the three demo sources once (it ran 10 times, ~1 s of main-thread work on a mid-range phone).
  const demo = useMemo(() => demoSources(demoConfig()), []);
  const sample = useMemo(() => ({ cfg: demoConfig(["demo:spotify"]), sources: demo.filter((x) => x.key === "demo:spotify") }), [demo]);
  const cards = useMemo(() => (["signal", "paper", "ultraviolet"] as const).map((p) => ({ cfg: demoConfig(undefined, p), sources: demo })), [demo]);

  return (
    <LevelCtx.Provider value={level}>
      <div className="min-h-dvh">
        <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 md:px-10">
          <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight"><Logo className="size-6" />Lore</Link>
          <nav className="flex items-center gap-1 text-sm font-medium" aria-label="Main">
            <a href="#sample" className="hidden rounded-lg px-3 py-2 hover:bg-raise sm:block">Sample</a>
            <a href="#privacy" className="hidden rounded-lg px-3 py-2 hover:bg-raise sm:block">Privacy</a>
            <ThemeToggle />
            <Link href="/dashboard" className="btn ml-1">Open app</Link>
          </nav>
        </header>

        <section className="relative flex min-h-[100dvh] items-end overflow-hidden px-5 pb-16 pt-28 md:px-10"
          style={{ "--rw-bg": "var(--bg)", "--rw-fg": "var(--fg)", "--rw-a": "var(--accent)", "--rw-b": "#ff4fa3", "--rw-c": "#6c5cff" } as CSSProperties}>
          <div className="absolute inset-y-0 right-0 w-full opacity-50 md:w-3/5"><Pattern variant="rings" seed="hero" progress={progress} /></div>
          <div className="relative z-10 max-w-5xl">
            <Rise className="mb-6 flex items-center gap-3 text-base font-medium text-muted"><Logo className="size-5 text-accent" />Every moment adds to your story.</Rise>
            <h1><Words className="display hero-title block text-[clamp(3.5rem,11vw,10rem)]" text="Your year, as lore." delay={0.1} /></h1>
            <Rise delay={0.9} className="mt-10 max-w-xl text-lg text-muted md:text-xl">Turn the Spotify, Discord and GitHub data you already own into a recap worth sharing. Counted from your files, parsed on your device, never invented.</Rise>
            <Rise delay={1.1} className="mt-8 flex flex-wrap gap-3">
              <Link href="/wrapped/demo" className="btn btn-primary h-12 px-6 text-base">Watch the demo recap</Link>
              <Link href="/import" className="btn h-12 px-6 text-base">Import your data</Link>
            </Rise>
          </div>
        </section>

        <section id="sample" className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-24 md:grid-cols-[1fr_auto] md:px-10">
          <div>
            <h2 className="display text-[clamp(2.5rem,6vw,5rem)]">Try it. Tap, swipe, or use the arrow keys.</h2>
            <p className="mt-6 max-w-lg text-muted">This is a real recap built by the same engine that handles your files, running on a clearly labeled <b className="text-fg">synthetic demo dataset</b> (fictional artists, deterministic numbers). Hold to pause. Space pauses, R replays.</p>
            <ul className="mt-6 grid gap-2 text-sm text-muted"><li>→ Numbers are calculated: totals, peaks, streaks, month by month.</li><li>→ Archetypes come from published threshold rules, not a model.</li><li>→ Honors your system&apos;s reduced-motion setting.</li></ul>
          </div>
          <div className="mx-auto h-[min(76dvh,680px)] w-[min(86vw,383px)] overflow-hidden rounded-[2rem] border-4 border-line shadow-2xl" aria-label="Interactive sample recap">
            <Viewer cfg={sample.cfg} sources={sample.sources} embedded />
          </div>
        </section>

        <section className="border-y border-line px-5 py-20 md:px-10" aria-labelledby="plat">
          <div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-2">
            <div>
              <h2 id="plat" className="display text-[clamp(2rem,4.5vw,3.5rem)]">Three platforms, done properly.</h2>
              <ul className="mt-8 divide-y divide-line border-y border-line">
                {SUPPORTED.map((p) => (
                  <li key={p} className="py-4"><div className="flex items-center gap-3 text-lg font-bold"><span className="size-3 rounded-full" style={{ background: PLATFORMS[p].accent }} />{PLATFORMS[p].label}</div><p className="mt-1 text-sm text-muted">{PLATFORMS[p].source}</p></li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-muted">Anything else with a date column can be brought in as a CSV with manual column mapping. New platforms plug into the parser registry without touching analytics or the slide engine.</p>
            </div>
            <div>
              <h2 className="display text-[clamp(2rem,4.5vw,3.5rem)]">How import works</h2>
              <ol className="mt-8 grid gap-6">
                {[["Drop your export", "ZIP, JSON or CSV. Lore detects the platform from the file's structure, not its name."], ["Review the preview", "See record counts, date range, duplicates already imported, and exactly what will be stored."], ["Build the story", "Pick a period, a look and the statistics to include. Export PNG cards or a PDF."]].map(([t, d], i) => (
                  <li key={t} className="flex gap-4"><span className="display text-5xl text-accent">{i + 1}</span><div><div className="font-bold">{t}</div><p className="text-sm text-muted">{d}</p></div></li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-24 md:px-10" aria-labelledby="ex">
          <h2 id="ex" className="display text-[clamp(2rem,4.5vw,3.5rem)]">The cards you take with you.</h2>
          <p className="mt-3 text-sm text-muted">Demo data. Export as 9:16 story, 1:1 square, 16:9 landscape or PDF.</p>
          <div className="mt-10 flex flex-wrap items-start gap-6">
            {cards.map((c) => (
              <Stage key={c.cfg.palette} cfg={c.cfg} className="rounded-2xl border border-line" style={{ width: 240, height: 427 }}>
                <SummaryCard sources={c.sources} cfg={c.cfg} period="2026" kinds={ALL} ratio={9 / 16} animated={false} />
              </Stage>
            ))}
          </div>
        </section>

        <section id="privacy" className="border-t border-line px-5 py-20 md:px-10" aria-labelledby="pv">
          <div className="mx-auto max-w-6xl">
            <h2 id="pv" className="display text-[clamp(2rem,4.5vw,3.5rem)]">Private by construction.</h2>
            <ul className="mt-8 grid gap-x-12 gap-y-4 md:grid-cols-2">
              {["Files are parsed in your browser and stored in its local database. There's no server copy.", "No sign-in, no passwords or tokens requested, ever. GitHub public events are fetched directly from GitHub.", "ZIPs are checked before extraction: entry count, size limits and unsafe paths are all rejected.", "Discord message text is never read, and DM names are never stored.", "Narratives come from deterministic rules over your calculated numbers. No AI service sees your data.", "Delete any dataset, set automatic expiry, or erase everything from Settings."].map((t) => (
                <li key={t} className="border-t border-line pt-3 text-muted">{t}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="px-5 py-24 text-center md:px-10">
          <h2 className="display mx-auto max-w-4xl text-[clamp(2.5rem,7vw,6rem)]">Your year, as lore.</h2>
          <Link href="/import" className="btn btn-primary mt-10 h-12 px-8 text-base">Import your data</Link>
        </section>
        <footer className="border-t border-line px-5 py-6 text-center text-sm text-muted md:px-10">
          <Link href="/privacy" className="underline">Privacy</Link> · <Link href="/terms" className="underline">Terms</Link> · Raw data never leaves your device unless you choose to share derived stats.
        </footer>
      </div>
    </LevelCtx.Provider>
  );
}
