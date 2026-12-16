import { describe, expect, it } from "vitest";
import { analyze } from "../analytics";
import { fingerprint, quality, validateDates } from "../diagnostics";
import { highlights } from "../highlights";
import { runJob } from "../importJob";
import { parseFiles } from "../parsers";
import { TextCounter } from "../parsers/text";
import { mergeAgg } from "../records";
import { buildSource, demoConfig } from "../recap";
import { demoRecords } from "../demo";
import type { FileEntry } from "../types";

const f = (name: string, data: unknown): FileEntry => ({ name, text: typeof data === "string" ? data : JSON.stringify(data) });
const sp = (ts: string, track: string, album: string | null, skipped: boolean | null | undefined, ms = 200000) =>
  ({ ts, ms_played: ms, master_metadata_track_name: track, master_metadata_album_artist_name: "A", master_metadata_album_album_name: album, ...(skipped === undefined ? {} : { skipped }) });
const stats = (recs: ReturnType<typeof demoRecords>) => analyze(recs, { tz: "UTC", unit: { kind: "duration", noun: "minutes" }, now: Date.UTC(2026, 5, 1) });

describe("spotify depth", () => {
  const rows = [sp("2025-01-01T10:00:00Z", "T1", "Alb1", true), sp("2025-01-02T10:00:00Z", "T1", "Alb1", false), sp("2025-01-03T10:00:00Z", "T1", "Alb1", null), sp("2025-01-04T10:00:00Z", "T2", "Alb2", false)];
  const p = parseFiles([f("Streaming_History_Audio_2025.json", rows)])!;
  const s = stats(p.result.records);
  it("ranks albums and replays", () => {
    expect(s.extras.topAlbums[0]).toMatchObject({ name: "Alb1", sub: "A", count: 3 });
    expect(s.extras.replays[0]).toMatchObject({ name: "T1", count: 3 });
  });
  it("computes skip rate only over rows that carry the flag", () => {
    expect(s.extras.skipRate).toEqual({ rate: 1 / 3, of: 3 });
    expect(p.result.missing.skipped).toBe(1);
  });
  it("reports skip info unavailable for the basic format", () => {
    const b = parseFiles([f("StreamingHistory0.json", [{ endTime: "2023-01-31 12:00", artistName: "B", trackName: "T", msPlayed: 1000 }])])!;
    expect(b.result.schema).toBe("spotify-basic");
    const st = stats(b.result.records);
    expect(st.extras.skipRate).toBeUndefined();
    const src = { ...buildSource("spotify", b.result.records, demoConfig()), stats: st };
    expect(highlights(src).find((x) => x.title === "Skip rate")?.note).toMatch(/Unavailable/);
  });
  it("tracks multiple years", () => {
    const s2 = stats([...p.result.records, { ...p.result.records[0], ts: Date.UTC(2024, 0, 1) }]);
    expect(s2.extras.yearly.map((y) => y.year)).toEqual(["2024", "2025"]);
  });
});

describe("github depth", () => {
  const ev = (type: string, payload: unknown) => ({ type, created_at: "2025-03-01T10:00:00Z", repo: { name: "me/x" }, payload });
  it("never turns push events into commits unless the payload says so", () => {
    const p = parseFiles([f("e.json", [ev("PushEvent", {}), ev("PushEvent", {})])])!;
    const s = stats(p.result.records);
    expect(s.extras.commits).toEqual({ total: 0, pushesCounted: 0, pushes: 2 });
    expect(highlights({ ...buildSource("github", [], demoConfig()), stats: s, platform: "github" })[1].note).toMatch(/Unavailable/);
    expect(p.result.missing.commits).toBe(2);
  });
  it("counts commits where reported and reads PR languages", () => {
    const p = parseFiles([f("e.json", [ev("PushEvent", { size: 3 }), ev("PushEvent", { commits: [{}, {}] }), ev("PullRequestEvent", { pull_request: { base: { repo: { language: "TypeScript" } } } })])])!;
    const s = stats(p.result.records);
    expect(s.extras.commits).toEqual({ total: 5, pushesCounted: 2, pushes: 2 });
    expect(s.extras.languages[0].name).toBe("TypeScript");
    expect(s.extras.kinds.map((k) => k.label)).toEqual(["Pushes", "Pull requests"]);
  });
});

