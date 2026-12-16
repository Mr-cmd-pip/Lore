import { fmtNumber, pct } from "./format";
import { traits } from "./lore";
import type { SourceData } from "./recap";

/**
 * Lore Identity: labels for activity patterns, assigned by fixed, published rules over the numbers in the selected data.
 * They describe how the data looks. They say nothing about intelligence, health, character or any personal trait.
 */
export type IdentityId = "builder" | "storyteller" | "adventurer" | "night-owl" | "consistent" | "collector" | "explorer" | "curator" | "completionist" | "multitasker" | "forming";
export interface Identity { id: IdentityId; name: string; tagline: string; rule: string; earned: boolean; evidence: string }

export const TAGLINES: Record<IdentityId, string> = {
  builder: "You made things.", storyteller: "You had plenty to say.", adventurer: "You went in more than one direction.", "night-owl": "Your activity peaks after dark.",
  consistent: "You kept a steady rhythm.", collector: "You gathered a wide range.", explorer: "You kept finding something new.", curator: "You know what you like.",
  completionist: "You showed up almost every day.", multitasker: "You were busy on several fronts at once.", forming: "Your lore is still taking shape.",
};
/** First earned identity in this order becomes the card's headline. Order is part of the published rules. */
export const PRIORITY: IdentityId[] = ["builder", "storyteller", "adventurer", "night-owl", "consistent", "collector", "explorer", "curator", "completionist"];
const NAMES: Record<IdentityId, string> = { builder: "The Builder", storyteller: "The Storyteller", adventurer: "The Adventurer", "night-owl": "The Night Owl", consistent: "The Consistent One", collector: "The Collector", explorer: "The Explorer", curator: "The Curator", completionist: "The Completionist", multitasker: "The Multitasker", forming: "Still Taking Shape" };
export const MIN_EVENTS = 20;

/** Identities for one platform's data. */
export function identities(s: SourceData): Identity[] {
  const st = s.stats;
  if (st.empty) return [];
  const mk = (id: IdentityId, rule: string, earned: boolean, evidence: string): Identity => ({ id, name: NAMES[id], tagline: TAGLINES[id], rule, earned, evidence });
  const base = new Map(traits(s).map((t) => [t.id, t]));
  const fromTrait = (tid: string, id: IdentityId) => { const t = base.get(tid)!; return mk(id, t.rule, t.earned, t.evidence); };
  const m = st.monthly.filter((q) => q.month !== st.partialMonth), max = Math.max(1, ...m.map((q) => q.value)), low = m.length ? Math.min(...m.map((q) => q.value)) : 0;
  const types = st.extras.strava?.byType.filter((t) => t.count >= 5).length ?? 0;
  return [
    fromTrait("builder", "builder"),
    fromTrait("storyteller", "storyteller"),
    mk("adventurer", "Strava only: 3 or more activity types with at least 5 activities each", s.platform === "strava" && types >= 3, s.platform === "strava" ? `${types} activity type${types === 1 ? "" : "s"} with 5+ activities` : "Only applies to Strava data"),
    fromTrait("night-owl", "night-owl"),
    mk("consistent", "6 or more full months, and no month below half of your busiest month", m.length >= 6 && low >= max / 2, m.length >= 6 ? `quietest month was ${pct(low / max)} of your busiest, over ${m.length} full months` : `${m.length} full month${m.length === 1 ? "" : "s"} so far; needs 6`),
    fromTrait("collector", "collector"),
    fromTrait("explorer", "explorer"),
    fromTrait("curator", "curator"),
    fromTrait("completionist", "completionist"),
  ];
}

/** Multitasker needs more than one platform: it uses days (unit-free), never summed units. Only the last 371 days are visible, so it is withheld for longer periods. */
export function crossIdentity(live: SourceData[]): Identity | undefined {
  const src = live.filter((s) => !s.stats.empty);
  if (src.length < 3) return undefined;
  const rule = "On 30% or more of days you were active on 3 or more platforms (needs 3+ platforms and a period of up to a year)";
  if (src.some((s) => s.stats.periodDays > 371)) return { id: "multitasker", name: NAMES.multitasker, tagline: TAGLINES.multitasker, rule, earned: false, evidence: "not assessed: the period is longer than a year" };
  const per = new Map<string, number>();
  for (const s of src) for (const [d] of s.stats.extras.daily) per.set(d, (per.get(d) ?? 0) + 1);
  const days = Math.max(1, Math.max(...src.map((s) => s.stats.periodDays)));
  const multi = [...per.values()].filter((n) => n >= 3).length;
  return { id: "multitasker", name: NAMES.multitasker, tagline: TAGLINES.multitasker, rule, earned: multi / days >= 0.3, evidence: `${fmtNumber(multi)} of ${fmtNumber(days)} days (${pct(multi / days)}) had activity on 3+ platforms` };
}

export interface IdentityCardData { id: IdentityId; name: string; tagline: string; why: string; evidence: string[]; platform: string; accent: string; neutral: boolean }

/** The headline identity for one platform, or the neutral "Still taking shape" card when there isn't enough data. */
export function cardFor(s: SourceData, extra?: Identity): IdentityCardData | undefined {
  const st = s.stats;
  if (st.empty) return undefined;
  const list = [...identities(s), ...(extra ? [extra] : [])];
  const earned = list.filter((i) => i.earned);
  if (st.events < MIN_EVENTS) return { id: "forming", name: NAMES.forming, tagline: TAGLINES.forming, why: `Only ${st.events} event${st.events === 1 ? "" : "s"} so far. Identities need at least ${MIN_EVENTS} to mean anything.`, evidence: [], platform: s.label, accent: s.accent, neutral: true };
  const head = PRIORITY.map((id) => earned.find((i) => i.id === id)).find(Boolean);
  if (!head) return { id: "forming", name: NAMES.forming, tagline: TAGLINES.forming, why: "None of the identity rules matched this data yet. That is normal: they describe distinct patterns, not everyone.", evidence: [], platform: s.label, accent: s.accent, neutral: true };
  return { id: head.id, name: head.name, tagline: head.tagline, why: `Because ${head.rule[0].toLowerCase()}${head.rule.slice(1)}.`, evidence: [head.evidence, ...earned.filter((i) => i.id !== head.id).slice(0, 2).map((i) => `also: ${i.name.replace(/^The /, "")}`)], platform: s.label, accent: s.accent, neutral: false };
}
