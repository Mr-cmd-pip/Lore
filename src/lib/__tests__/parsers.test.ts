import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { dedupe, isSafeEntryName, readZip } from "../files";
import { detectPlatform, parseFiles } from "../parsers";
import { csvColumns, parseCustom } from "../parsers/custom";

const f = (name: string, data: unknown) => ({ name, text: typeof data === "string" ? data : JSON.stringify(data) });

describe("spotify", () => {
  it("parses the extended history format and skips podcasts", () => {
    const files = [f("Streaming_History_Audio_2024.json", [
      { ts: "2024-03-01T23:30:00Z", ms_played: 180000, master_metadata_track_name: "Song A", master_metadata_album_artist_name: "Artist A" },
      { ts: "2024-03-02T10:00:00Z", ms_played: 5000, master_metadata_track_name: null, master_metadata_album_artist_name: null, episode_name: "Pod" },
    ])];
    expect(detectPlatform(files)?.id).toBe("spotify");
    const { result } = parseFiles(files)!;
    expect(result.records).toEqual([{ platform: "spotify", ts: Date.UTC(2024, 2, 1, 23, 30), kind: "play", entity: "Artist A", item: "Song A", value: 180000 }]);
    expect(result.warnings[0]).toMatch(/1 podcast/);
  });
  it("parses the basic StreamingHistory format as UTC", () => {
    const files = [f("StreamingHistory0.json", [{ endTime: "2023-01-31 12:00", artistName: "B", trackName: "T", msPlayed: 1000 }])];
    expect(parseFiles(files)!.result.records[0].ts).toBe(Date.UTC(2023, 0, 31, 12, 0));
  });
  it("counts malformed rows as skipped instead of guessing", () => {
    const files = [f("a.json", [{ ts: "nope", ms_played: 1000, master_metadata_track_name: "x", master_metadata_album_artist_name: "y" }, { ts: "2024-01-01T00:00:00Z", ms_played: 1000, master_metadata_track_name: "x", master_metadata_album_artist_name: "y" }])];
    const { result } = parseFiles(files)!;
    expect(result.skipped).toBe(1);
    expect(result.records).toHaveLength(1);
  });
});

describe("discord", () => {
  const index = f("messages/index.json", { "111": "general in Pixel Harbor", "222": "Direct Message with someone#0" });
  it("reads json channels, maps servers, anonymises DMs and never keeps message text", () => {
    const files = [index,
      f("messages/c111/messages.json", [{ ID: "1", Timestamp: "2024-05-01 20:15:00.123000+00:00", Contents: "secret", Attachments: "" }]),
      f("messages/c222/messages.json", [{ ID: "2", Timestamp: "2024-05-01 21:00:00+00:00", Contents: "hi", Attachments: "" }])];
    expect(detectPlatform(files)?.id).toBe("discord");
    const r = parseFiles(files)!.result.records;
    expect(r.map((x) => [x.entity, x.item])).toEqual([["Pixel Harbor", "general"], ["Direct messages", "DM"]]);
    expect(JSON.stringify(r)).not.toContain("secret");
  });
  it("reads the older messages.csv layout", () => {
    const files = [index, f("messages/c111/messages.csv", "ID,Timestamp,Contents,Attachments\n1,2022-01-01 10:00:00+00:00,hello,\n")];
    expect(parseFiles(files)!.result.records).toHaveLength(1);
  });
});

describe("github", () => {
  it("parses public events", () => {
    const files = [f("events.json", [{ type: "PushEvent", created_at: "2024-06-01T10:00:00Z", repo: { name: "me/app" } }, { type: "WatchEvent", created_at: "bad", repo: { name: "x/y" } }])];
    const { result } = parseFiles(files)!;
    expect(result.records).toHaveLength(1);
    expect(result.records[0]).toMatchObject({ entity: "me/app", item: "Pushes", value: 1 });
    expect(result.skipped).toBe(1);
  });
});

describe("unknown + custom", () => {
  it("falls through when nothing matches, then maps columns manually", () => {
    const csv = f("log.csv", "when,what,n\n2024-01-02,run,5\n2024-01-03,swim,x\n");
    expect(detectPlatform([csv])).toBeUndefined();
    expect(csvColumns(csv).columns).toEqual(["when", "what", "n"]);
    const r = parseCustom(csv, { ts: "when", entity: "what", value: "n", noun: "km" });
    expect(r.records).toHaveLength(1);
    expect(r.skipped).toBe(1);
  });
  it("returns nothing for empty input", () => expect(detectPlatform([f("x.json", [])])).toBeUndefined());
});

describe("safety + dedupe", () => {
  it("flags unsafe entry names", () => {
    for (const n of ["../x.json", "a/../../x.json", "/etc/x.json", "C:\\x.json", "a\\b.json"]) expect(isSafeEntryName(n)).toBe(false);
    expect(isSafeEntryName("messages/c1/messages.json")).toBe(true);
  });
  it("rejects a zip with a path traversal entry", async () => {
    const z = new JSZip();
    z.file("../evil.json", "[]");
    await expect(readZip(await z.generateAsync({ type: "arraybuffer" }))).rejects.toThrow(/unsafe path/);
  });
  it("reads only json/csv entries from a zip", async () => {
    const z = new JSZip();
    z.file("a/data.json", "[]");
    z.file("a/photo.png", "x");
    const out = await readZip(await z.generateAsync({ type: "arraybuffer" }));
    expect(out.map((e) => e.name)).toEqual(["a/data.json"]);
  });
  it("detects duplicate records", () => {
    const r = { platform: "github" as const, ts: 1, kind: "k", entity: "e", value: 1 };
    expect(dedupe([r, { ...r }, { ...r, ts: 2 }], [r])).toMatchObject({ duplicates: 2, fresh: [{ ts: 2 }] });
  });
});

import { parseTs } from "../parsers/util";
describe("parseTs is engine-safe", () => {
  it("normalises the shapes Safari is strict about", () => {
    expect(parseTs("2026-01-02")).toBe(Date.UTC(2026, 0, 2));
    expect(parseTs("2023-01-31 12:00:00.123456+00:00")).toBe(Date.UTC(2023, 0, 31, 12, 0, 0, 123));
    expect(parseTs("2023-01-31T12:00:00+0100")).toBe(Date.UTC(2023, 0, 31, 11, 0, 0));
    expect(parseTs("2023-01-31 12:00")).toBe(Date.UTC(2023, 0, 31, 12, 0, 0));
    expect(parseTs("2023-01-31T12:00:00Z")).toBe(Date.UTC(2023, 0, 31, 12, 0, 0));
    expect(parseTs("garbage")).toBeNaN();
  });
});
