"use client";
import { arc, area, curveMonotoneX, line } from "d3";
import { motion, type MotionValue } from "motion/react";
import { Children, isValidElement, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ARCHETYPE_RULES } from "@/lib/analytics";
import { fmtDay, fmtKm, fmtMetres, fmtMiles, fmtMonth, fmtNumber, fmtShort, pct, statNumber } from "@/lib/format";
import { highlights } from "@/lib/highlights";
import { PALETTES, type RecapConfig, type SlideKind, type SourceData } from "@/lib/recap";
import { PLATFORMS } from "@/lib/platforms";
import type { PlatformId } from "@/lib/types";
import { hasMotif, Motif } from "./motifs";
import { ArchetypeMark } from "./ArchetypeMark";
import { Counter, FrameBoxCtx, Pattern, Rise, useLevel, useTr, Words, type Variant } from "./motion";

export function Stage({ cfg, children, className = "", style }: { cfg: RecapConfig; children: ReactNode; className?: string; style?: CSSProperties }) {
  const p = PALETTES[cfg.palette];
  const font = cfg.font === "editorial" ? "var(--font-editorial), Georgia, serif" : cfg.font === "mono" ? "var(--font-mono), monospace" : "var(--font-grotesk), system-ui, sans-serif";
  return (
    <div className={`stage ${className}`} style={{ "--rw-bg": p.bg, "--rw-fg": p.fg, "--rw-a": p.a, "--rw-b": p.b, "--rw-c": p.c, "--rw-font": font, ...style } as CSSProperties}>
      {children}
    </div>
  );
}

export interface SlideProps { s: SourceData; all: SourceData[]; cfg: RecapConfig; period: string; progress: MotionValue<number> }

const VERB: Record<string, string> = { spotify: "minutes listened", discord: "messages sent", github: "public GitHub events", netflix: "minutes watched", chatgpt: "prompts sent", youtube: "videos watched", letterboxd: "films logged", strava: "minutes active" };
const verb = (s: SourceData) => VERB[s.platform] ?? s.unit.noun;
const INTRO: Record<string, { line: string; pattern: Variant }> = {
  spotify: { line: "Press play on the year.", pattern: "rings" },
  discord: { line: "Everything you said, counted.", pattern: "blocks" },
  github: { line: "Your commit history, rewound.", pattern: "stripes" },
  netflix: { line: "The credits are rolling.", pattern: "stripes" },
  chatgpt: { line: "Every question you asked.", pattern: "blocks" },
  youtube: { line: "Every video you pressed play on.", pattern: "arcs" },
  letterboxd: { line: "A year in frames.", pattern: "arcs" },
  strava: { line: "Every minute you moved.", pattern: "arcs" },
};
const PATTERN: Record<string, Variant> = {
  distance: "arcs", elevation: "stripes", types: "blocks", intro: "rings", total: "stripes", peak: "arcs", top: "blocks", streak: "arcs", discover: "rings", evolution: "stripes", archetype: "rings", milestones: "blocks", overview: "blocks" };

/** Content-heavy slides get a quiet backdrop so type always wins. */
const STRENGTH: Record<string, number> = { intro: 1, total: 0.4, archetype: 0.55 };

export function Frame({ kind, seed, cfg, progress, children, pattern, motif }: { kind: string; seed: string; cfg: RecapConfig; progress: MotionValue<number>; children: ReactNode; pattern?: Variant; /** platform whose signature composition replaces the generic pattern */ motif?: PlatformId }) {
  const box = useContext(FrameBoxCtx);
  const art = cfg.pattern !== "none" && (
    <div className="absolute inset-0" style={{ opacity: STRENGTH[kind] ?? 0.28 }}>
      {cfg.pattern === "auto" && motif && hasMotif(motif) ? <Motif platform={motif} seed={seed} progress={progress} /> : <Pattern variant={cfg.pattern === "auto" ? pattern ?? PATTERN[kind] ?? "rings" : (cfg.pattern as Variant)} seed={seed} progress={progress} />}
    </div>
  );
  if (!box) {
    return (
      <div className="absolute inset-0">
        {art}
        <div className="relative z-10 flex size-full flex-col p-[8cqw] pt-[18cqw] text-[var(--rw-fg)]">{children}</div>
      </div>
    );
  }
  return <NativeFrame kind={kind} box={box} art={art}>{children}</NativeFrame>;
}

/** Leading kicker/label/title elements that form a slide's header, or null if the slide doesn't start with one. */
function splitHead(children: ReactNode): { head: ReactNode[]; body: ReactNode[] } | null {
  const kids = Children.toArray(children);
  let n = 0, title = false;
  while (n < 3 && n < kids.length) {
    const c = kids[n];
    if (!isValidElement(c)) break;
    if (c.type === Words) { n++; title = true; break; }
    if (c.type === Kicker || c.type === Rise) { n++; continue; }
    break;
  }
  return n >= 2 || title ? { head: kids.slice(0, n), body: kids.slice(n) } : null;
}

