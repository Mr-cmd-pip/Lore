"use client";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildSlides, resolvePeriod, type RecapConfig, type SlideKind, type SourceData } from "@/lib/recap";
import { LevelCtx, MorphBackdrop } from "./motion";
import { SlideBody } from "./SlideView";
import { Stage } from "./slides";

// Only needed once someone opens Export: keeps jszip, html-to-image and the recorder out of the recap's first load.
const ExportStudio = dynamic(() => import("./ExportStudio").then((m) => m.ExportStudio), { ssr: false });

const DURATION = 7;

const slideVariants = {
  enter: (c: { axis: "x" | "y"; sign: number; level: string }) => (c.level === "off" ? { opacity: 0 } : { opacity: 0, [c.axis]: `${c.sign * 100}%` }),
  center: { opacity: 1, x: 0, y: 0 },
  exit: (c: { axis: "x" | "y"; sign: number; level: string }) => (c.level === "off" ? { opacity: 0 } : { opacity: 0, [c.axis]: `${-c.sign * 40}%` }),
};

/** `frozen` freezes the viewer on `initialIndex` with motion off: used for deterministic screenshots. */
export function Viewer({ cfg, sources, onClose, embedded = false, frozen = false, initialIndex = 0 }: { cfg: RecapConfig; sources: SourceData[]; onClose?: () => void; embedded?: boolean; frozen?: boolean; initialIndex?: number }) {
  const reduced = useReducedMotion();
  const level = reduced || frozen ? "off" : cfg.intensity;
  const { label: period } = resolvePeriod(cfg.period);
  const slides = useMemo(() => buildSlides(cfg, sources), [cfg, sources]);
  const live = useMemo(() => sources.filter((s) => !s.stats.empty), [sources]);
  const kinds = useMemo(() => new Set<SlideKind>(cfg.order.filter((k) => !cfg.hidden.includes(k))), [cfg]);

  const [index, setIndex] = useState(() => Math.max(0, Math.min(initialIndex, buildSlides(cfg, sources).length - 1)));
  const [nav, setNav] = useState({ axis: "x" as "x" | "y", sign: 1 });
  const [paused, setPaused] = useState(!!reduced || frozen); // reduced motion: manual advance, no auto-play
  const [exportOpen, setExportOpen] = useState(false);
  const progress = useMotionValue(0);
  const last = index === slides.length - 1;
  const root = useRef<HTMLDivElement>(null);

  const go = useCallback((to: number) => {
    setIndex((cur) => {
      const next = Math.max(0, Math.min(slides.length - 1, to));
      if (next === cur) return cur;
      const a = slides[cur], b = slides[next];
      const chapter = a.source !== b.source || ["intro", "overview", "summary"].includes(b.kind) || ["intro", "overview", "summary"].includes(a.kind);
      setNav({ axis: chapter ? "y" : "x", sign: next > cur ? 1 : -1 });
      progress.set(0);
      return next;
    });
  }, [slides, progress]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reacts to the OS setting changing while open
  useEffect(() => { if (reduced) setPaused(true); }, [reduced]);

  useEffect(() => {
    if (paused || last) return;
    const c = animate(progress, 1, { duration: DURATION * (1 - progress.get()), ease: "linear", onComplete: () => go(index + 1) });
    return () => c.stop();
  }, [paused, index, last, go, progress]);

  const replay = () => { setNav({ axis: "y", sign: -1 }); progress.set(0); setIndex(0); setPaused(false); };
  const key = useCallback((e: { key: string; preventDefault(): void }) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); go(index + 1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); go(index - 1); }
    else if (e.key === " ") { e.preventDefault(); setPaused((p) => !p); }
    else if (e.key === "r" || e.key === "R") replay();
    else if (e.key === "Escape") onClose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, index, onClose]);
  useEffect(() => {
    if (embedded) return;
    const h = (e: KeyboardEvent) => key(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [embedded, key]);

  // tap zones, hold-to-pause and swipe
  const down = useRef<{ x: number; y: number; t: number; held: boolean; timer?: ReturnType<typeof setTimeout>; wasPaused: boolean } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,a,summary,[data-ui]")) return;
    const d = { x: e.clientX, y: e.clientY, t: Date.now(), held: false, wasPaused: paused, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    d.timer = setTimeout(() => { d.held = true; setPaused(true); }, 220);
    down.current = d;
  };
  const onUp = (e: React.PointerEvent) => {
    const d = down.current; down.current = null;
    if (!d) return;
    clearTimeout(d.timer);
    if (d.held) { if (!d.wasPaused) setPaused(false); return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return go(index + (dx < 0 ? 1 : -1));
    if (Math.abs(dy) > 70) return go(index + (dy < 0 ? 1 : -1));
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    go(index + (e.clientX - r.left < r.width * 0.3 ? -1 : 1));
  };

  const slide = slides[index];
  const body = <SlideBody slide={slide} live={live} cfg={cfg} period={period} kinds={kinds} progress={progress} ratio={9 / 16} inset />;
  const demo = live.some((s) => s.demo);
  const dur = level === "off" ? 0.15 : level === "calm" ? 0.35 : 0.7;

  return (
    <LevelCtx.Provider value={level}>
      <div ref={root} className={embedded ? "relative flex h-full w-full items-center justify-center" : "fixed inset-0 z-50 flex items-center justify-center bg-black"}
        tabIndex={embedded ? 0 : undefined} onKeyDown={embedded ? key : undefined} role="region" aria-roledescription="carousel" aria-label={`Lore recap, ${period}`}>
        <Stage cfg={cfg} className={embedded ? "h-full" : "h-dvh sm:rounded-2xl"}
          style={{ aspectRatio: "9 / 16", maxWidth: "100%", touchAction: "pan-y" }}>
          <MorphBackdrop index={index} />
          <div className="absolute inset-0 select-none" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { if (down.current) { clearTimeout(down.current.timer); down.current = null; } }}>
            <AnimatePresence initial={false} custom={{ ...nav, level }}>
              <motion.div key={slide.id} className="absolute inset-0" custom={{ ...nav, level }} variants={slideVariants} initial="enter" animate="center" exit="exit" transition={{ duration: dur, ease: [0.76, 0, 0.24, 1] }} aria-live="polite">
                {body}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-[3cqw] text-[var(--rw-fg)]">
            <div className="flex gap-[0.6cqw]" role="progressbar" aria-valuemin={1} aria-valuemax={slides.length} aria-valuenow={index + 1} aria-label="Slide progress">
              {slides.map((s, i) => (
                <div key={s.id} className="h-[0.9cqw] min-h-[3px] flex-1 overflow-hidden rounded-full bg-current/25">
                  {i < index ? <div className="h-full w-full bg-current" /> : i === index ? <motion.div className="h-full origin-left bg-current" style={{ scaleX: last ? 1 : progress }} /> : null}
                </div>
              ))}
            </div>
            <div className="pointer-events-auto mt-[2.4cqw] flex items-center justify-between text-[3.2cqw] font-bold">
              <span className="flex items-center gap-[2cqw]">LORE{demo && <span className="rounded-full border-[0.3cqw] border-current px-[1.8cqw] py-[0.3cqw] text-[2.6cqw]">DEMO DATA</span>}</span>
              <span className="flex gap-[1.2cqw]">
                <Ctl label={paused ? "Play" : "Pause"} onClick={() => setPaused((p) => !p)}>{paused ? <path d="M6 4l14 8-14 8z" /> : <path d="M6 4h4v16H6zM14 4h4v16h-4z" />}</Ctl>
                <Ctl label="Replay from start" onClick={replay}><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" /></Ctl>
                {onClose && <Ctl label="Close" onClick={onClose}><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.4" fill="none" /></Ctl>}
              </span>
            </div>
          </div>

          {last && (
            <div data-ui className="absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-center gap-[1.6cqw] p-[3cqw] text-[3cqw] font-bold text-[var(--rw-fg)]">
              <button className="rounded-full border-[0.3cqw] border-current px-[4cqw] py-[1.6cqw]" onClick={() => { setPaused(true); setExportOpen(true); }}>Export…</button>
            </div>
          )}
        </Stage>

        {exportOpen && <ExportStudio cfg={cfg} slides={slides} live={live} period={period} kinds={kinds} startIndex={index} onClose={() => setExportOpen(false)} />}
      </div>
    </LevelCtx.Provider>
  );
}

function Ctl({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} onClick={onClick} className="grid size-[7cqw] min-h-8 min-w-8 place-items-center rounded-full bg-black/25 text-[var(--rw-fg)] backdrop-blur-sm">
      <svg viewBox="0 0 24 24" className="size-[55%]" fill="currentColor">{children}</svg>
    </button>
  );
}
