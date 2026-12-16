import { fmtDay, fmtNumber, fmtShort, pct } from "./format";
import type { Aggregates, Rec, UnitSpec } from "./types";

export interface Period { from: string; to: string } // inclusive YYYY-MM-DD in the chosen time zone
export interface Ranked { name: string; sub?: string; value: number; count: number; share: number }
export interface StravaType { type: string; count: number; ms: number; distM?: number; distN: number; elevM?: number; elevN: number; /** metres per second, only over activities that have both a distance and a true moving time */ speed?: { mps: number; n: number } }
export interface StravaExtras {
  /** Present only when at least one activity had a valid, unit-proven distance. Totals cover those activities only. */
  distance?: { totalM: number; n: number; avgM: number; longest: { m: number; day: string; type: string } };
  elevation?: { totalM: number; n: number; best: { m: number; day: string; type: string }; monthly: { month: string; m: number }[] };
  movingMs: number; movingN: number;
  elapsedMs: number; elapsedN: number;
  byType: StravaType[];
  activities: number;
}

export interface Extras {
  strava?: StravaExtras;
  topAlbums: Ranked[];
  /** Items ranked by number of plays/occurrences (not by total value). */
  replays: Ranked[];
  /** Share of plays flagged skipped, among plays whose export included the flag. Undefined when unavailable. */
  skipRate?: { rate: number; of: number };
  languages: Ranked[];
  /** Commit counts exist only for pushes whose payload reported them. */
  commits?: { total: number; pushesCounted: number; pushes: number };
  /** Present only for a connected GitHub account. */
  github?: NonNullable<Aggregates["github"]>;
  kinds: { kind: string; label: string; count: number }[];
  firstTs?: number;
  lastTs?: number;
  /** Largest single record (a session, a binge, a ride) and its day. */
  longest?: { value: number; day: string };
  /** Per-day totals for the last 371 days of activity (non-zero days only), for the calendar heatmap. */
  daily: [string, number][];
  yearly: { year: string; value: number }[];
  /** From the whole import, not filtered to the period. */
  words: [string, number][];
  emojis: [string, number][];
}

export interface Archetype { id: string; name: string; why: string }
export interface Stats {
  empty: boolean;
  unit: UnitSpec;
  period?: Period;
  periodDays: number;
  events: number;
  total: number;
  activeDays: number;
  firstDay?: string;
  lastDay?: string;
  peakDay?: { day: string; value: number };
  peakWeek?: { start: string; value: number };
  peakMonth?: { month: string; value: number };
  longestStreak: { length: number; start?: string; end?: string };
  topEntities: Ranked[];
  topItems: Ranked[];
  distinctEntities: number;
  distinctItems: number;
  monthly: { month: string; value: number }[];
  /** Set when the final month is cut off by today, so charts can say it is incomplete. */
  partialMonth?: string;
  hours: number[];
  weekdays: number[];
  previous?: { total: number; pctChange: number | null };
  milestones: { day: string; label: string }[];
  archetype: Archetype;
  insights: string[];
  extras: Extras;
}

// ---- time helpers (explicit time zone: UTC timestamps otherwise shift days and streaks) ----
const formatters = new Map<string, Intl.DateTimeFormat>();
const slot = new Map<string, Map<number, { day: string; hour: number }>>();

export function localDayHour(ts: number, tz: string): { day: string; hour: number } {
  let cache = slot.get(tz);
  if (!cache) slot.set(tz, (cache = new Map()));
  const bucket = Math.floor(ts / 900_000); // offsets are multiples of 15 min, so a 15-min bucket has one local day/hour
  let hit = cache.get(bucket);
  if (!hit) {
    let f = formatters.get(tz);
    if (!f) formatters.set(tz, (f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })));
    const p = Object.fromEntries(f.formatToParts(bucket * 900_000).map((x) => [x.type, x.value]));
    hit = { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
    cache.set(bucket, hit);
  }
  return hit;
}

export const dayNum = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 864e5;
};
export const dayKey = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
const weekStart = (key: string) => { const n = dayNum(key); return dayKey(n - ((n + 3) % 7)); }; // Monday (1970-01-01 was a Thursday)
const monthsBetween = (a: string, b: string) => {
  const out: string[] = [];
  let [y, m] = a.split("-").map(Number);
  const [ey, em] = b.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) { out.push(`${y}-${String(m).padStart(2, "0")}`); if (++m > 12) { m = 1; y++; } }
  return out;
};
const WEEKDAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
const bump = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
const maxEntry = (m: Map<string, number>) => {
  let best: [string, number] | undefined;
  for (const e of [...m].sort((a, b) => a[0].localeCompare(b[0]))) if (!best || e[1] > best[1]) best = e;
  return best;
};

