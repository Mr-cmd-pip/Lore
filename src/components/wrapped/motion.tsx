"use client";
import gsap from "gsap";
import { animate, motion, useTransform, type MotionValue, type Transition } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Intensity } from "@/lib/recap";
import { fmtNumber } from "@/lib/format";
import { backdropBlobs, BACKDROP_ALPHA } from "@/lib/backdrop";

/** full = everything; calm = shorter, no parallax/loops; off = no movement (also forced by prefers-reduced-motion). */
/** Set by ExportFrame for non-9:16 exports: the frame's pixel size. Slides compose natively from it (see Frame). Null in the viewer and in 9:16. */
export const FrameBoxCtx = createContext<{ w: number; h: number } | null>(null);
export const LevelCtx = createContext<Intensity>("full");
export const useLevel = () => useContext(LevelCtx);
const EASE = [0.16, 1, 0.3, 1] as const;

export function Words({ text, className = "", delay = 0 }: { text: string; className?: string; delay?: number }) {
  const level = useLevel();
  return (
    <span className={className} role="text" aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] align-bottom">
          <motion.span className="inline-block" initial={level === "off" ? false : { y: "115%" }} animate={{ y: 0 }}
            transition={{ delay: delay + i * (level === "calm" ? 0.03 : 0.07), duration: level === "calm" ? 0.4 : 0.8, ease: EASE }}>
            {w}&nbsp;
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Wraps a raw `transition` so it obeys the motion level: off = jump to the final state, calm = short and delay-trimmed. */
export function useTr() {
  const level = useLevel();
  return (t: Transition): Transition => (level === "off" ? { duration: 0, delay: 0 } : level === "calm" ? { ...t, delay: ((t as { delay?: number }).delay ?? 0) * 0.4, duration: Math.min((t as { duration?: number }).duration ?? 0.4, 0.4) } : t);
}

export function Rise({ children, delay = 0, className = "", style }: { children: ReactNode; delay?: number; className?: string; style?: React.CSSProperties }) {
  const level = useLevel();
  return (
    <motion.div className={className} style={style} initial={level === "off" ? false : { opacity: 0, y: level === "calm" ? 8 : 28 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: level === "calm" ? 0.35 : 0.7, ease: EASE }}>
      {children}
    </motion.div>
  );
}

export function Counter({ value, className = "", style, format = fmtNumber }: { value: number; className?: string; style?: React.CSSProperties; format?: (n: number) => string }) {
  const level = useLevel();
  const [n, setN] = useState(level === "off" ? value : 0);
  useEffect(() => {
    if (level === "off") return;
    const c = animate(0, value, { duration: level === "calm" ? 0.7 : 1.8, ease: EASE, onUpdate: (v) => setN(v) });
    return () => c.stop();
  }, [value, level]);
  return <span className={className} style={{ fontVariantNumeric: "tabular-nums", ...style }}>{format(level === "off" ? value : n)}</span>;
}

export type Variant = "rings" | "stripes" | "blocks" | "arcs";
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
const COLORS = ["var(--rw-a)", "var(--rw-b)", "var(--rw-c)"];

/** Generative geometry, seeded per slide. Two layers drift against each other as the slide progresses (parallax); GSAP spins the dashed rings. */
export function Pattern({ variant, seed, progress }: { variant: Variant; seed: string; progress: MotionValue<number> }) {
  const level = useLevel();
  const ref = useRef<SVGSVGElement>(null);
  const h = Math.abs(hash(seed));
  const cx = 10 + (h % 70), cy = 20 + ((h >> 3) % 120), rot = (h >> 5) % 360;
  const back = useTransform(progress, [0, 1], [0, level === "full" ? -7 : 0]);
  const front = useTransform(progress, [0, 1], [0, level === "full" ? 14 : 0]);

  useEffect(() => {
    if (level !== "full" || !ref.current) return;
    const ctx = gsap.context(() => {
      gsap.to(".spin-a", { rotation: 360, svgOrigin: `${cx} ${cy}`, duration: 70, repeat: -1, ease: "none" });
      gsap.to(".spin-b", { rotation: -360, svgOrigin: `${cx} ${cy}`, duration: 110, repeat: -1, ease: "none" });
    }, ref);
    return () => ctx.revert();
  }, [level, cx, cy]);

  return (
    <svg ref={ref} viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
      {variant === "rings" && (<>
        <motion.g style={{ y: back }}>
          {[58, 46, 34].map((r, i) => <circle key={r} className={i % 2 ? "spin-b" : "spin-a"} cx={cx} cy={cy} r={r} fill="none" stroke={COLORS[i]} strokeWidth={5} strokeDasharray={i === 1 ? "2 5" : "14 6"} opacity={0.5} />)}
        </motion.g>
        <motion.g style={{ y: front }}>
          <circle cx={cx} cy={cy} r={22} fill={COLORS[(h >> 2) % 3]} opacity={0.9} />
          <circle cx={cx} cy={cy} r={11} fill="var(--rw-bg)" />
        </motion.g>
      </>)}
      {variant === "stripes" && (
        <g transform={`rotate(${-25 + (rot % 50)} 45 80)`}>
          <motion.g style={{ y: back }}>
            {Array.from({ length: 9 }, (_, i) => <rect key={i} x={-60} y={-40 + i * 22} width={220} height={8 + ((h >> i) % 8)} fill={COLORS[i % 3]} />)}
          </motion.g>
          <motion.g style={{ y: front }}>
            <rect x={-60} y={20 + (h % 40)} width={220} height={2} fill="var(--rw-fg)" />
          </motion.g>
        </g>
      )}
      {variant === "blocks" && (<>
        <motion.g style={{ y: back }}>
          {Array.from({ length: 8 }, (_, i) => <rect key={i} x={45 - (6 + i * 5)} y={(h % 20) + i * 5} width={(6 + i * 5) * 2} height={4} rx={2} fill={COLORS[i % 3]} opacity={0.5} />)}
        </motion.g>
        <motion.g style={{ y: front }}>
          {Array.from({ length: 8 }, (_, i) => <rect key={i} x={45 - (6 + i * 5)} y={160 - (h % 20) - 44 + i * 5} width={(6 + i * 5) * 2} height={4} rx={2} fill={COLORS[(i + 1) % 3]} />)}
        </motion.g>
      </>)}
      {variant === "arcs" && (<>
        <motion.g style={{ y: back }}>
          {[70, 56, 42, 28].map((r, i) => <path key={r} d={`M ${cx - r} 175 A ${r} ${r} 0 0 1 ${cx + r} 175`} fill="none" stroke={COLORS[i % 3]} strokeWidth={7} opacity={0.55} />)}
        </motion.g>
        <motion.g style={{ y: front }}>
          {[70, 42].map((r, i) => <path key={r} d={`M ${cx + 45 - r} -15 A ${r} ${r} 0 0 0 ${cx + 45 + r} -15`} fill="none" stroke={COLORS[(i + 2) % 3]} strokeWidth={4} />)}
        </motion.g>
      </>)}
    </svg>
  );
}

/** A rectangle that morphs between circle and square (rx) and slowly turns. Static under reduced motion. */
export function MorphShape({ id, color }: { id: string; color: string }) {
  const level = useLevel();
  const ref = useRef<SVGRectElement>(null);
  const start = (Math.abs(hash(id)) % 2) * 50;
  useEffect(() => {
    if (level !== "full" || !ref.current) return;
    const tl = gsap.timeline({ repeat: -1, yoyo: true });
    tl.to(ref.current, { attr: { rx: 50 - start }, duration: 1.8, ease: "power2.inOut" });
    const spin = gsap.to(ref.current, { rotation: 90, svgOrigin: "50 50", duration: 3.6, ease: "none", repeat: -1, yoyo: true });
    return () => { tl.kill(); spin.kill(); };
  }, [level, start]);
  return <svg viewBox="0 0 100 100" className="size-full" aria-hidden><rect ref={ref} x="10" y="10" width="80" height="80" rx={start} fill={color} /></svg>;
}

/** Soft colour shapes behind the slides. They drift to a new arrangement on every slide change (static when motion is off). Geometry: lib/backdrop. */
export function MorphBackdrop({ index }: { index: number }) {
  const level = useLevel();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {backdropBlobs(index).map((b) => (
        <motion.div key={b.c} className="absolute" style={{ background: `radial-gradient(closest-side, ${COLORS[b.c]}, transparent)`, opacity: BACKDROP_ALPHA }}
          initial={false} animate={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
          transition={{ duration: level === "off" ? 0 : level === "calm" ? 0.8 : 1.8, ease: [0.76, 0, 0.24, 1] }} />
      ))}
    </div>
  );
}