/** Height ÷ width of each slide body once its header is removed (how tall the content really is at its design width). Tuned by qa/ratios.mjs; unknown kinds use 1.45. */
const BODY_ASPECT: Record<string, number> = { top: 0.95, highlights: 1.2, streak: 1.0, peak: 1.0, discover: 1.3, evolution: 0.95, calendar: 0.75, milestones: 1.0, distance: 1.0, elevation: 1.0, types: 1.0, chapter: 1.4, overview: 1.2 };

/**
 * Native composition for 1:1, 4:5 and 16:9. Art runs full-bleed. A slide with a header gets it set large beside (1:1, 16:9) or above (4:5)
 * its content, and the content is laid out as a column sized to the frame's height; both panes size their type from their own width
 * (container units), so nothing is stretched. Slides without a header keep one content column over the full-bleed art.
 */
function NativeFrame({ kind, box, art, children }: { kind: string; box: { w: number; h: number }; art: ReactNode; children: ReactNode }) {
  const { w, h } = box;
  const sp = splitHead(children);
  const text = "text-[var(--rw-fg)]";
  if (!sp) {
    const cardW = Math.min(w * 0.92, (h * 9) / 16);
    return (
      <div className="absolute inset-0">
        {art}
        <div className={`absolute top-0 z-10 ${text}`} style={{ left: (w - cardW) / 2, width: cardW, height: h, containerType: "size" }}>
          <div className="flex size-full flex-col p-[8cqw] pt-[18cqw]">{children}</div>
        </div>
      </div>
    );
  }
  const aspect = BODY_ASPECT[kind] ?? 1.45, side = w / h >= 1.5, pad = w * 0.06;
  const headW = side ? w * 0.36 : w - 2 * pad;
  const bodyW = side ? Math.min(w - 2 * pad - headW - w * 0.04, (h * 0.9) / aspect) : Math.min(headW, (h - 2 * h * 0.06 - headW * (sp.head.length === 1 ? 0.12 : sp.head.length === 2 ? 0.25 : 0.4) - h * 0.03) / aspect);
  const bodyBox = <div className="flex flex-col" style={{ width: bodyW, height: bodyW * aspect, containerType: "size", padding: `${bodyW * 0.02}px` }}>{sp.body}</div>;
  return (
    <div className="absolute inset-0">
      {art}
      {side ? (
        <div className={`absolute inset-0 z-10 flex items-center justify-between ${text}`} style={{ padding: `0 ${pad}px` }}>
          <div style={{ width: headW, containerType: "inline-size" }}>{sp.head}</div>
          {bodyBox}
        </div>
      ) : (
        <div className={`absolute inset-0 z-10 flex flex-col items-center ${text}`} style={{ padding: `${h * 0.06}px ${pad}px` }}>
          <div style={{ width: headW, containerType: "inline-size" }}>{sp.head}</div>
          <div className="mt-auto">{bodyBox}</div>
        </div>
      )}
    </div>
  );
}

const Kicker = ({ s, period, delay = 0 }: { s: SourceData; period: string; delay?: number }) => (
  <Rise delay={delay} className="flex items-center gap-[2cqw] text-[3.8cqw] font-semibold">
    <span className="inline-block size-[3cqw] rounded-full" style={{ background: s.accent }} />
    {s.label} · {period}
  </Rise>
);
const Chevrons = ({ size = "4cqw" }: { size?: string }) => (
  <svg viewBox="0 0 24 14" style={{ width: size, height: `calc(${size} * .58)` }} fill="currentColor" aria-hidden><path d="M12 0v14L0 7zM24 0v14L12 7z" /></svg>
);
const fit = (len: number, max: number, width = 84) => Math.min(max, width / (len * 0.58));