/** Documented rules, evaluated in order; the first match wins. Shown to users in the Studio. */
export const ARCHETYPE_RULES: { id: string; name: string; rule: string }[] = [
  { id: "newcomer", name: "Just Getting Started", rule: "fewer than 20 events in the period" },
  { id: "night-owl", name: "Night Owl", rule: "35% or more of activity between 22:00 and 04:59" },
  { id: "early-bird", name: "Early Bird", rule: "30% or more of activity between 05:00 and 08:59" },
  { id: "streak-keeper", name: "Streak Keeper", rule: "a longest streak of 14+ consecutive days" },
  { id: "weekender", name: "Weekender", rule: "45% or more of activity on Saturday and Sunday (an even week would be 29%)" },
  { id: "binger", name: "Binger", rule: "one single day holds 8% or more of the whole period's activity" },
  { id: "regular", name: "Daily Regular", rule: "active on at least half of the days in the period" },
  { id: "explorer", name: "Casual Explorer", rule: "none of the above" },
];

function emptyStats(unit: UnitSpec, period: Period | undefined, periodDays: number): Stats {
  return {
    empty: true, unit, period, periodDays, events: 0, total: 0, activeDays: 0, longestStreak: { length: 0 },
    topEntities: [], topItems: [], distinctEntities: 0, distinctItems: 0, monthly: [], hours: Array(24).fill(0), weekdays: Array(7).fill(0),
    milestones: [], archetype: { id: "none", name: "No activity yet", why: "There is no data in this period." }, insights: [],
    extras: { topAlbums: [], replays: [], languages: [], kinds: [], daily: [], yearly: [], words: [], emojis: [] },
  };
}

export interface AnalyzeOpts { tz: string; unit: UnitSpec; period?: Period; steps?: number[]; now?: number; aggregates?: Aggregates }

