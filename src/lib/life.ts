import { fmtNumber, fmtShort, pct } from "./format";
import { timeline, traits } from "./lore";
import type { RecapConfig, Slide, SourceData } from "./recap";
import type { PlatformId } from "./types";

/**
 * Life Lore: one story across platforms. Hard rules:
 *  - each platform keeps its own unit; minutes, messages and videos are never added together,
 *  - only unit-free measures (days active, share of activity per hour/weekday) are compared across platforms,
 *  - nothing here claims that activity on different platforms is related.
 */
export type ChapterId = "year" | "entertained" | "created" | "explored" | "active" | "milestones" | "identity";
export const CHAPTERS: { id: ChapterId; title: string; blurb: string }[] = [
  { id: "year", title: "Your digital year", blurb: "how many days you showed up, and what each platform recorded" },
  { id: "entertained", title: "What kept you entertained", blurb: "music, shows, videos and films" },
  { id: "created", title: "What you created", blurb: "code and conversations you wrote" },
  { id: "explored", title: "What you explored", blurb: "questions you asked and ground you covered" },
  { id: "active", title: "When you were most active", blurb: "hours and weekdays, as shares of each platform's own activity" },
  { id: "milestones", title: "Your memorable milestones", blurb: "dated moments from every platform" },
  { id: "identity", title: "Your digital identity", blurb: "the rule-based label for each platform, with its numbers" },
];
export const CHAPTER_IDS = CHAPTERS.map((c) => c.id);

export interface LifeOptions { chapters: ChapterId[]; hideNames: boolean }
export const defaultLife = (): LifeOptions => ({ chapters: [...CHAPTER_IDS], hideNames: false });

const GROUP: Partial<Record<ChapterId, PlatformId[]>> = {
  entertained: ["spotify", "netflix", "youtube", "letterboxd"],
  created: ["github", "discord"],
  explored: ["chatgpt", "strava"],
};

export interface SourceLine { key: string; label: string; accent: string; total: string; detail: string }
export type ChapterData =
  | { kind: "days"; days?: number; sources: number; first: string; last: string; lines: SourceLine[] }
  | { kind: "lines"; lines: SourceLine[] }
  | { kind: "rhythm"; rows: { key: string; label: string; accent: string; hours: number[]; weekday: string; busiestHour: string }[] }
  | { kind: "events"; events: ReturnType<typeof timeline> }
  | { kind: "identity"; rows: { key: string; label: string; accent: string; name: string; why: string; earned: string[] }[] };

const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;
const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const noun = (s: SourceData) => (s.platform === "custom" ? s.unit.noun : s.stats.topEntities.length ? s.stats.distinctEntities === 1 ? "entry" : "entries" : "entries");

function line(s: SourceData, hideNames: boolean): SourceLine {
  const st = s.stats, top = st.topEntities[0];
  const bits = [`${fmtNumber(st.activeDays)} active days`, `${fmtNumber(st.distinctEntities)} different ${s.platform === "custom" ? "groups" : noun(s)}`];
  if (top && !hideNames) bits.push(`most: ${top.name}`);
  return { key: s.key, label: s.label, accent: s.accent, total: fmtShort(st.total, s.unit), detail: bits.join(" · ") };
}

/** Returns undefined when the chapter has nothing real to say for these sources. */
export function chapterData(id: ChapterId, live: SourceData[], opts: Pick<LifeOptions, "hideNames"> = { hideNames: false }): ChapterData | undefined {
  const src = live.filter((s) => !s.stats.empty);
  if (!src.length) return undefined;
  if (id === "year") {
    const days = new Set<string>();
    for (const s of src) for (const [d] of s.stats.extras.daily) days.add(d);
    const first = src.map((s) => s.stats.firstDay!).sort()[0], last = src.map((s) => s.stats.lastDay ?? s.stats.firstDay!).sort().at(-1)!;
    // the per-day list only covers the last 371 days, so the union is offered only when the whole period fits in it
    const fits = src.every((s) => s.stats.periodDays <= 371);
    return { kind: "days", days: fits ? days.size : undefined, sources: src.length, first, last, lines: src.map((s) => ({ key: s.key, label: s.label, accent: s.accent, total: fmtShort(s.stats.total, s.unit), detail: `${fmtNumber(s.stats.activeDays)} active days` })) };
  }
  if (id === "entertained" || id === "created" || id === "explored") {
    const m = src.filter((s) => GROUP[id]!.includes(s.platform));
    return m.length ? { kind: "lines", lines: m.map((s) => line(s, opts.hideNames)) } : undefined;
  }
  if (id === "active") {
    return { kind: "rhythm", rows: src.map((s) => {
      const st = s.stats, hMax = Math.max(1, ...st.hours), peak = st.hours.indexOf(hMax), wd = st.weekdays.indexOf(Math.max(...st.weekdays));
      return { key: s.key, label: s.label, accent: s.accent, hours: st.hours.map((v) => v / hMax), weekday: `${DOW[wd]}s (${pct(st.weekdays[wd] / st.total)})`, busiestHour: `${hourLabel(peak)} (${pct(st.hours[peak] / st.total)})` };
    }) };
  }
  if (id === "milestones") {
    const ev = timeline(src).filter((e) => !/^First activity/.test(e.text));
    return ev.length ? { kind: "events", events: ev.slice(0, 7) } : undefined;
  }
  return { kind: "identity", rows: src.map((s) => ({ key: s.key, label: s.label, accent: s.accent, name: s.stats.archetype.name, why: s.stats.archetype.why, earned: traits(s).filter((t) => t.earned && t.name !== s.stats.archetype.name).map((t) => t.name) })) };
}

/** The slides of a Life Lore recap: intro, the chosen chapters that have data, then the closing summary. */
export function lifeSlides(cfg: RecapConfig, live: SourceData[]): Slide[] {
  const life = cfg.life ?? defaultLife();
  const out: Slide[] = [{ id: "intro", kind: "intro" }];
  for (const c of CHAPTERS) if (life.chapters.includes(c.id) && chapterData(c.id, live, life)) out.push({ id: `chapter:${c.id}`, kind: "chapter", chapter: c.id });
  out.push({ id: "summary", kind: "summary" });
  return out;
}
