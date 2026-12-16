"use client";
import { motion } from "motion/react";
import { CHAPTERS, chapterData, type ChapterId } from "@/lib/life";
import { fmtDay } from "@/lib/format";
import { Counter, Rise, useLevel, useTr, Words, type Variant } from "./motion";
import { Frame, type SlideProps } from "./slides";

const PATTERN: Record<ChapterId, Variant> = { year: "rings", entertained: "arcs", created: "blocks", explored: "stripes", active: "rings", milestones: "arcs", identity: "blocks" };

/** One chapter of a Life Lore recap. Every number is per platform, in that platform's own unit. */
export function ChapterSlide({ all, cfg, period, progress, chapter }: Omit<SlideProps, "s"> & { chapter: ChapterId }) {
  const level = useLevel();
  const tr = useTr();
  const meta = CHAPTERS.find((c) => c.id === chapter)!;
  const n = CHAPTERS.findIndex((c) => c.id === chapter) + 1;
  const data = chapterData(chapter, all, { hideNames: cfg.life?.hideNames ?? false });
  const rows = data?.kind === "identity" || data?.kind === "rhythm" ? data.rows.length : data?.kind === "days" || data?.kind === "lines" ? data.lines.length : 0;
  const cap = data?.kind === "identity" ? 3.2 : data?.kind === "rhythm" ? 3.8 : data?.kind === "days" ? 3.8 : 5.5;
  const k = Math.min(1.45, cap / Math.max(1, rows)); // shrink type when many platforms share a slide; grow it (up to 1.45×) when only a few do, so the card is not mostly empty
  const crowded = k < 1;
  const dots = (a: string) => <span className="size-[3cqw] shrink-0 rounded-full" style={{ background: a }} />;
  return (
    <Frame kind="chapter" seed={`chapter-${chapter}`} cfg={cfg} progress={progress} pattern={PATTERN[chapter]}>
      <Rise className="mt-[2cqw] text-[3.6cqw] font-semibold opacity-80">Chapter {n} · LORE {period}</Rise>
      <Words className="display mt-[4cqw] block text-[11cqw]" text={meta.title} delay={0.1} />
      {data?.kind === "days" && (<>
        {data.days !== undefined ? (
          <div className="mt-[7cqw] flex items-baseline gap-[2.5cqw]"><Counter value={data.days} className="display text-[26cqw]" style={{ color: "var(--rw-a)" }} /><span className="text-[6cqw] font-bold">days</span></div>
        ) : <p className="mt-[7cqw] text-[5cqw] font-bold" style={{ color: "var(--rw-a)" }}>{fmtDay(data.first, { month: "short", day: "numeric", year: "numeric" })} → {fmtDay(data.last, { month: "short", day: "numeric", year: "numeric" })}</p>}
        <Rise delay={0.8} className="text-[3.8cqw] opacity-85">{data.days !== undefined ? `with activity on at least one of your ${data.sources} platform${data.sources === 1 ? "" : "s"}.` : `across ${data.sources} platform${data.sources === 1 ? "" : "s"}. Days active on any platform are counted only for periods up to a year.`}</Rise>
      </>)}
      {data && (data.kind === "days" || data.kind === "lines") && (
        <ol className="mt-[7cqw] flex flex-col" style={{ gap: `${4.5 * k}cqw` }}>
          {data.lines.map((l, i) => (
            <motion.li key={l.key} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={tr({ delay: 0.5 + i * 0.12, duration: 0.6 })}>
              <div className="flex items-baseline gap-[2.5cqw]">{dots(l.accent)}<span className="min-w-0 flex-1 truncate font-bold" style={{ fontSize: `${Math.max(3.4, 4.4 * k)}cqw` }}>{l.label}</span><span className="shrink-0 font-extrabold" style={{ color: "var(--rw-a)", fontSize: `${Math.max(3.8, 5.4 * k)}cqw` }}>{l.total}</span></div>
              <div className="ml-[5.5cqw] leading-snug opacity-80" style={{ fontSize: `${Math.max(3, 3.3 * k)}cqw` }}>{l.detail}</div>
            </motion.li>
          ))}
        </ol>
      )}
      {data?.kind === "rhythm" && (<>
        <ol className="flex flex-col" style={{ marginTop: `${data.rows.length > 4 ? 3.5 : 7}cqw`, gap: `${(data.rows.length > 4 ? 2.4 : 4) * k}cqw` }}>
          {data.rows.map((r, i) => (
            <li key={r.key}>
              <div className="flex items-baseline gap-[2.5cqw]">{dots(r.accent)}<span className="min-w-0 flex-1 truncate text-[4cqw] font-bold">{r.label}</span><span className="text-[3.2cqw] opacity-80">peak {r.busiestHour}</span></div>
              <svg viewBox="0 0 24 1.5" className="mt-[1.2cqw] w-full" role="img" aria-label={`${r.label}: share of activity by hour of day, 00:00 to 23:00`}>
                {r.hours.map((v, h) => <motion.rect key={h} x={h + 0.06} y={0} width={0.88} height={1.5} rx={0.25} fill={r.accent} initial={level === "off" ? false : { opacity: 0 }} animate={{ opacity: 0.1 + 0.9 * v }} transition={tr({ delay: 0.4 + i * 0.15 + h * 0.015, duration: 0.4 })} />)}
              </svg>
              <div className="mt-[0.6cqw] opacity-80" style={{ fontSize: `${Math.max(3, 3.2 * k)}cqw` }}>Most on {r.weekday}</div>
            </li>
          ))}
        </ol>
        <Rise delay={1.2} className="mt-auto pt-[2cqw] text-[3cqw] leading-snug opacity-75">Brightest = busiest hour. Similar timing doesn&apos;t mean the activities are related.</Rise>
      </>)}
      {data?.kind === "events" && (
        <ol className="mt-[6cqw] flex flex-col gap-[3.6cqw] border-l-[0.5cqw] pl-[5cqw]" style={{ borderColor: "var(--rw-a)" }}>
          {data.events.map((e, i) => (
            <motion.li key={i} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={tr({ delay: 0.4 + i * 0.15, duration: 0.5 })}>
              <div className="text-[3.2cqw] font-semibold opacity-75">{fmtDay(e.day, { month: "short", day: "numeric", year: "numeric" })} · {e.source}</div>
              <div className="text-[4.6cqw] font-bold leading-tight">{e.text}</div>
            </motion.li>
          ))}
        </ol>
      )}
      {data?.kind === "identity" && (
        <ol className="mt-[6cqw] flex flex-col" style={{ gap: `${4.5 * k}cqw` }}>
          {data.rows.map((r, i) => (
            <motion.li key={r.key} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={tr({ delay: 0.4 + i * 0.14, duration: 0.6 })}>
              <div className="flex items-baseline gap-[2.5cqw]">{dots(r.accent)}<span className="text-[3.6cqw] opacity-80">{r.label}</span></div>
              <div className="display" style={{ color: "var(--rw-a)", fontSize: `${8.5 * Math.max(k, 0.7)}cqw` }}>{r.name}</div>
              <div className={`leading-snug opacity-80 ${crowded ? "line-clamp-2" : ""}`} style={{ fontSize: `${Math.max(3, 3.2 * k)}cqw` }}>{r.why}{r.earned.length && !crowded ? ` Also earned: ${r.earned.join(", ")}.` : ""}</div>
            </motion.li>
          ))}
        </ol>
      )}
      {data?.kind !== "rhythm" && <Rise delay={1.4} className="mt-auto text-[3.3cqw] leading-snug opacity-75">{chapter === "identity" ? "Rules applied to your numbers, not a judgement of who you are." : `Each platform in its own unit: ${meta.blurb}.`}</Rise>}
    </Frame>
  );
}

