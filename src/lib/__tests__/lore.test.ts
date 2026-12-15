import { describe, expect, it } from "vitest";
import { demoRecords } from "../demo";
import { compare, hash, lightCfg, loreprint, timeline, traits } from "../lore";
import { buildSource } from "../recap";
import type { Rec } from "../types";

const src = (platform: "spotify" | "github" | "discord", recs: Rec[], period: Parameters<typeof lightCfg>[1]) =>
  buildSource(platform, recs, lightCfg([platform], period, "UTC"));
const spot = demoRecords("spotify");
const real = (s: ReturnType<typeof src>) => ({ ...s, demo: false });

describe("compare", () => {
  it("refuses deltas when a period is unfinished, shorter, or data starts late, and says why", () => {
    const a = src("spotify", spot, { mode: "month", year: 2026, month: 2 });
    const b = src("spotify", spot, { mode: "month", year: 2026, month: 3 });
    const c = compare(a, b, "Feb", "Mar", "2026-12-15");
    expect(c.flags.join()).toMatch(/different lengths/);
    expect(c.comparable).toBe(false);
    expect(c.rows.find((r) => r.label === "Total")!.delta).toBeUndefined();
    expect(c.rows.find((r) => r.label === "Per active day")!.delta).toBeDefined();
  });
  it("gives deltas for like-for-like finished periods", () => {
    const a = src("spotify", spot, { mode: "month", year: 2026, month: 3 });
    const b = src("spotify", spot, { mode: "month", year: 2026, month: 5 });
    const c = compare(a, b, "Mar", "May", "2026-12-15", "2026-01-01");
    expect(c.comparable).toBe(true);
    expect(c.rows[0].delta).toMatch(/^[+−]\d+%$/);
  });
  it("flags unfinished periods", () => {
    const a = src("spotify", spot, { mode: "month", year: 2026, month: 10 });
    const b = src("spotify", spot, { mode: "month", year: 2026, month: 12 });
    expect(compare(a, b, "Oct", "Dec", "2026-12-15").flags.join()).toMatch(/isn't finished/);
  });
  it("flags a period that began before the data did", () => {
    const a = src("spotify", spot, { mode: "month", year: 2026, month: 3 });
    expect(compare(a, a, "Mar", "Mar", "2026-12-15", "2026-03-10").flags.join()).toMatch(/only starts on/);
  });
  it("won't compare empty periods or different units", () => {
    const a = src("spotify", spot, { mode: "year", year: 2026 });
    const empty = src("spotify", spot, { mode: "year", year: 2019 });
    expect(compare(a, empty, "2026", "2019", "2026-12-15").flags.join()).toMatch(/No data in 2019/);
    const d = src("discord", demoRecords("discord"), { mode: "year", year: 2026 });
    expect(compare(a, d, "x", "y", "2026-12-15").flags.join()).toMatch(/different units/);
  });
});

describe("timeline", () => {
  it("is chronological and covers each source separately", () => {
    const ev = timeline([src("spotify", spot, { mode: "year", year: 2026 }), src("github", demoRecords("github"), { mode: "year", year: 2026 })]);
    expect(ev.map((e) => e.day)).toEqual([...ev.map((e) => e.day)].sort());
    expect(new Set(ev.map((e) => e.source))).toEqual(new Set(["Spotify", "GitHub"]));
    expect(ev.some((e) => /first activity/i.test(e.text))).toBe(true);
  });
});

describe("traits", () => {
  it("each trait states a rule and evidence; builder only applies to GitHub", () => {
    const sp = traits(src("spotify", spot, { mode: "year", year: 2026 }));
    expect(sp.map((t) => t.id)).toContain("storyteller");
    for (const t of sp) { expect(t.rule.length).toBeGreaterThan(10); expect(t.evidence.length).toBeGreaterThan(3); }
    expect(sp.find((t) => t.id === "builder")!.earned).toBe(false);
    expect(sp.find((t) => t.id === "storyteller")!.earned).toBe(false);
    expect(traits(src("github", demoRecords("github"), { mode: "year", year: 2026 })).find((t) => t.id === "builder")!.evidence).toMatch(/%/);
  });
  it("empty data has no traits", () => expect(traits(src("spotify", [], { mode: "year", year: 2026 }))).toEqual([]));
});

describe("loreprint", () => {
  const s = [real(src("spotify", spot, { mode: "year", year: 2026 }))];
  it("is deterministic and depends on the data", () => {
    const a = loreprint(s, ["#f00", "#0f0"]), b = loreprint(s, ["#f00", "#0f0"]);
    expect(a).toEqual(b);
    const other = loreprint([real(src("spotify", spot.slice(0, 500), { mode: "year", year: 2026 }))], ["#f00"]);
    expect(other).not.toEqual(a);
  });
  it("uses the colours given and scales with size", () => {
    expect(new Set(loreprint(s, ["#123456"]).map((x) => x.fill))).toEqual(new Set(["#123456"]));
    expect(loreprint(s, ["#000"], 2000)[0].d).not.toBe(loreprint(s, ["#000"], 1000)[0].d);
  });
  it("draws nothing for empty data; hash is stable", () => {
    expect(loreprint([src("spotify", [], { mode: "year", year: 2026 })], ["#000"])).toEqual([]);
    expect(hash("lore")).toBe(hash("lore"));
    expect(hash("a")).not.toBe(hash("b"));
  });
});
