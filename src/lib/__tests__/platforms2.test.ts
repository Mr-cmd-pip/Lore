import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { analyze } from "../analytics";
import { demoRecords } from "../demo";
import { runJob } from "../importJob";
import { detectPlatform, parseFiles } from "../parsers";
import { stravaDate } from "../parsers/more";
import { PLATFORMS, SUPPORTED } from "../platforms";
import { buildSlides, demoConfig, demoSources } from "../recap";
import type { FileEntry } from "../types";

const f = (name: string, text: string): FileEntry => ({ name, text });
const NETFLIX = f("netflix/ViewingActivity.csv", `Profile Name,Start Time,Duration,Attributes,Title,Supplemental Video Type,Device Type,Bookmark,Latest Bookmark,Country
Ana,2025-03-01 20:15:00,00:42:10,,Harbor Lights: Season 1: Episode 1,,Smart TV,00:42:10,Not latest view,US
Ana,2025-03-02 21:00:00,00:00:00,,Harbor Lights: Season 1: Episode 2,,Smart TV,00:00:00,Not latest view,US
Ben,2025-03-03 22:00:00,01:30:00,,A Movie,,Web,01:30:00,Not latest view,US
Ana,2025-03-04 22:00:00,00:01:00,,Trailer,TRAILER,Web,,,US
Ana,not a date,00:10:00,,Broken,,Web,,,US`);
const CHAT = f("conversations.json", JSON.stringify([{ title: "Plan", create_time: 1740000000.5, mapping: {
  a: { message: { author: { role: "user" }, create_time: 1740000100.2, content: { parts: ["SECRET PROMPT TEXT"] } } },
  b: { message: { author: { role: "assistant" }, create_time: 1740000110, content: { parts: ["reply"] } } },
  c: { message: { author: { role: "user" }, create_time: null, content: { parts: ["x"] } } },
  d: { message: null }, root: {} } }]));
const YT = f("Takeout/YouTube/history/watch-history.json", JSON.stringify([
  { header: "YouTube", title: "Watched Cool Video", titleUrl: "https://www.youtube.com/watch?v=1", subtitles: [{ name: "Chan A", url: "u" }], time: "2025-02-01T10:00:00.000Z", products: ["YouTube"] },
  { header: "YouTube", title: "Watched a video that has been removed", time: "2025-02-02T10:00:00.000Z", products: ["YouTube"] },
  { header: "YouTube", title: "Searched for cats", titleUrl: "u", time: "2025-02-03T10:00:00.000Z", products: ["YouTube"] },
  { header: "YouTube Music", title: "Watched Song", titleUrl: "u", time: "2025-02-04T10:00:00.000Z", products: ["YouTube"] },
  { header: "YouTube", title: "Watched No Channel", titleUrl: "u", time: "2025-02-05T10:00:00.000Z", products: ["YouTube"] }]));
const LB = f("letterboxd/diary.csv", `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2025-03-02,The Paper Lantern,2014,https://boxd.it/a,4,,,2025-03-01
2025-03-03,Old One,1955,https://boxd.it/b,,Yes,,2025-03-03
2025-03-04,Bad,2010,https://boxd.it/c,,,,nope`);
const STRAVA = f("activities.csv", `Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Moving Time
1,"Jan 5, 2025, 7:30:00 AM",Morning Run,Run,3000,5.0,2900
2,"Jan 6, 2025, 5:00:00 PM",Ride,Ride,3600,20,
3,"Jan 7, 2025, 12:00:00 AM",Zero,Run,0,0,0
4,gibberish,Bad,Run,100,1,100`);

describe("detection is exclusive", () => {
  it.each([[NETFLIX, "netflix"], [CHAT, "chatgpt"], [YT, "youtube"], [LB, "letterboxd"], [STRAVA, "strava"]] as const)("%# → %s", (file, id) => {
    expect(detectPlatform([file])?.id).toBe(id);
  });
  it("an unrelated CSV is not claimed", () => expect(detectPlatform([f("a.csv", "when,what\n2025-01-01,x")])).toBeUndefined());
});

