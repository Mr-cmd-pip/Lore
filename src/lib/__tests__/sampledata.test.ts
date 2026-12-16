import fs from "node:fs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { detectPlatform, parseFiles } from "../parsers";

// The fictional files in sample-data/ (made by scripts/make-sample-data.mjs) must keep importing through the real parsers.
const rd = (p: string) => ({ name: p.split("/").pop()!, text: fs.readFileSync(`sample-data/${p}`, "utf8") });
const dir = (d: string) => fs.readdirSync(`sample-data/${d}`).filter((n) => /\.(json|csv)$/.test(n)).sort().map((n) => rd(`${d}/${n}`));

describe("sample-data imports", () => {
  const cases: [string, ReturnType<typeof dir>, number][] = [
    ["spotify", dir("spotify"), 5500], ["github", dir("github"), 600], ["netflix", dir("netflix"), 1000],
    ["chatgpt", dir("chatgpt"), 400], ["youtube", dir("youtube"), 1400], ["letterboxd", dir("letterboxd"), 150], ["strava", dir("strava"), 300],
  ];
  for (const [id, files, min] of cases) {
    it(`${id} is detected and parsed`, () => {
      expect(detectPlatform(files)?.id).toBe(id);
      const r = parseFiles(files)!;
      expect(r.result.records.length).toBeGreaterThan(min);
      expect(r.result.skipped).toBeLessThan(r.result.records.length * 0.02);
    });
  }
  it("strava distance is recognised (km column then metres column)", () => {
    const r = parseFiles(dir("strava"))!.result;
    expect(r.records.filter((x) => x.dist).length).toBeGreaterThan(300);
  });
  it("discord package: channels are named and counts opt-in only", async () => {
    const z = await JSZip.loadAsync(fs.readFileSync("sample-data/discord/discord-package.zip"));
    const files = await Promise.all(Object.values(z.files).filter((f) => !f.dir).map(async (f) => ({ name: f.name, text: await f.async("string") })));
    const r = parseFiles(files)!;
    expect(r.platform).toBe("discord");
    expect(r.result.records.length).toBeGreaterThan(2000);
    expect(new Set(r.result.records.map((x) => x.entity))).toContain("Fictional Guild");
    expect(r.result.aggregates).toBeUndefined();
  });
  it("edge cases never crash and are not misdetected", () => {
    for (const n of ["malformed.json", "empty.csv", "unknown-columns.csv", "notes.txt"]) expect(parseFiles([rd(`edge-cases/${n}`)]), n).toBeUndefined();
    const bad = parseFiles([rd("edge-cases/spotify-bad-rows.json")])!;
    expect(bad.result.records.length).toBeLessThanOrEqual(2); // the good row (and possibly the out-of-range one, which validateDates flags)
    expect(bad.result.skipped).toBeGreaterThanOrEqual(3);
  });
});
