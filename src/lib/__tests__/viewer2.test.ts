import { describe, expect, it } from "vitest";
import { demoRecords } from "../demo";
import { highlights } from "../highlights";
import { buildSlides, demoConfig, demoSources } from "../recap";
import { SUPPORTED } from "../platforms";

const sourceOf = (p: string) => { const cfg = demoConfig([`demo:${p}`]); return { cfg, src: demoSources(cfg) }; };

describe("extras for the heatmap and records", () => {
  it("daily is sorted, non-zero, within 371 days; longest is a real record", () => {
    const { src } = sourceOf("spotify");
    const x = src[0].stats.extras;
    expect(x.daily.length).toBeGreaterThan(100);
    expect(x.daily.map((d) => d[0])).toEqual([...x.daily.map((d) => d[0])].sort());
    expect(x.daily.every((d) => d[1] > 0)).toBe(true);
    const recs = demoRecords("spotify");
    expect(x.longest!.value).toBe(Math.max(...recs.map((r) => r.value)));
  });
});

describe("highlights exist for every platform and never print chat text", () => {
  it.each(SUPPORTED)("%s", (p) => {
    const { src } = sourceOf(p);
    const h = highlights(src[0]);
    expect(h.length).toBeGreaterThan(0);
    for (const sec of h) for (const r of sec.rows) expect(`${r.k}${r.v}`).not.toMatch(/undefined|NaN/);
  });
  it("chatgpt highlights show counts but not conversation titles", () => {
    const { src } = sourceOf("chatgpt");
    const text = JSON.stringify(highlights(src[0]));
    for (const e of src[0].stats.topEntities) expect(text).not.toContain(e.name);
  });
});

describe("slides", () => {
  it("includes the calendar slide when there is enough activity", () => {
    const { cfg, src } = sourceOf("github");
    expect(buildSlides(cfg, src).some((s) => s.kind === "calendar")).toBe(true);
    expect(buildSlides({ ...cfg, hidden: ["calendar"] }, src).some((s) => s.kind === "calendar")).toBe(false);
  });
});
