import { describe, expect, it } from "vitest";
import { chapterData, CHAPTERS, defaultLife, lifeSlides } from "../life";
import { buildSlides, demoConfig, demoSources, type RecapConfig } from "../recap";

const make = (platforms: string[], life = defaultLife()) => {
  const cfg: RecapConfig = { ...demoConfig(platforms.map((p) => `demo:${p}`)), life };
  return { cfg, live: demoSources(cfg) };
};

describe("Life Lore chapters", () => {
  it("builds intro, only the chapters that have data, and the summary; buildSlides delegates", () => {
    const { cfg, live } = make(["spotify", "github", "chatgpt"]);
    const ids = lifeSlides(cfg, live).map((s) => s.id);
    expect(ids[0]).toBe("intro"); expect(ids.at(-1)).toBe("summary");
    expect(ids).toEqual(expect.arrayContaining(["chapter:year", "chapter:entertained", "chapter:created", "chapter:explored", "chapter:active", "chapter:milestones", "chapter:identity"]));
    expect(buildSlides(cfg, live).map((s) => s.id)).toEqual(ids);
  });
  it("skips chapters with no relevant platform (no Netflix/Spotify → no 'entertained')", () => {
    const { cfg, live } = make(["github", "discord"]);
    expect(lifeSlides(cfg, live).some((s) => s.chapter === "entertained")).toBe(false);
    expect(lifeSlides(cfg, live).some((s) => s.chapter === "created")).toBe(true);
  });
  it("respects the chapter selection", () => {
    const { cfg, live } = make(["spotify", "github"], { chapters: ["year", "identity"], hideNames: false });
    expect(lifeSlides(cfg, live).map((s) => s.id)).toEqual(["intro", "chapter:year", "chapter:identity", "summary"]);
  });
  it("never sums units: each line carries its own platform unit text", () => {
    const { live } = make(["spotify", "github", "discord"]);
    const y = chapterData("year", live)!;
    if (y.kind !== "days") throw new Error("kind");
    expect(y.lines.map((l) => l.total).join("|")).toMatch(/hours.*events.*messages/);
    expect(y.lines).toHaveLength(3);
  });
  it("counts the union of active days (≤ the sum, ≥ the max) and withholds it for periods over a year", () => {
    const { live } = make(["spotify", "github"]);
    const y = chapterData("year", live)!;
    if (y.kind !== "days") throw new Error("kind");
    const per = live.map((s) => s.stats.activeDays);
    expect(y.days!).toBeGreaterThanOrEqual(Math.max(...per)); expect(y.days!).toBeLessThanOrEqual(per[0] + per[1]);
    const long = live.map((s) => ({ ...s, stats: { ...s.stats, periodDays: 1000 } }));
    expect((chapterData("year", long) as { days?: number }).days).toBeUndefined();
  });
  it("hideNames removes top-entry names but keeps counts", () => {
    const { live } = make(["spotify"]);
    const shown = JSON.stringify(chapterData("entertained", live, { hideNames: false }));
    const hidden = JSON.stringify(chapterData("entertained", live, { hideNames: true }));
    const top = live[0].stats.topEntities[0].name;
    expect(shown).toContain(top); expect(hidden).not.toContain(top); expect(hidden).toMatch(/different/);
  });
  it("rhythm uses unit-free shares in 0..1 and identity states a reason per platform", () => {
    const { live } = make(["spotify", "discord"]);
    const r = chapterData("active", live)!;
    if (r.kind !== "rhythm") throw new Error("kind");
    for (const row of r.rows) { expect(Math.max(...row.hours)).toBe(1); expect(row.hours.every((v) => v >= 0 && v <= 1)).toBe(true); }
    const id = chapterData("identity", live)!;
    if (id.kind !== "identity") throw new Error("kind");
    expect(id.rows.every((x) => x.name && x.why)).toBe(true);
  });
  it("returns nothing for empty sources and every chapter has a title", () => {
    expect(chapterData("year", [])).toBeUndefined();
    expect(CHAPTERS.every((c) => c.title && c.blurb)).toBe(true);
  });
});