/** Eased 0→1 value for charts that draw themselves in (instant when motion is off). */
function useGrow(ms = 1400) {
  const level = useLevel();
  const [t, setT] = useState(level === "off" ? 1 : 0);
  useEffect(() => {
    if (level === "off") return;
    let raf = 0; const t0 = performance.now(); const d = level === "calm" ? ms / 2 : ms;
    const tick = (n: number) => { const x = Math.min(1, (n - t0) / d); setT(1 - Math.pow(1 - x, 4)); if (x < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [level, ms]);
  return level === "off" ? 1 : t;
}

export function IntroSlide({ all, cfg, period, progress }: Omit<SlideProps, "s">) {
  const multi = all.length > 1;
  return (
    <Frame kind="intro" seed="intro" cfg={cfg} progress={progress} pattern={multi ? undefined : INTRO[all[0].platform]?.pattern} motif={multi ? undefined : all[0].platform}>
      <div className="absolute inset-x-0 bottom-0 h-[62%]" aria-hidden style={{ background: "linear-gradient(to top, var(--rw-bg) 8%, color-mix(in srgb, var(--rw-bg) 70%, transparent) 55%, transparent)" }} />
      <div className="relative mt-auto">
        <Rise className="mb-[4cqw] flex items-center gap-[2cqw] text-[4cqw] font-bold"><Chevrons size="5cqw" /> LORE · {period}</Rise>
        <Words className="display block text-[17cqw]" text={multi ? "Your digital life, as lore." : `Your ${all[0].platform === "custom" ? all[0].label : PLATFORMS[all[0].platform].label}, as lore.`} delay={0.2} />
        <Rise delay={1} className="mt-[5cqw] max-w-[72cqw] text-[4.2cqw] leading-snug opacity-80">{!multi && INTRO[all[0].platform] ? `${INTRO[all[0].platform].line} ` : ""}Every number ahead is counted from your own data. Nothing is estimated.</Rise>
      </div>
    </Frame>
  );
}

export function TotalSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const { n } = statNumber(s.stats.total, s.unit);
  const size = fit(fmtNumber(n).length, 26);
  const echo = (o: number, side: number) => (
    <motion.div aria-hidden initial={{ x: side * 40, opacity: 0 }} animate={{ x: 0, opacity: o }} transition={tr({ delay: 0.3, duration: 0.9 })} className="display whitespace-nowrap"
      style={{ fontSize: `${size}cqw`, color: "transparent", WebkitTextStroke: "0.4cqw var(--rw-fg)" }}>{fmtNumber(n)}</motion.div>
  );
  const prev = s.stats.previous?.pctChange;
  return (
    <Frame kind="total" seed={s.key + "t"} cfg={cfg} progress={progress} motif={s.platform}>
      <Kicker s={s} period={period} />
      <div className="my-auto">
        {echo(0.35, -1)}{echo(0.6, 1)}
        <Counter value={n} className="display block whitespace-nowrap" style={{ fontSize: `${size}cqw`, color: "var(--rw-a)" }} format={fmtNumber} />
        {echo(0.6, -1)}{echo(0.35, 1)}
      </div>
      <Rise delay={0.5} className="text-[7cqw] font-bold leading-none">{verb(s)}</Rise>
      <Rise delay={0.7} className="mt-[3cqw] text-[4cqw] opacity-80">
        across {fmtNumber(s.stats.activeDays)} active days{prev != null ? ` · ${prev >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(prev))}% vs the period before` : ""}
      </Rise>
    </Frame>
  );
}

const DOW = ["M", "T", "W", "T", "F", "S", "S"];
export function PeakSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const st = s.stats;
  const wd = [1, 2, 3, 4, 5, 6, 0].map((i) => st.weekdays[i]);
  const max = Math.max(...wd, 1);
  return (
    <Frame kind="peak" seed={s.key + "p"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Rise delay={0.1} className="mt-[10cqw] text-[5cqw] font-semibold">Your biggest day was</Rise>
      <Words className={`display block ${fmtDay(st.peakDay!.day).length > 9 ? "text-[13cqw]" : "text-[19cqw]"}`} text={fmtDay(st.peakDay!.day)} delay={0.25} />
      <Rise delay={0.8} className="mt-[3cqw] text-[8cqw] font-bold" style={{ color: "var(--rw-a)" }}>{fmtShort(st.peakDay!.value, s.unit)}</Rise>
      <div className="mt-auto flex h-[24cqw] items-end gap-[2cqw]" aria-label="Activity by weekday">
        {wd.map((v, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center gap-[1cqw]">
            <div className="flex min-h-0 w-full flex-1 items-end">
              <motion.div className="w-full rounded-t-[1cqw]" style={{ background: v === max ? "var(--rw-a)" : "var(--rw-fg)", opacity: v === max ? 1 : 0.35 }}
                initial={{ height: 0 }} animate={{ height: `${Math.max(4, (v / max) * 100)}%` }} transition={tr({ delay: 0.5 + i * 0.05, duration: 0.8 })} />
            </div>
            <span className="text-[3cqw] font-semibold">{DOW[i]}</span>
          </div>
        ))}
      </div>
      <Rise delay={1} className="mt-[4cqw] text-[3.6cqw] opacity-80">
        Busiest week began {fmtDay(st.peakWeek!.start)} · busiest month {fmtMonth(st.peakMonth!.month)}
      </Rise>
    </Frame>
  );
}

export function TopSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const final = s.stats.topEntities;
  const level = useLevel();
  // the list first appears in reverse and then re-sorts into place, so the ranking is seen to resolve
  const [settled, setSettled] = useState(level === "off");
  useEffect(() => { if (level === "off") return; const t = setTimeout(() => setSettled(true), level === "calm" ? 600 : 1300); return () => clearTimeout(t); }, [level]);
  const rows = settled ? final : [...final].reverse();
  const top = rows[0]?.value || 1;
  return (
    <Frame kind="top" seed={s.key + "o"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[12cqw]" text={`Your top ${PLATFORMS[s.platform].entityNoun}`} delay={0.1} />
      <ol className="mt-[6cqw] flex flex-col gap-[3.2cqw]">
        {rows.map((r, i) => (
          <motion.li key={r.name} layout="position" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={tr({ delay: settled ? 0 : 0.3 + i * 0.1, duration: 0.7, layout: { duration: 0.9, ease: [0.76, 0, 0.24, 1] } })}>
            <div className="flex items-baseline gap-[3cqw]">
              <span className="display w-[9cqw] text-[8cqw]" style={{ color: "var(--rw-a)" }}>{final.indexOf(r) + 1}</span>
              <span className={`min-w-0 flex-1 truncate font-bold ${final.indexOf(r) === 0 ? "text-[7.5cqw]" : "text-[5cqw]"}`}>{r.name}</span>
              <Counter value={r.value} className="shrink-0 text-[3.4cqw] opacity-75" format={(n) => fmtShort(n, s.unit)} />
            </div>
            <motion.div className="ml-[12cqw] mt-[1cqw] h-[1.2cqw] origin-left rounded-full" style={{ background: s.accent }} initial={{ scaleX: 0 }} animate={{ scaleX: r.value / top }} transition={tr({ delay: 0.6, duration: 0.9 })} />
          </motion.li>
        ))}
      </ol>
      <Rise delay={1.2} className="mt-auto text-[3.4cqw] opacity-80">
        {s.stats.topItems[0] && s.platform !== "chatgpt" ? `Top ${PLATFORMS[s.platform].itemNoun.replace(/s$/, "")}: ${s.stats.topItems[0].name}${s.stats.topItems[0].sub ? ` — ${s.stats.topItems[0].sub}` : ""} · ` : ""}{fmtNumber(s.stats.distinctEntities)} {PLATFORMS[s.platform].entityNoun} in total
      </Rise>
    </Frame>
  );
}

export function HighlightsSlide({ s, cfg, period, progress }: SlideProps) {
  const secs = highlights(s);
  // estimated height in cqw at full size; shrink the type when a platform has many sections so nothing leaves the slide
  const need = secs.reduce((a, sec) => a + 5 + sec.rows.length * 10.5 + (sec.note ? 6 : 0) + 5.5, 0);
  const k = Math.min(1, 118 / need);
  return (
    <Frame kind="highlights" seed={s.key + "h"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[12cqw]" text="The details" delay={0.1} />
      <div className="mt-[7cqw] flex flex-col" style={{ gap: `${5.5 * k}cqw` }}>
        {secs.map((sec, i) => (
          <Rise key={sec.title} delay={0.4 + i * 0.18}>
            <div className="font-semibold uppercase tracking-widest opacity-70" style={{ fontSize: `${Math.max(3.2, 3.4 * k)}cqw` }}>{sec.title}</div>
            {sec.rows.map((r) => (
              <div key={r.k} className="mt-[1cqw] flex items-baseline justify-between gap-[3cqw] border-b border-current/20 pb-[1cqw]">
                <span className="min-w-0 truncate font-bold" style={{ fontSize: `${Math.max(3.8, 5 * k)}cqw` }}>{r.k}</span>
                <span className="shrink-0" style={{ color: "var(--rw-a)", fontSize: `${Math.max(3.4, 4.2 * k)}cqw` }}>{r.v}</span>
              </div>
            ))}
            {sec.note && <div className="mt-[1.2cqw] leading-snug opacity-75" style={{ fontSize: `${Math.max(3.2, 3.4 * k)}cqw` }}>{sec.note}</div>}
          </Rise>
        ))}
      </div>
    </Frame>
  );
}

export function StreakSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const st = s.stats.longestStreak;
  const n = Math.min(st.length, 30);
  const pts = Array.from({ length: n }, (_, i) => [4 + (92 * i) / Math.max(1, n - 1), 22 + Math.sin(i * 0.8) * 12] as [number, number]);
  const d = line().curve(curveMonotoneX)(pts) ?? "";
  const fmt = (k: string) => fmtDay(k, { month: "short", day: "numeric", year: "numeric" });
  return (
    <Frame kind="streak" seed={s.key + "s"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Rise delay={0.1} className="mt-[10cqw] text-[5cqw] font-semibold">Your longest streak</Rise>
      <div className="flex items-baseline gap-[3cqw]">
        <Counter value={st.length} className="display text-[34cqw]" />
        <span className="text-[8cqw] font-bold">{st.length === 1 ? "day" : "days"}</span>
      </div>
      <svg viewBox="0 0 100 44" className="mt-[6cqw] w-full" aria-hidden>
        <motion.path d={d} fill="none" stroke="var(--rw-a)" strokeWidth={1.6} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={tr({ duration: 2, ease: "easeInOut", delay: 0.3 })} />
        {pts.map(([x, y], i) => <motion.circle key={i} cx={x} cy={y} r={1.3} fill="var(--rw-fg)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={tr({ delay: 0.3 + (2 * i) / n })} />)}
      </svg>
      <Rise delay={1} className="mt-auto text-[4cqw] opacity-85">{st.start && st.end ? `${fmt(st.start)} → ${fmt(st.end)}` : ""}{st.length > 30 ? " · first 30 days drawn" : ""}</Rise>
    </Frame>
  );
}

export function DiscoverSlide({ s, cfg, period, progress }: SlideProps) {
  const t = useGrow();
  const h = s.stats.hours;
  const max = Math.max(...h, 1);
  const a = arc();
  return (
    <Frame kind="discover" seed={s.key + "d"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[12cqw]" text="When you show up" delay={0.1} />
      <svg viewBox="0 0 100 100" className="mx-auto my-[4cqw] w-[78cqw]" role="img" aria-label="Activity by hour of day">
        <g transform="translate(50 50)">
          {h.map((v, i) => {
            const a0 = (i / 24) * Math.PI * 2 + 0.02, a1 = ((i + 1) / 24) * Math.PI * 2 - 0.02;
            return <path key={i} d={a({ innerRadius: 14, outerRadius: 14 + 32 * (v / max) * t + 1, startAngle: a0, endAngle: a1 }) ?? ""} fill={v === max ? "var(--rw-a)" : "var(--rw-fg)"} opacity={v === max ? 1 : 0.4} />;
          })}
          <text textAnchor="middle" y="1.5" fontSize="5" fill="var(--rw-fg)" fontWeight="700">24h</text>
          {[0, 6, 12, 18].map((hh) => <text key={hh} x={Math.sin((hh / 24) * Math.PI * 2) * 49} y={-Math.cos((hh / 24) * Math.PI * 2) * 49 + 1.5} textAnchor="middle" fontSize="3.4" fill="var(--rw-fg)">{String(hh).padStart(2, "0")}</text>)}
        </g>
      </svg>
      <ul className="mt-auto flex flex-col gap-[2cqw] text-[4cqw] font-medium">
        {s.stats.insights.slice(0, 3).map((x, i) => <Rise key={i} delay={0.6 + i * 0.15} className="border-t border-current/30 pt-[2cqw]">{x}</Rise>)}
      </ul>
    </Frame>
  );
}

export function EvolutionSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const m = s.stats.monthly;
  const max = Math.max(...m.map((x) => x.value), 1);
  const x = (i: number) => 4 + (92 * i) / Math.max(1, m.length - 1);
  const y = (v: number) => 52 - (v / max) * 44;
  const pts = m.map((q, i) => [x(i), y(q.value)] as [number, number]);
  const d = pts.length > 1 ? line().curve(curveMonotoneX)(pts) ?? "" : "";
  const peak = m.findIndex((q) => q.month === s.stats.peakMonth!.month);
  return (
    <Frame kind="evolution" seed={s.key + "e"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[12cqw]" text="How it unfolded" delay={0.1} />
      <svg viewBox="0 0 100 64" className="mt-[10cqw] w-full" role="img" aria-label="Activity by month">
        {pts.length > 1 && <motion.path d={area<[number, number]>().x((q) => q[0]).y0(56).y1((q) => q[1]).curve(curveMonotoneX)(pts) ?? ""} fill="var(--rw-a)" initial={{ opacity: 0 }} animate={{ opacity: 0.22 }} transition={tr({ delay: 1.2, duration: 0.8 })} />}
        {pts.length > 1 && <motion.path d={d} fill="none" stroke="var(--rw-a)" strokeWidth={1.4} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={tr({ duration: 1.8, ease: "easeInOut", delay: 0.3 })} />}
        {pts.length === 1 && <rect x={46} y={y(m[0].value)} width={8} height={56 - y(m[0].value)} fill="var(--rw-a)" />}
        <motion.circle cx={x(peak)} cy={y(m[peak].value)} r={2.2} fill="var(--rw-fg)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={tr({ delay: 1.8 })} style={{ transformOrigin: `${x(peak)}px ${y(m[peak].value)}px` }} />
        {m.map((q, i) => (m.length <= 12 || q.month.endsWith("-01")) && <text key={q.month} x={x(i)} y={62} textAnchor="middle" fontSize="3" fill="var(--rw-fg)" opacity={0.8}>{m.length <= 12 ? fmtMonth(q.month).slice(0, 1) : q.month.slice(0, 4)}</text>)}
      </svg>
      <Rise delay={1.6} className="mt-auto text-[4.4cqw] font-medium">
        Peak: {fmtMonth(s.stats.peakMonth!.month)} with {fmtShort(s.stats.peakMonth!.value, s.unit)}.{s.stats.partialMonth ? ` ${fmtMonth(s.stats.partialMonth)} is still in progress.` : ""}
        {s.stats.previous?.pctChange != null ? ` Overall ${s.stats.previous.pctChange >= 0 ? "up" : "down"} ${Math.abs(Math.round(s.stats.previous.pctChange))}% on the period before.` : ""}
      </Rise>
    </Frame>
  );
}

export function ArchetypeSlide({ s, cfg, period, progress }: SlideProps) {
  const a = s.stats.archetype;
  return (
    <Frame kind="archetype" seed={s.key + "a"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <div className="mx-auto mt-[8cqw] size-[42cqw]"><ArchetypeMark id={a.id} /></div>
      <Rise delay={0.2} className="mt-[6cqw] text-[4.6cqw] font-semibold">Your archetype</Rise>
      <Words className="display block text-[16cqw]" text={a.name} delay={0.3} />
      <Rise delay={0.9} className="mt-[3cqw] text-[4.2cqw] leading-snug">{a.why}</Rise>
      <details data-ui data-noexport className="mt-auto text-[3cqw] opacity-85">
        <summary className="cursor-pointer font-semibold">How archetypes are decided</summary>
        <ol className="mt-[1.5cqw] list-decimal pl-[5cqw]">{ARCHETYPE_RULES.map((r) => <li key={r.id} style={{ fontWeight: r.id === a.id ? 800 : 400 }}>{r.name}: {r.rule}</li>)}</ol>
      </details>
    </Frame>
  );
}

const EVEREST = 8849; // metres above sea level

export function DistanceSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const x = s.stats.extras.strava!, d = x.distance!;
  const types = x.byType.filter((t) => t.distM).sort((a, b) => b.distM! - a.distM!);
  const top = types[0]?.distM ?? 1;
  const partial = d.n < x.activities;
  return (
    <Frame kind="distance" seed={s.key + "d"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[12cqw]" text="How far you went" delay={0.1} />
      <div className="mt-[10cqw] flex items-baseline gap-[2cqw]"><Counter value={Math.round(d.totalM / 100) / 10} format={(n) => fmtNumber(n)} className="display text-[22cqw]" style={{ color: "var(--rw-a)" }} /><span className="text-[7cqw] font-bold">km</span></div>
      <Rise delay={0.9} className="text-[4cqw] opacity-80">{fmtMiles(d.totalM)} · average {fmtKm(d.avgM)} per activity</Rise>
      <ol className="mt-[6cqw] flex flex-col gap-[3.4cqw]">
        {types.slice(0, 4).map((t, i) => (
          <li key={t.type}>
            <div className="flex items-baseline justify-between gap-[3cqw]"><span className="truncate text-[5cqw] font-bold">{t.type}</span><span className="shrink-0 text-[3.8cqw]">{fmtKm(t.distM!)}{t.speed ? ` · ${(t.speed.mps * 3.6).toFixed(1)} km/h` : ""}</span></div>
            <motion.div className="mt-[1cqw] h-[1.6cqw] origin-left rounded-full" style={{ background: i ? "var(--rw-b)" : "var(--rw-a)" }} initial={{ scaleX: 0 }} animate={{ scaleX: t.distM! / top }} transition={tr({ delay: 0.7 + i * 0.12, duration: 0.9 })} />
          </li>
        ))}
      </ol>
      <Rise delay={1.4} className="mt-auto pt-[5cqw] text-[3.6cqw] leading-snug opacity-85">
        Longest: {fmtKm(d.longest.m)} ({d.longest.type}, {fmtDay(d.longest.day, { month: "short", day: "numeric" })}).{partial ? ` Distance is recorded for ${fmtNumber(d.n)} of ${fmtNumber(x.activities)} activities; totals cover those only.` : ""} Speeds use moving time and are per activity type.
      </Rise>
    </Frame>
  );
}

export function ElevationSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const x = s.stats.extras.strava!, e = x.elevation!;
  const m = e.monthly, max = Math.max(...m.map((q) => q.m), 1);
  const X = (i: number) => 2 + (96 * i) / Math.max(1, m.length - 1);
  const pts = m.map((q, i) => [X(i), 54 - (q.m / max) * 46] as [number, number]);
  const ridge = (k: number) => area<[number, number]>().x((q) => q[0]).y0(56).y1((q) => 56 - (56 - q[1]) * k)(pts) ?? "";
  const partial = e.n < x.activities;
  return (
    <Frame kind="elevation" seed={s.key + "v"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[12cqw]" text="How high you climbed" delay={0.1} />
      <div className="mt-[10cqw] flex items-baseline gap-[2cqw]"><Counter value={Math.round(e.totalM)} className="display text-[20cqw]" style={{ color: "var(--rw-a)" }} /><span className="text-[7cqw] font-bold">m</span></div>
      <Rise delay={0.9} className="text-[4cqw] opacity-80">of elevation gain, about {(e.totalM / EVEREST).toFixed(1)}× the height of Everest above sea level.</Rise>
      {pts.length > 1 && (
        <svg viewBox="0 0 100 58" className="mt-[8cqw] w-full" role="img" aria-label="Elevation gain by month">
          <motion.path d={ridge(0.6)} fill="var(--rw-b)" initial={{ opacity: 0 }} animate={{ opacity: 0.45 }} transition={tr({ delay: 0.5, duration: 0.8 })} />
          <motion.path d={ridge(1)} fill="var(--rw-a)" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 0.85, y: 0 }} transition={tr({ delay: 0.8, duration: 0.9 })} />
        </svg>
      )}
      <Rise delay={1.5} className="mt-auto text-[3.6cqw] leading-snug opacity-85">
        Biggest climb: {fmtMetres(e.best.m)} ({e.best.type}, {fmtDay(e.best.day, { month: "short", day: "numeric" })}).{partial ? ` Elevation is recorded for ${fmtNumber(e.n)} of ${fmtNumber(x.activities)} activities.` : ""}
      </Rise>
    </Frame>
  );
}

export function TypesSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const x = s.stats.extras.strava!;
  const total = x.byType.reduce((a, t) => a + t.ms, 0) || 1;
  const COL = ["var(--rw-a)", "var(--rw-b)", "var(--rw-c)", "var(--rw-fg)"];
  return (
    <Frame kind="types" seed={s.key + "y"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[12cqw]" text="Your mix" delay={0.1} />
      <div className="mt-[8cqw] flex h-[9cqw] w-full overflow-hidden rounded-full" role="img" aria-label="Share of time by activity type">
        {x.byType.slice(0, 4).map((t, i) => <motion.div key={t.type} style={{ background: COL[i], flexGrow: t.ms }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={tr({ delay: 0.3 + i * 0.15 })} />)}
      </div>
      <ol className="mt-[8cqw] flex flex-col gap-[3.5cqw]">
        {x.byType.slice(0, 4).map((t, i) => (
          <motion.li key={t.type} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={tr({ delay: 0.5 + i * 0.12 })} className="flex items-center gap-[3cqw]">
            <span className="size-[3.6cqw] shrink-0 rounded-full" style={{ background: COL[i] }} />
            <span className="min-w-0 flex-1 truncate text-[5.4cqw] font-bold">{t.type}</span>
            <span className="shrink-0 text-[3.8cqw]">{pct(t.ms / total)} · {fmtNumber(t.count)}×</span>
          </motion.li>
        ))}
      </ol>
      <Rise delay={1.3} className="mt-auto text-[3.6cqw] leading-snug opacity-85">Shares are of time ({fmtShort(total, s.unit)} in total). {x.byType.length > 4 ? `${x.byType.length - 4} smaller types not shown.` : ""}</Rise>
    </Frame>
  );
}

/** One square per day, a row per month (up to 12), brighter = busier. Rows appear top to bottom. */
export function CalendarSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const level = useLevel();
  const daily = s.stats.extras.daily;
  const byDay = new Map(daily);
  const max = Math.max(...daily.map((d) => d[1]), 1);
  const [ly, lm] = daily[daily.length - 1][0].split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, k) => { const t = new Date(Date.UTC(ly, lm - 1 - (11 - k), 1)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1 }; });
  const first = `${months[0].y}-${String(months[0].m).padStart(2, "0")}`;
  const shown = daily.filter((d) => d[0].slice(0, 7) >= first).length;
  return (
    <Frame kind="calendar" seed={s.key + "c"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[12cqw]" text="Every day, at a glance" delay={0.1} />
      <svg viewBox="0 0 35 12.4" className="mt-[10cqw] w-full" role="img" aria-label={`Calendar heatmap: active on ${shown} days across the last 12 months`}>
        {months.map((mo, r) => {
          const key = `${mo.y}-${String(mo.m).padStart(2, "0")}`, dim = new Date(Date.UTC(mo.y, mo.m, 0)).getUTCDate();
          return (
            <g key={key}>
              <text x={0} y={r + 0.78} fontSize={0.8} fill="var(--rw-fg)" opacity={0.85}>{fmtMonth(key).split(" ")[0].slice(0, 3)}</text>
              {Array.from({ length: dim }, (_, d) => {
                const day = `${key}-${String(d + 1).padStart(2, "0")}`, v = byDay.get(day) ?? 0;
                return <motion.rect key={day} x={3.6 + d} y={r + 0.06} width={0.88} height={0.88} rx={0.2} fill={v ? "var(--rw-a)" : "var(--rw-fg)"}
                  initial={level === "off" ? false : { opacity: 0 }} animate={{ opacity: v ? 0.25 + 0.75 * Math.sqrt(v / max) : 0.1 }} transition={tr({ delay: 0.3 + r * 0.12 + d * 0.006, duration: 0.4 })} />;
              })}
            </g>
          );
        })}
      </svg>
      <Rise delay={1.8} className="mt-auto text-[4.4cqw] font-medium">
        Active on {fmtNumber(shown)} days in the last 12 months. Busiest: {fmtDay(s.stats.peakDay!.day, { month: "long", day: "numeric" })}.
      </Rise>
    </Frame>
  );
}

export function MilestonesSlide({ s, cfg, period, progress }: SlideProps) {
  const tr = useTr();
  const level = useLevel();
  const ms = s.stats.milestones.slice(-5);
  return (
    <Frame kind="milestones" seed={s.key + "m"} cfg={cfg} progress={progress}>
      <Kicker s={s} period={period} />
      <Words className="display mt-[6cqw] block text-[14cqw]" text="Milestones" delay={0.1} />
      <ol className="relative mt-[8cqw] flex flex-col gap-[6cqw] border-l-[0.8cqw] border-[var(--rw-fg)] pl-[6cqw]">
        {ms.map((m, i) => (
          <motion.li key={i} initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={tr({ delay: 0.4 + i * 0.7, duration: 0.7 })} className="relative origin-left">
            <span className="absolute -left-[8.2cqw] top-[1cqw] size-[3.4cqw] rounded-full" style={{ background: "var(--rw-a)" }} />
            {level !== "off" && <motion.span aria-hidden className="absolute -left-[8.2cqw] top-[1cqw] size-[3.4cqw] rounded-full border-[0.5cqw]" style={{ borderColor: "var(--rw-a)" }} initial={{ scale: 1, opacity: 0.9 }} animate={{ scale: 3.4, opacity: 0 }} transition={tr({ delay: 0.4 + i * 0.7, duration: 1 })} />}
            <div className="text-[3.6cqw] font-semibold opacity-75">{fmtDay(m.day, { month: "long", day: "numeric", year: "numeric" })}</div>
            <div className={`font-bold leading-tight ${i === ms.length - 1 ? "text-[8cqw]" : "text-[6.2cqw]"}`} style={i === ms.length - 1 ? { color: "var(--rw-a)" } : undefined}>{m.label}</div>
          </motion.li>
        ))}
      </ol>
    </Frame>
  );
}

export function OverviewSlide({ all, cfg, progress }: Omit<SlideProps, "s" | "period">) {
  return (
    <Frame kind="overview" seed="overview" cfg={cfg} progress={progress}>
      <Words className="display block text-[13cqw]" text="One year, several worlds" delay={0.1} />
      <ul className="mt-[8cqw] flex flex-col gap-[6cqw]">
        {all.map((s, i) => {
          const { n, label } = statNumber(s.stats.total, s.unit);
          return (
            <Rise key={s.key} delay={0.5 + i * 0.15}>
              <div className="flex items-center gap-[2cqw] text-[3.8cqw] font-semibold"><span className="size-[3cqw] rounded-full" style={{ background: s.accent }} />{s.label}</div>
              <div className="flex items-baseline gap-[2cqw]"><Counter value={n} className="display text-[16cqw]" /><span className="text-[5cqw] font-bold">{label}</span></div>
            </Rise>
          );
        })}
      </ul>
      <Rise delay={1.3} className="mt-auto text-[3.2cqw] opacity-75">Each platform keeps its own unit, so these numbers are shown side by side and never added together.</Rise>
    </Frame>
  );
}

export function SummaryCard({ sources, period, kinds, ratio, animated = true, inset = false }: { sources: SourceData[]; cfg: RecapConfig; period: string; kinds: Set<SlideKind>; ratio: number; animated?: boolean; inset?: boolean }) {
  const live = sources.filter((s) => !s.stats.empty);
  const cols = ratio >= 1.5 ? Math.max(1, live.length) : live.length >= 3 ? 2 : ratio >= 1 ? Math.max(1, live.length) : 1; // square frames wrap 3+ sources into two columns; only true landscape gets one column each
  const width = ratio < 1 ? 86 : ratio * 100 - 14;
  const avail = (width - 4 * (cols - 1)) / cols;
  const demo = live.some((s) => s.demo);
  const R = ({ children, i }: { children: ReactNode; i: number }) => (animated ? <Rise delay={0.2 + i * 0.12}>{children}</Rise> : <div>{children}</div>);
  return (
    <div className="absolute inset-0 flex flex-col justify-between p-[7cqmin] text-[var(--rw-fg)]" style={{ background: "var(--rw-bg)", paddingTop: inset ? "17cqmin" : undefined, paddingBottom: inset ? "26cqmin" : undefined }}>
      <div className="flex items-center justify-between text-[3.4cqmin] font-bold">
        <span className="flex items-center gap-[1.6cqmin]"><Chevrons size="4.2cqmin" /> LORE · {period}</span>
        {demo && <span className="rounded-full border-[0.3cqmin] border-current px-[2cqmin] py-[0.6cqmin]">DEMO DATA</span>}
      </div>
      <div className="grid gap-[3cqmin]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {live.map((s, i) => {
          const { n, label } = statNumber(s.stats.total, s.unit);
          const st = s.stats;
          return (
            <R key={s.key} i={i}>
              <div className="flex items-center gap-[1.6cqmin] text-[3.2cqmin] font-bold"><span className="size-[2.4cqmin] rounded-full" style={{ background: s.accent }} />{s.label}</div>
              {kinds.has("total") && <div className="display whitespace-nowrap" style={{ fontSize: `${fit(fmtNumber(n).length, cols > 1 ? 14 : Math.min(30, 40 / live.length), avail)}cqmin`, color: "var(--rw-a)" }}>{fmtNumber(n)}</div>}
              {kinds.has("total") && <div className="text-[3.6cqmin] font-bold">{label}</div>}
              <div className="mt-[1cqmin] flex flex-col gap-[0.4cqmin] text-[3cqmin] opacity-90">
                {kinds.has("top") && st.topEntities[0] && <span className="truncate">#1 {PLATFORMS[s.platform].entityNoun.replace(/ies$/, "y").replace(/s$/, "")}: <b>{st.topEntities[0].name}</b></span>}
                {kinds.has("streak") && <span>Longest streak: <b>{st.longestStreak.length} {st.longestStreak.length === 1 ? "day" : "days"}</b></span>}
                {kinds.has("archetype") && <span>Archetype: <b>{st.archetype.name}</b></span>}
              </div>
            </R>
          );
        })}
      </div>
      <div className="text-[3cqmin] font-semibold opacity-80">Every moment adds to your story.{live.length > 1 ? " Totals are per platform and never summed." : ""}</div>
    </div>
  );
}
