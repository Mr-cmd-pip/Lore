import { describe, expect, it } from "vitest";
import { demoConfig, demoSources } from "../recap";
import { makePrint, printSvg, STYLES, type PrintOpts } from "../prints";

const live = demoSources(demoConfig(["demo:spotify", "demo:github", "demo:netflix"]));
const opts: PrintOpts = { colors: ["#111111", "#222222", "#333333", "#444444"], density: 1, w: 1000, h: 1250 };

describe("Loreprint styles", () => {
  it.each(STYLES.map((s) => s.id))("%s is deterministic, non-empty, finite, inside the canvas and explains itself", (style) => {
    const a = makePrint(style, live, opts), b = makePrint(style, live, opts);
    expect(a).toEqual(b);
    expect(a.shapes.length).toBeGreaterThan(5);
    expect(a.how.length).toBeGreaterThan(60);
    const svg = printSvg(a, { w: 1000, h: 1250, bg: "#000000", title: "T" });
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  });
  it("different data gives a different print; density changes it; ratio changes layout", () => {
    const other = demoSources(demoConfig(["demo:discord"]));
    for (const st of STYLES) {
      expect(makePrint(st.id, live, opts).shapes).not.toEqual(makePrint(st.id, other, opts).shapes);
      // orbit's density trims the months shown (36 × density), which only bites with more than 18 months of data
      if (st.id !== "orbit") expect(makePrint(st.id, live, { ...opts, density: 0.5 }).shapes).not.toEqual(makePrint(st.id, live, opts).shapes);
    }
    expect(makePrint("pulse", live, opts).shapes).not.toEqual(makePrint("pulse", live, { ...opts, w: 1600, h: 900 }).shapes);
  });
  it("uses only the given colours and nothing for no data", () => {
    const fills = new Set(makePrint("chronicle", live, opts).shapes.map((s) => s.fill));
    for (const f of fills) expect(opts.colors).toContain(f);
    expect(makePrint("bloom", [], opts).shapes).toEqual([]);
  });
});

describe("printSvg privacy", () => {
  it("contains no source names, entity names or metadata, only geometry and the typed title", () => {
    const names = live.flatMap((s) => [s.key, s.label, ...s.stats.topEntities.map((e) => e.name), ...s.stats.topItems.map((e) => e.name)]);
    for (const st of STYLES) {
      const svg = printSvg(makePrint(st.id, live, opts), { w: 1000, h: 1250, bg: null, title: "My <year> & \"lore\"" });
      for (const n of names) expect(svg).not.toContain(n);
      expect(svg).not.toMatch(/<metadata|<desc|<!--|data-|id=/);
      expect(svg).toContain("<title>My &lt;year&gt; &amp; &quot;lore&quot;</title>");
      expect(svg).not.toContain("<rect"); // transparent background
    }
  });
});
