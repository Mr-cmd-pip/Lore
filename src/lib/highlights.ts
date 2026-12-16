import { fmtDay, fmtKm, fmtMetres, fmtMiles, fmtMonth, fmtNumber, fmtShort, pct } from "./format";
import type { SourceData } from "./recap";

export interface Section { title: string; rows: { k: string; v: string }[]; note?: string }

const day = (ts: number) => fmtDay(new Date(ts).toISOString().slice(0, 10), { month: "short", day: "numeric", year: "numeric" });

/** Platform-specific extras, derived only from fields the export actually contained. */
export function highlights(s: SourceData): Section[] {
  const x = s.stats.extras;
  const out: Section[] = [];
  if (s.stats.empty) return out;
  if (s.platform === "spotify") {
    if (x.topAlbums.length) out.push({ title: "Top albums", rows: x.topAlbums.slice(0, 3).map((a) => ({ k: a.name, v: fmtShort(a.value, s.unit) })) });
    if (x.replays.length) out.push({ title: "Most replayed", rows: x.replays.slice(0, 3).map((t) => ({ k: t.name, v: `${fmtNumber(t.count)} plays` })) });
    out.push(x.skipRate
      ? { title: "Skip rate", rows: [{ k: "Skipped", v: pct(x.skipRate.rate) }], note: `Based on ${fmtNumber(x.skipRate.of)} plays that include skip data.` }
      : { title: "Skip rate", rows: [], note: "Unavailable: this export doesn't include skip information." });
  } else if (s.platform === "discord") {
    out.push({ title: "Your record", rows: [{ k: "First message", v: day(x.firstTs!) }, { k: "Latest message", v: day(x.lastTs!) }] });
    if (x.words.length) out.push({ title: "Most-used words", rows: x.words.slice(0, 5).map(([w, n]) => ({ k: w, v: fmtNumber(n) })), note: "Counted at import; message text isn't stored." });
    if (x.emojis.length) out.push({ title: "Most-used emoji", rows: x.emojis.slice(0, 5).map(([w, n]) => ({ k: w, v: fmtNumber(n) })) });
    if (!x.words.length && !x.emojis.length) out.push({ title: "Words & emoji", rows: [], note: "Off. Turn on “Count words and emoji” when importing to see these." });
  } else if (s.platform === "github") {
    out.push({ title: "Activity", rows: x.kinds.slice(0, 5).map((k) => ({ k: k.label, v: fmtNumber(k.count) })) });
    const g = x.github;
    const c = x.commits;
    if (g) {
      out.push({ title: "Commits", rows: [{ k: "Commits", v: fmtNumber(g.commits) }, { k: "Pull requests", v: fmtNumber(g.pullRequests) }, { k: "Reviews", v: fmtNumber(g.reviews) }], note: "Totals from your connected GitHub account, for the years synced." });
      out.push({ title: "Languages", rows: g.languages.slice(0, 3).map(([k, n]) => ({ k, v: `${fmtNumber(n)} commits` })), note: "By primary language of the repositories you committed to." });
    } else out.push(c && c.pushesCounted
      ? { title: "Commits", rows: [{ k: "Reported in pushes", v: fmtNumber(c.total) }], note: `From ${fmtNumber(c.pushesCounted)} of ${fmtNumber(c.pushes)} pushes that reported a commit count.` }
      : { title: "Commits", rows: [], note: "Unavailable: GitHub didn't include commit counts in these push events." });
    if (!g) out.push(x.languages.length
      ? { title: "Languages", rows: x.languages.slice(0, 3).map((l) => ({ k: l.name, v: `${fmtNumber(l.count)} PRs` })), note: "Only from pull requests that carried a repository language." }
      : { title: "Languages", rows: [], note: "Unavailable in public event data." });
  } else {
    const st = s.stats, u = s.unit, top = st.topEntities;
    const record = (noun: string) => ({ title: "Your record", rows: [{ k: `First ${noun}`, v: day(x.firstTs!) }, { k: `Latest ${noun}`, v: day(x.lastTs!) }] });
    const busiest = st.peakDay ? { k: "Busiest day", v: `${fmtShort(st.peakDay.value, u)} · ${fmtDay(st.peakDay.day, { month: "short", day: "numeric" })}` } : undefined;
    if (s.platform === "chatgpt") {
      out.push(record("prompt"));
      out.push({ title: "Conversations", rows: [{ k: "Chats you wrote in", v: fmtNumber(st.distinctEntities) }, { k: "Prompts per chat", v: (st.events / st.distinctEntities).toFixed(1) }, { k: "Longest chat", v: `${fmtNumber(top[0].count)} prompts` }, ...(busiest ? [busiest] : [])], note: "Counts only. Chat titles and text aren't shown here." });
    } else if (s.platform === "youtube") {
      out.push({ title: "Channels", rows: [{ k: "Channels watched", v: fmtNumber(st.distinctEntities) }, { k: `Most watched: ${top[0].name}`, v: `${fmtNumber(top[0].count)} videos` }, ...(busiest ? [busiest] : [])], note: "Videos watched; YouTube's history has no watch time." });
    } else if (s.platform === "netflix") {
      out.push({ title: "Shows & films", rows: [{ k: "Different titles", v: fmtNumber(st.distinctEntities) }, { k: `Most watched: ${top[0].name}`, v: fmtShort(top[0].value, u) }, ...(x.longest ? [{ k: "Longest sitting", v: `${fmtShort(x.longest.value, u)} · ${fmtDay(x.longest.day, { month: "short", day: "numeric" })}` }] : []), ...(busiest ? [busiest] : [])] });
    } else if (s.platform === "letterboxd") {
      out.push({ title: "By decade", rows: top.slice(0, 3).map((d) => ({ k: d.name, v: `${fmtNumber(d.count)} films` })), note: "Decade of each film's release year." });
      if (st.peakMonth) out.push({ title: "Busiest month", rows: [{ k: fmtMonth(st.peakMonth.month), v: fmtShort(st.peakMonth.value, u) }] });
    } else if (s.platform === "strava") {
      out.push({ title: "Activity types", rows: top.slice(0, 3).map((t) => ({ k: t.name, v: fmtShort(t.value, u) })) });
      const sx = x.strava;
      out.push({ title: "Sessions", rows: [{ k: "Average session", v: fmtShort(st.total / st.events, u) }, ...(x.longest ? [{ k: "Longest session", v: `${fmtShort(x.longest.value, u)} · ${fmtDay(x.longest.day, { month: "short", day: "numeric" })}` }] : []), ...(sx && sx.elapsedN === sx.activities ? [{ k: "Elapsed time (incl. stops)", v: fmtShort(sx.elapsedMs, u) }] : [])], note: sx?.distance || sx?.elevation ? undefined : "Time only: this export gave no distance or elevation with a stated unit." });
      if (sx?.distance) out.push({ title: "Distance", rows: [{ k: "Total", v: `${fmtKm(sx.distance.totalM)} (${fmtMiles(sx.distance.totalM)})` }, { k: "Average per activity", v: fmtKm(sx.distance.avgM) }, { k: "Longest", v: `${fmtKm(sx.distance.longest.m)} · ${sx.distance.longest.type}` }], note: sx.distance.n < sx.activities ? `Recorded for ${fmtNumber(sx.distance.n)} of ${fmtNumber(sx.activities)} activities.` : undefined });
      if (sx?.elevation) out.push({ title: "Elevation", rows: [{ k: "Total gain", v: fmtMetres(sx.elevation.totalM) }, { k: "Biggest climb", v: `${fmtMetres(sx.elevation.best.m)} · ${sx.elevation.best.type}` }] });
    }
  }
  return out;
}

export const hasHighlights = (s: SourceData) => highlights(s).length > 0;