describe("discord word counting", () => {
  const files = [f("messages/index.json", { "1": "general in S" }), f("messages/c1/messages.json", [
    { ID: "1", Timestamp: "2025-01-01 10:00:00+00:00", Contents: "hello hello world 😀 <:pog:123> https://x.com/secret" },
    { ID: "2", Timestamp: "2025-01-01 10:01:00+00:00", Contents: "hello again 😀" }])];
  it("is off by default", () => expect(parseFiles(files)!.result.aggregates).toBeUndefined());
  it("keeps counts only", () => {
    const r = parseFiles(files, { countWords: true })!.result;
    expect(r.aggregates!.words[0]).toEqual(["hello", 3]);
    expect(r.aggregates!.emojis).toContainEqual(["😀", 2]);
    expect(r.aggregates!.emojis).toContainEqual([":pog:", 1]);
    expect(JSON.stringify(r)).not.toMatch(/secret|hello again|x\.com/); // URLs and whole messages are never kept
    expect(r.aggregates!.words.map((w) => w[0])).not.toContain("https");
  });
  it("merges aggregates across imports", () => {
    const a = new TextCounter(); a.add("alpha alpha beta");
    const b = new TextCounter(); b.add("alpha gamma");
    expect(mergeAgg([a.result(), b.result(), undefined])!.words[0]).toEqual(["alpha", 3]);
  });
});

describe("import reliability", () => {
  it("drops impossible dates and reports them", () => {
    const p = parseFiles([f("a.json", [sp("1970-01-01T00:00:00Z", "t", "a", false), sp("2999-01-01T00:00:00Z", "t", "a", false), sp("2025-01-01T00:00:00Z", "t", "a", false)])])!;
    expect(p.result.records).toHaveLength(1);
    expect(p.result.warnings.join()).toMatch(/2 records had dates/);
    expect(validateDates(p.result).outOfRange).toBe(0);
  });
  it("grades data quality", () => {
    const p = parseFiles([f("a.json", [sp("2025-01-01T00:00:00Z", "t", "a", false), { ts: "bad", ms_played: 1, master_metadata_track_name: "x", master_metadata_album_artist_name: "y" }])])!;
    expect(p.quality.level).toBe("poor");
    expect(quality({ ...p.result, skipped: 0 }, 0).level).toBe("good");
  });
  it("fingerprints structure without values", () => {
    const fp = fingerprint([f("data/user123/file9.json", [{ secretName: "Matthew", nested: { a: 1 } }]), f("data/user456/file9.json", [{}]), f("x.csv", "colA,colB\nprivate,value")]);
    expect(fp).toContain("data/user#/file#.json ×2");
    expect(fp).toContain("secretName");
    expect(fp).toContain("colA,colB");
    expect(fp).not.toMatch(/Matthew|private/);
  });
  it("job pipeline recovers from a bad file next to a good one and explains unknown input", async () => {
    const ok = await runJob({ entries: [f("bad.json", "{oops"), f("Streaming_History_Audio_1.json", [sp("2025-01-01T00:00:00Z", "t", "a", false)])] });
    expect(ok.kind === "parsed" && ok.result.files.find((x) => x.name === "bad.json")).toMatchObject({ used: false, note: "not valid JSON" });
    const unk = await runJob({ entries: [f("weird.json", { a: { b: 1 } })] });
    expect(unk.kind).toBe("unrecognised");
  });
});

describe("large datasets", () => {
  it("parses and analyses 150k Spotify rows in reasonable time", () => {
    const base = Date.UTC(2024, 0, 1);
    const rows = Array.from({ length: 150_000 }, (_, i) => sp(new Date(base + i * 240_000).toISOString(), `T${i % 500}`, `Alb${i % 60}`, i % 5 === 0));
    const text = JSON.stringify(rows);
    const t0 = Date.now();
    const p = parseFiles([{ name: "Streaming_History_Audio_big.json", text }])!;
    const t1 = Date.now();
    const s = stats(p.result.records);
    const t2 = Date.now();
    console.log(`parse ${t1 - t0}ms, analyze ${t2 - t1}ms for ${p.result.records.length} rows`);
    expect(p.result.records).toHaveLength(150_000);
    expect(s.extras.yearly.length).toBe(2);
    expect(t1 - t0).toBeLessThan(8000);
    expect(t2 - t1).toBeLessThan(8000);
  }, 30_000); // wall-clock assertion inside stays at 8 s; the Vitest default of 5 s was flaky on a loaded laptop
});