export function analyze(all: Rec[], o: AnalyzeOpts): Stats {
  const { tz, unit, period } = o;
  const today = localDayHour(o.now ?? Date.now(), tz).day;
  const local = all.map((r) => ({ r, ...localDayHour(r.ts, tz) }));
  const inRange = (d: string, p?: Period) => !p || (d >= p.from && d <= p.to);
  const rows = local.filter((x) => inRange(x.day, period));

  if (!rows.length) return emptyStats(unit, period, period ? Math.max(0, dayNum(period.to < today ? period.to : today) - dayNum(period.from) + 1) : 0);
  rows.sort((a, b) => a.r.ts - b.r.ts);

  const byDay = new Map<string, number>();
  const byMonth = new Map<string, number>();
  const byWeek = new Map<string, number>();
  const ent = new Map<string, Ranked>();
  const itm = new Map<string, Ranked>();
  const alb = new Map<string, Ranked>();
  const lng = new Map<string, Ranked>();
  const kinds = new Map<string, { label: string; count: number }>();
  const byYear = new Map<string, number>();
  let skipSeen = 0, skipTrue = 0, pushes = 0, pushesCounted = 0, commits = 0;
  const hours = Array<number>(24).fill(0);
  const weekdays = Array<number>(7).fill(0);
  let total = 0;
  let longest: { value: number; day: string } | undefined;
  const sv = { dist: 0, distN: 0, distBest: undefined as { m: number; day: string; type: string } | undefined, elev: 0, elevN: 0, elevBest: undefined as { m: number; day: string; type: string } | undefined, mv: 0, mvN: 0, el: 0, elN: 0, n: 0, months: new Map<string, number>() };
  const svType = new Map<string, StravaType & { sd: number; st: number; sn: number }>();
  for (const { r, day, hour } of rows) {
    total += r.value;
    if (!longest || r.value > longest.value) longest = { value: r.value, day };
    if (r.platform === "strava") {
      sv.n++;
      const t = svType.get(r.entity) ?? { type: r.entity, count: 0, ms: 0, distN: 0, elevN: 0, sd: 0, st: 0, sn: 0 };
      t.count++; t.ms += r.value; svType.set(r.entity, t);
      if (r.mv) { sv.mv += r.value; sv.mvN++; }
      if (r.elapsed) { sv.el += r.elapsed; sv.elN++; }
      if (r.dist !== undefined) {
        sv.dist += r.dist; sv.distN++; t.distM = (t.distM ?? 0) + r.dist; t.distN++;
        if (!sv.distBest || r.dist > sv.distBest.m) sv.distBest = { m: r.dist, day, type: r.entity };
        if (r.mv) { t.sd += r.dist; t.st += r.value; t.sn++; }
      }
      if (r.elev !== undefined) {
        sv.elev += r.elev; sv.elevN++; t.elevM = (t.elevM ?? 0) + r.elev; t.elevN++; bump(sv.months, day.slice(0, 7), r.elev);
        if (!sv.elevBest || r.elev > sv.elevBest.m) sv.elevBest = { m: r.elev, day, type: r.entity };
      }
    }
    bump(byDay, day, r.value);
    bump(byMonth, day.slice(0, 7), r.value);
    bump(byWeek, weekStart(day), r.value);
    hours[hour] += r.value;
    weekdays[(dayNum(day) + 4) % 7] += r.value; // 1970-01-01 = Thursday(4)
    const e = ent.get(r.entity) ?? { name: r.entity, value: 0, count: 0, share: 0 };
    e.value += r.value; e.count++; ent.set(r.entity, e);
    bump(byYear, day.slice(0, 4), r.value);
    const kd = kinds.get(r.kind) ?? { label: r.item ?? r.kind, count: 0 };
    kd.count++; kinds.set(r.kind, kd);
    if (r.album) {
      const k = `${r.album}\0${r.entity}`;
      const a = alb.get(k) ?? { name: r.album, sub: r.entity, value: 0, count: 0, share: 0 };
      a.value += r.value; a.count++; alb.set(k, a);
    }
    if (r.lang) {
      const l = lng.get(r.lang) ?? { name: r.lang, value: 0, count: 0, share: 0 };
      l.value += r.value; l.count++; lng.set(r.lang, l);
    }
    if (typeof r.skipped === "boolean") { skipSeen++; if (r.skipped) skipTrue++; }
    if (r.kind === "PushEvent") { pushes++; if (r.commits !== undefined) { pushesCounted++; commits += r.commits; } }
    if (r.item) {
      const k = `${r.item}\0${r.entity}`;
      const i = itm.get(k) ?? { name: r.item, sub: r.entity, value: 0, count: 0, share: 0 };
      i.value += r.value; i.count++; itm.set(k, i);
    }
  }
  const rank = (m: Map<string, Ranked>) =>
    [...m.values()].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).map((x) => ({ ...x, share: total ? x.value / total : 0 }));
  const entities = rank(ent);
  const topAlbums = rank(alb).slice(0, 5);
  const languages = rank(lng).slice(0, 5);
  const replays = [...itm.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 5).map((x) => ({ ...x, share: rows.length ? x.count / rows.length : 0 }));
  const items = rank(itm);

  const days = [...byDay.keys()].sort();
  const firstDay = days[0];
  const lastDay = days[days.length - 1];
  const spanEnd = period ? (period.to < today ? period.to : today) : lastDay;
  const spanStart = period ? period.from : firstDay;
  const periodDays = Math.max(1, dayNum(spanEnd) - dayNum(spanStart) + 1);

  // streaks
  let best = { length: 0, start: "", end: "" };
  let run = { length: 0, start: "" };
  days.forEach((d, i) => {
    run = i > 0 && dayNum(d) - dayNum(days[i - 1]) === 1 ? { ...run, length: run.length + 1 } : { length: 1, start: d };
    if (run.length > best.length) best = { length: run.length, start: run.start, end: d };
  });

  const pd = maxEntry(byDay)!;
  const pw = maxEntry(byWeek)!;
  const pm = maxEntry(byMonth)!;
  const monthly = monthsBetween(spanStart.slice(0, 7), spanEnd.slice(0, 7)).map((m) => ({ month: m, value: byMonth.get(m) ?? 0 }));

  const [ey, em] = spanEnd.split("-").map(Number);
  const partialMonth = spanEnd === today && spanEnd !== `${ey}-${String(em).padStart(2, "0")}-${String(new Date(Date.UTC(ey, em, 0)).getUTCDate()).padStart(2, "0")}` ? spanEnd.slice(0, 7) : undefined;

  // previous period of equal length, for percentage change
  let previous: Stats["previous"];
  if (period) {
    const len = dayNum(period.to) - dayNum(period.from) + 1;
    const prev: Period = { from: dayKey(dayNum(period.from) - len), to: dayKey(dayNum(period.from) - 1) };
    const pt = local.filter((x) => inRange(x.day, prev)).reduce((s, x) => s + x.r.value, 0);
    previous = { total: pt, pctChange: pt > 0 ? ((total - pt) / pt) * 100 : null };
  }

  // milestones: first activity and cumulative thresholds
  const milestones: Stats["milestones"] = [{ day: firstDay, label: "First activity in this period" }];
  let cum = 0;
  const steps = [...(o.steps ?? [])].sort((a, b) => a - b);
  let si = 0;
  for (const { r, day } of rows) {
    cum += r.value;
    while (si < steps.length && cum >= steps[si]) {
      milestones.push({ day, label: `Passed ${fmtShort(steps[si], unit)}` });
      si++;
    }
  }

  // archetype
  const share = (pred: (i: number) => boolean) => (total ? hours.reduce((s, v, i) => s + (pred(i) ? v : 0), 0) / total : 0);
  const night = share((h) => h >= 22 || h <= 4);
  const morning = share((h) => h >= 5 && h <= 8);
  const weekend = total ? (weekdays[0] + weekdays[6]) / total : 0;
  const peakShare = total ? pd[1] / total : 0;
  const activeShare = days.length / periodDays;
  const rule = (id: string, why: string): Archetype => ({ id, name: ARCHETYPE_RULES.find((r) => r.id === id)!.name, why });
  const archetype =
    rows.length < 20 ? rule("newcomer", `Only ${rows.length} events in this period (the rule needs 20).`)
    : night >= 0.35 ? rule("night-owl", `${pct(night)} of your activity was between 22:00 and 04:59 (threshold 35%).`)
    : morning >= 0.3 ? rule("early-bird", `${pct(morning)} of your activity was between 05:00 and 08:59 (threshold 30%).`)
    : best.length >= 14 ? rule("streak-keeper", `Your longest streak was ${best.length} days in a row (threshold 14).`)
    : weekend >= 0.45 ? rule("weekender", `${pct(weekend)} of your activity fell on weekends (threshold 45%).`)
    : peakShare >= 0.08 ? rule("binger", `${fmtDay(pd[0])} alone held ${pct(peakShare)} of your activity (threshold 8%).`)
    : activeShare >= 0.5 ? rule("regular", `You were active on ${pct(activeShare)} of days (threshold 50%).`)
    : rule("explorer", "No other rule matched.");

  // insights: only statements that follow directly from the numbers above
  const insights: string[] = [];
  const topHour = hours.indexOf(Math.max(...hours));
  insights.push(`Your busiest hour was ${String(topHour).padStart(2, "0")}:00, with ${pct(hours[topHour] / total)} of your activity.`);
  const topWd = weekdays.indexOf(Math.max(...weekdays));
  insights.push(`${WEEKDAYS[topWd]} were your most active day of the week (${pct(weekdays[topWd] / total)}).`);
  insights.push(`You were active on ${fmtNumber(days.length)} of ${fmtNumber(periodDays)} days (${pct(Math.min(1, activeShare))}).`);
  if (entities.length > 1) insights.push(`Your top entry made up ${pct(entities[0].share)} of everything.`);
  if (previous?.pctChange != null) insights.push(`That's ${previous.pctChange >= 0 ? "up" : "down"} ${Math.abs(Math.round(previous.pctChange))}% on the period before.`);

  return {
    empty: false, unit, period, periodDays, events: rows.length, total, activeDays: days.length, firstDay, lastDay,
    peakDay: { day: pd[0], value: pd[1] }, peakWeek: { start: pw[0], value: pw[1] }, peakMonth: { month: pm[0], value: pm[1] },
    longestStreak: best, topEntities: entities.slice(0, 5), topItems: items.slice(0, 5),
    distinctEntities: entities.length, distinctItems: items.length, monthly, partialMonth, hours, weekdays, previous, milestones, archetype, insights,
    extras: {
      topAlbums, replays, languages,
      skipRate: skipSeen ? { rate: skipTrue / skipSeen, of: skipSeen } : undefined,
      commits: pushes ? { total: commits, pushesCounted, pushes } : undefined,
      github: o.aggregates?.github,
      strava: sv.n ? {
        activities: sv.n, movingMs: sv.mv, movingN: sv.mvN, elapsedMs: sv.el, elapsedN: sv.elN,
        distance: sv.distN ? { totalM: sv.dist, n: sv.distN, avgM: sv.dist / sv.distN, longest: sv.distBest! } : undefined,
        elevation: sv.elevN ? { totalM: sv.elev, n: sv.elevN, best: sv.elevBest!, monthly: [...sv.months].sort((a, b) => a[0].localeCompare(b[0])).map(([month, m]) => ({ month, m })) } : undefined,
        byType: [...svType.values()].map(({ sd, st, sn, ...t }) => ({ ...t, speed: sn >= 3 && st > 0 ? { mps: sd / (st / 1000), n: sn } : undefined })).sort((a, b) => b.ms - a.ms),
      } : undefined,
      kinds: [...kinds].map(([kind, v]) => ({ kind, label: v.label, count: v.count })).sort((a, b) => b.count - a.count),
      longest,
      daily: [...byDay].filter(([d]) => dayNum(d) > dayNum(days[days.length - 1]) - 371).sort((a, b) => a[0].localeCompare(b[0])),
      firstTs: rows[0].r.ts, lastTs: rows[rows.length - 1].r.ts,
      yearly: [...byYear].sort((a, b) => a[0].localeCompare(b[0])).map(([year, value]) => ({ year, value })),
      words: o.aggregates?.words.slice(0, 10) ?? [], emojis: o.aggregates?.emojis.slice(0, 10) ?? [],
    },
  };
}