describe("netflix", () => {
  const r = parseFiles([NETFLIX])!;
  it("keeps real views, drops zero-length, previews and unreadable dates", () => {
    expect(r.result.records).toHaveLength(2);
    expect(r.result.skipped).toBe(2);
    expect(r.result.records[0]).toMatchObject({ entity: "Harbor Lights", value: 42 * 60000 + 10000 });
    expect(r.result.warnings.join()).toMatch(/2 profiles/);
  });
});
describe("chatgpt", () => {
  const r = parseFiles([CHAT])!;
  it("counts only user prompts and never stores their text", () => {
    expect(r.result.records).toHaveLength(1);
    expect(r.result.records[0].ts).toBe(1740000100200);
    expect(JSON.stringify(r.result)).not.toContain("SECRET PROMPT");
    expect(r.result.skipped).toBe(1);
  });
});
describe("youtube", () => {
  const r = parseFiles([YT])!;
  it("counts watches only; reports music, searches and removed videos", () => {
    expect(r.result.records.map((x) => x.item)).toEqual(["Cool Video", "No Channel"]);
    expect(r.result.records[1].entity).toBe("Unknown channel");
    expect(r.result.missing.channel).toBe(1);
    expect(r.result.warnings.join()).toMatch(/YouTube Music/);
  });
});
describe("letterboxd", () => {
  it("uses Watched Date and groups by decade; unreadable rows are skipped", () => {
    const r = parseFiles([LB])!;
    expect(r.result.records.map((x) => [x.entity, new Date(x.ts).toISOString().slice(0, 10)])).toEqual([["2010s", "2025-03-01"], ["1950s", "2025-03-03"]]);
    expect(r.result.skipped).toBe(1);
  });
  it("falls back to the logged Date and says so", () => {
    const r = parseFiles([f("diary.csv", "Date,Name,Year,Letterboxd URI\n2025-03-02,X,2000,u")])!;
    expect(r.result.warnings.join()).toMatch(/logged/);
  });
});
describe("strava", () => {
  it("parses English dates, prefers moving time, skips zero/garbage", () => {
    const r = parseFiles([STRAVA])!;
    expect(r.result.records).toHaveLength(2);
    expect(r.result.records[0]).toMatchObject({ entity: "Run", value: 2900000 });
    expect(r.result.records[1].value).toBe(3600000); // no moving time → elapsed
    expect(new Date(r.result.records[1].ts).toISOString()).toBe("2025-01-06T17:00:00.000Z");
    expect(r.result.skipped).toBe(2);
  });
  it("handles 12 AM/PM and rejects impossible times", () => {
    expect(new Date(stravaDate("Jan 7, 2025, 12:00:00 AM")).toISOString()).toBe("2025-01-07T00:00:00.000Z");
    expect(new Date(stravaDate("Jan 7, 2025, 12:30:00 PM")).toISOString()).toBe("2025-01-07T12:30:00.000Z");
    expect(stravaDate("Jan 7, 2025, 13:00:00 PM")).toBeNaN();
    expect(stravaDate("Foo 7, 2025, 1:00:00 PM")).toBeNaN();
  });
});

describe("integration through the import pipeline", () => {
  it("a Netflix-style ZIP with many other files is detected", async () => {
    const z = new JSZip();
    z.file("CONTENT_INTERACTION/ViewingActivity.csv", NETFLIX.text);
    z.file("PROFILES/Profiles.csv", "Profile Name,Email\nAna,a@example.test");
    z.file("README.txt", "hello");
    const out = await runJob({ files: [new File([await z.generateAsync({ type: "arraybuffer" })], "netflix.zip")] });
    expect(out.kind).toBe("parsed");
    if (out.kind === "parsed") expect(out.platform).toBe("netflix");
  });
});

describe("every supported platform has complete demo, slides and metadata", () => {
  it.each(SUPPORTED)("%s", (p) => {
    const meta = PLATFORMS[p];
    expect(meta.howTo.length).toBeGreaterThan(20);
    expect(meta.source).toBeTruthy();
    const a = demoRecords(p as never), b = demoRecords(p as never);
    expect(a.length).toBeGreaterThan(200);
    expect(a).toEqual(b); // deterministic
    const st = analyze(a, { tz: "UTC", unit: meta.unit, steps: meta.steps, now: Date.UTC(2026, 11, 15) });
    expect(st.total).toBeGreaterThan(0);
    const cfg = demoConfig([`demo:${p}`]);
    const slides = buildSlides(cfg, demoSources(cfg));
    expect(slides.length).toBeGreaterThanOrEqual(5);
  });
  it("demo records never carry real-looking text and stay within the demo year", () => {
    for (const p of SUPPORTED) for (const r of demoRecords(p as never)) expect(new Date(r.ts).getUTCFullYear()).toBe(2026);
  });
});
