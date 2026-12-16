import { describe, expect, it } from "vitest";
import { analyze } from "../analytics";
import { parseFiles } from "../parsers";
import { PLATFORMS } from "../platforms";
import { buildSlides, demoConfig, demoSources } from "../recap";
import { highlights } from "../highlights";
import type { FileEntry } from "../types";

const csv = (head: string, rows: string[]): FileEntry => ({ name: "activities.csv", text: [`Activity ID,${head}`, ...rows.map((r, i) => `${i + 1},${r}`)].join("\n") });
const D = (d: number) => `"Jan ${d}, 2025, 7:00:00 AM"`;
const parse = (file: FileEntry) => parseFiles([file])!.result;
const stats = (file: FileEntry) => analyze(parse(file).records, { tz: "UTC", unit: PLATFORMS.strava.unit });

describe("strava distance units", () => {
  it("proves metres when two Distance columns differ by ~1000× (km vs m)", () => {
    const r = parse(csv("Activity Date,Activity Type,Elapsed Time,Distance,Moving Time,Distance", [`${D(1)},Run,3000,5.0,2900,5000`, `${D(2)},Run,3000,10.0,2900,10050`]));
    expect(r.records.map((x) => x.dist)).toEqual([5000, 10050]);
    expect(r.warnings.join(" ")).toMatch(/identified as metres/);
  });
  it("proves metres when the first column is miles (~1609×)", () => {
    const r = parse(csv("Activity Date,Activity Type,Elapsed Time,Distance,Moving Time,Distance", [`${D(1)},Run,3000,3.1,2900,4989`, `${D(2)},Run,3000,6.2,2900,9978`]));
    expect(r.records[0].dist).toBe(4989);
  });
  it("refuses to guess when a single Distance column has no unit", () => {
    const r = parse(csv("Activity Date,Activity Type,Elapsed Time,Distance,Moving Time", [`${D(1)},Run,3000,5.0,2900`]));
    expect(r.records[0].dist).toBeUndefined();
    expect(r.warnings.join(" ")).toMatch(/no unit/);
  });
  it("refuses when two columns don't match a known unit pair", () => {
    const r = parse(csv("Activity Date,Activity Type,Elapsed Time,Distance,Moving Time,Distance", [`${D(1)},Run,3000,5,2900,5300`]));
    expect(r.records[0].dist).toBeUndefined();
    expect(r.warnings.join(" ")).toMatch(/couldn't be proven/);
  });
  it("honours stated units (km, mi) and feet for elevation", () => {
    const km = parse(csv("Activity Date,Activity Type,Moving Time,Distance (km),Elevation Gain (ft)", [`${D(1)},Run,2900,5,100`]));
    expect(km.records[0]).toMatchObject({ dist: 5000 });
    expect(km.records[0].elev).toBeCloseTo(30.48);
    const mi = parse(csv("Activity Date,Activity Type,Moving Time,Distance (mi)", [`${D(1)},Run,2900,1`]));
    expect(mi.records[0].dist).toBeCloseTo(1609.344);
  });
  it("plain elevation is assumed metres and says so", () => {
    const r = parse(csv("Activity Date,Activity Type,Moving Time,Distance (m),Elevation Gain", [`${D(1)},Run,2900,5000,42`]));
    expect(r.records[0].elev).toBe(42);
    expect(r.warnings.join(" ")).toMatch(/assumed to be metres/);
  });
});

describe("strava invalid and partial data", () => {
  const file = csv("Activity Date,Activity Type,Elapsed Time,Moving Time,Distance (m),Elevation Gain (m)", [
    `${D(1)},Run,3000,2900,5000,50`,
    `${D(2)},Run,3000,,-4,abc`,        // invalid distance/elevation, no moving time
    `${D(3)},Ride,4000,3900,,200`,      // no distance
    `${D(4)},Ride,4000,3900,40000,`,    // no elevation
    `${D(5)},Run,100,100,9999999,99999`, // implausible
  ]);
  it("keeps the activity but leaves bad fields undefined, never zero", () => {
    const r = parse(file);
    expect(r.records).toHaveLength(5);
    expect(r.records[1]).toMatchObject({ value: 3000000, elapsed: 3000000 });
    expect(r.records[1].dist).toBeUndefined();
    expect(r.records[1].elev).toBeUndefined();
    expect(r.records[1].mv).toBeUndefined(); // fell back to elapsed: not a true moving time
    expect(r.records[4].dist).toBeUndefined();
    expect(r.missing.distance).toBe(3); // -4, blank, implausible: counted, not invented
  });
  it("totals cover only activities that have the field; speed only where both exist", () => {
    const x = stats(file).extras.strava!;
    expect(x.activities).toBe(5);
    expect(x.distance).toMatchObject({ n: 2, totalM: 45000, avgM: 22500 });
    expect(x.distance!.longest).toMatchObject({ m: 40000, type: "Ride" });
    expect(x.elevation).toMatchObject({ n: 2, totalM: 250 });
    expect(x.byType.find((t) => t.type === "Run")!.speed).toBeUndefined(); // < 3 activities with distance and moving time
  });
  it("average speed = distance ÷ moving time, per type", () => {
    const rows = [1, 2, 3].map((d) => `${D(d)},Run,4000,3600,10000,10`); // 10 km in 1 h
    const run = stats(csv("Activity Date,Activity Type,Elapsed Time,Moving Time,Distance (m),Elevation Gain (m)", rows)).extras.strava!.byType[0];
    expect(run.speed!.mps * 3.6).toBeCloseTo(10);
  });
  it("no distance or elevation columns → no distance/elevation stats or slides", () => {
    const s = stats(csv("Activity Date,Activity Type,Moving Time", [`${D(1)},Run,2900`, `${D(2)},Ride,2900`]));
    expect(s.extras.strava!.distance).toBeUndefined();
    expect(s.extras.strava!.elevation).toBeUndefined();
  });
});

describe("strava slides", () => {
  it("demo data produces distance, elevation and mix slides; hiding works", () => {
    const cfg = demoConfig(["demo:strava"]), src = demoSources(cfg);
    const kinds = buildSlides(cfg, src).map((x) => x.kind);
    expect(kinds).toEqual(expect.arrayContaining(["distance", "elevation", "types"]));
    expect(buildSlides({ ...cfg, hidden: ["distance"] }, src).some((x) => x.kind === "distance")).toBe(false);
    expect(highlights(src[0]).map((h) => h.title)).toEqual(expect.arrayContaining(["Distance", "Elevation"]));
  });
  it("other platforms never get the Strava slides", () => {
    const cfg = demoConfig(["demo:spotify"]);
    expect(buildSlides(cfg, demoSources(cfg)).some((x) => ["distance", "elevation", "types"].includes(x.kind))).toBe(false);
  });
  it("a Strava file without a provable distance unit gets no distance slide", () => {
    const stats2 = stats(csv("Activity Date,Activity Type,Moving Time,Distance", [`${D(1)},Run,2900,5`, `${D(2)},Ride,2900,20`]));
    const src = [{ key: "strava:x", platform: "strava" as const, label: "Strava", accent: "#fff", unit: PLATFORMS.strava.unit, stats: stats2 }];
    expect(buildSlides(demoConfig(["strava:x"]), src as never).some((x) => x.kind === "distance")).toBe(false);
  });
});
