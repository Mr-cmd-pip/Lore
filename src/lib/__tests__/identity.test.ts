import { describe, expect, it } from "vitest";
import { analyze } from "../analytics";
import { cardFor, crossIdentity, identities, MIN_EVENTS, PRIORITY, TAGLINES } from "../identity";
import { PLATFORMS } from "../platforms";
import { demoConfig, demoSources, type SourceData } from "../recap";
import type { Rec } from "../types";

const demo = (...p: string[]) => demoSources(demoConfig(p.map((x) => `demo:${x}`)));
const tiny = (n: number): SourceData => {
  const recs: Rec[] = Array.from({ length: n }, (_, i) => ({ platform: "spotify", ts: Date.UTC(2026, 0, 1 + i), kind: "play", entity: "A", item: "x", value: 60000 }));
  return { key: "t", platform: "spotify", label: "Spotify", accent: "#fff", unit: PLATFORMS.spotify.unit, stats: analyze(recs, { tz: "UTC", unit: PLATFORMS.spotify.unit, period: { from: "2026-01-01", to: "2026-12-31" } }) } as SourceData;
};

describe("identity rules", () => {
  it("every rule states its rule text and evidence, and the headline is the first earned in priority order", () => {
    for (const s of demo("spotify", "github", "strava", "discord")) {
      const list = identities(s);
      expect(list.every((i) => i.rule && i.evidence && i.name.startsWith("The "))).toBe(true);
      const card = cardFor(s)!;
      const first = PRIORITY.find((id) => list.find((i) => i.id === id)?.earned);
      expect(card.id).toBe(first ?? "forming");
    }
  });
  it("GitHub builders are Builders; Strava with 3+ types is an Adventurer; Adventurer/Builder don't apply elsewhere", () => {
    const [gh] = demo("github"), [st] = demo("strava"), [sp] = demo("spotify");
    expect(identities(gh).find((i) => i.id === "builder")!.earned).toBe(cardFor(gh)!.id === "builder");
    expect(identities(st).find((i) => i.id === "adventurer")!.earned).toBe(true);
    expect(identities(sp).find((i) => i.id === "adventurer")!.earned).toBe(false);
    expect(identities(sp).find((i) => i.id === "builder")!.earned).toBe(false);
  });
  it("gives a neutral card, not a label, when there is too little data", () => {
    const c = cardFor(tiny(MIN_EVENTS - 1))!;
    expect(c).toMatchObject({ id: "forming", neutral: true, name: "Still Taking Shape" });
    expect(c.why).toMatch(/at least 20/);
  });
  it("Consistent One needs 6 full months with no month under half the busiest", () => {
    const [sp] = demo("spotify");
    const c = identities(sp).find((i) => i.id === "consistent")!;
    expect(c.rule).toMatch(/6 or more full months/);
    expect(c.evidence).toMatch(/full month/);
  });
  it("Multitasker uses days across 3+ platforms and is withheld for periods over a year", () => {
    expect(crossIdentity(demo("spotify", "github"))).toBeUndefined();
    const live = demo("spotify", "github", "netflix", "discord");
    const m = crossIdentity(live)!;
    expect(m.id).toBe("multitasker"); expect(m.earned).toBe(true); expect(m.evidence).toMatch(/3\+ platforms/);
    const long = live.map((s) => ({ ...s, stats: { ...s.stats, periodDays: 800 } }));
    expect(crossIdentity(long)).toMatchObject({ earned: false, evidence: expect.stringMatching(/longer than a year/) });
  });
  it("never uses language about intelligence, health, mind or sensitive traits", () => {
    const BAD = /intellig|\biq\b|smart|clever|mental|depress|anxi|disorder|adhd|autis|addict|obsess|lonely|health|diagnos|personality|neurotic|introvert|extrovert/i;
    const text = [...Object.values(TAGLINES), ...demo("spotify", "github", "strava", "discord", "chatgpt").flatMap((s) => [...identities(s), cardFor(s)!].flatMap((i) => [JSON.stringify(i)]))];
    for (const t of text) expect(t).not.toMatch(BAD);
  });
});
