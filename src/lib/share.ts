import { fmtNumber, fmtShort } from "./format";
import type { SourceData } from "./recap";

export interface ShareItem {
  key: string;
  group: string;
  label: string;
  /** Rendered exactly as a viewer will see it. */
  display: string;
  /** Potentially identifying (names of people, artists, channels). Off by default. */
  sensitive: boolean;
  value: string | number;
}

/** Every statistic the owner may publish, per source. Nothing outside this list can reach a public page. */
export function shareItems(sources: SourceData[]): ShareItem[] {
  const out: ShareItem[] = [];
  for (const s of sources) {
    const st = s.stats;
    if (st.empty || s.demo) continue; // demo data is never published
    const add = (k: string, label: string, display: string, sensitive = false, value: string | number = display) => out.push({ key: `${s.key}.${k}`, group: s.label, label, display, sensitive, value });
    add("total", "Total", fmtShort(st.total, s.unit), false, st.total);
    add("activeDays", "Active days", fmtNumber(st.activeDays), false, st.activeDays);
    if (st.longestStreak.length > 1) add("streak", "Longest streak", `${st.longestStreak.length} days`, false, st.longestStreak.length);
    add("archetype", "Lore Identity", `${st.archetype.name}: ${st.archetype.why}`, false, st.archetype.name);
    if (st.peakMonth) add("peakMonth", "Peak month", `${st.peakMonth.month} (${fmtShort(st.peakMonth.value, s.unit)})`, false, st.peakMonth.month);
    if (st.topEntities[0]) add("topEntity", `Top ${s.platform === "spotify" ? "artist" : s.platform === "discord" ? "channel" : "repository"}`, st.topEntities[0].name, true, st.topEntities[0].name);
  }
  return out;
}

/** The payload stored in share_links.approved_stats: only chosen keys, only their values. */
export function approvedPayload(items: ShareItem[], chosen: Set<string>) {
  const picked = items.filter((i) => chosen.has(i.key));
  return { keys: picked.map((i) => i.key), stats: Object.fromEntries(picked.map((i) => [i.key, { group: i.group, label: i.label, display: i.display }])) };
}

export interface PublicRecap { locked: boolean; name?: string; visibility?: string; keys?: string[]; stats?: Record<string, { group: string; label: string; display: string }> }
