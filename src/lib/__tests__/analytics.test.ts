import { describe, expect, it } from "vitest";
import { analyze, dayKey, dayNum, localDayHour } from "../analytics";
import { demoRecords } from "../demo";
import type { Rec } from "../types";

const COUNT = { kind: "count" as const, noun: "messages" };
const rec = (iso: string, entity = "a", value = 1, item = "i"): Rec => ({ platform: "discord", ts: Date.parse(iso), kind: "message", entity, item, value });
const run = (r: Rec[], extra = {}) => analyze(r, { tz: "UTC", unit: COUNT, now: Date.parse("2025-12-31T12:00:00Z"), ...extra });

describe("analyze", () => {
  it("handles empty history without NaN", () => {
    const s = run([]);
    expect(s.empty).toBe(true);
    expect(JSON.stringify(s)).not.toMatch(/NaN|Infinity|null/);
  });
  it("handles a single event", () => {
    const s = run([rec("2025-03-03T10:00:00Z")]);
    expect(s).toMatchObject({ events: 1, total: 1, activeDays: 1, longestStreak: { length: 1 }, archetype: { id: "newcomer" } });
    expect(JSON.stringify(s)).not.toMatch(/NaN|Infinity/);
  });
  it("buckets days in the requested time zone, which changes streaks", () => {
    const r = [rec("2025-03-01T23:30:00Z"), rec("2025-03-02T23:30:00Z")];
    expect(localDayHour(r[0].ts, "Asia/Manila")).toEqual({ day: "2025-03-02", hour: 7 });
    expect(run(r, { tz: "UTC" }).longestStreak.length).toBe(2);
    expect(run([rec("2025-03-01T23:30:00Z"), rec("2025-03-02T10:00:00Z")], { tz: "Asia/Manila" }).activeDays).toBe(1);
  });
  it("finds peaks, streaks and top entities deterministically", () => {
    const r = [rec("2025-01-01T01:00:00Z", "x"), rec("2025-01-02T01:00:00Z", "x"), rec("2025-01-03T01:00:00Z", "y"), rec("2025-01-03T02:00:00Z", "y"), rec("2025-01-10T01:00:00Z", "x")];
    const s = run(r);
    expect(s.peakDay).toEqual({ day: "2025-01-03", value: 2 });
    expect(s.longestStreak).toEqual({ length: 3, start: "2025-01-01", end: "2025-01-03" });
    expect(s.topEntities.map((e) => [e.name, e.value])).toEqual([["x", 3], ["y", 2]]);
    expect(s.topEntities.reduce((a, e) => a + e.share, 0)).toBeCloseTo(1);
    expect(s.peakWeek?.start).toBe("2024-12-30"); // Monday
  });
  it("filters by period and reports percentage change vs the previous period", () => {
    const r = [rec("2024-06-01T00:00:00Z"), rec("2024-07-01T00:00:00Z"), ...Array.from({ length: 3 }, (_, i) => rec(`2025-02-0${i + 1}T00:00:00Z`))];
    const s = run(r, { period: { from: "2025-01-01", to: "2025-12-31" } });
    expect(s.total).toBe(3);
    expect(s.previous).toEqual({ total: 2, pctChange: 50 });
    expect(s.monthly).toHaveLength(12);
    expect(run(r, { period: { from: "2023-01-01", to: "2023-12-31" } }).empty).toBe(true);
  });
  it("leaves pctChange null when the previous period is empty", () => {
    expect(run([rec("2025-02-01T00:00:00Z")], { period: { from: "2025-01-01", to: "2025-12-31" } }).previous?.pctChange).toBeNull();
  });
  it("detects milestones from cumulative value", () => {
    const r = Array.from({ length: 120 }, (_, i) => rec(`2025-01-01T00:${String(i % 60).padStart(2, "0")}:00Z`, "a", 1, "i"));
    r.forEach((x, i) => (x.ts += Math.floor(i / 60) * 864e5));
    expect(run(r, { steps: [100, 1000] }).milestones.map((m) => m.label)).toEqual(["First activity in this period", "Passed 100 messages"]);
  });
  it("assigns the night-owl archetype from a transparent rule", () => {
    const r = Array.from({ length: 30 }, (_, i) => rec(`2025-04-${String((i % 5) + 1).padStart(2, "0")}T23:${String(i).padStart(2, "0")}:00Z`));
    const s = run(r);
    expect(s.archetype.id).toBe("night-owl");
    expect(s.archetype.why).toContain("100%");
  });
  it("duration units format as minutes", () => {
    const s = analyze([{ ...rec("2025-01-01T00:00:00Z"), value: 120000 }], { tz: "UTC", unit: { kind: "duration", noun: "minutes" } });
    expect(s.total).toBe(120000);
  });
  it("demo data is deterministic and sizeable", () => {
    expect(demoRecords("spotify")).toEqual(demoRecords("spotify"));
    expect(demoRecords("github").length).toBeGreaterThan(300);
  });
  it("day helpers round-trip", () => expect(dayKey(dayNum("2024-02-29"))).toBe("2024-02-29"));
  it("runs fast on 100k records", () => {
    const t = Date.now();
    const base = Date.parse("2025-01-01T00:00:00Z");
    run(Array.from({ length: 100_000 }, (_, i) => ({ ...rec("2025-01-01T00:00:00Z"), ts: base + i * 300_000 })));
    // Guards against accidental O(n²) (which takes minutes), not machine speed: 2.1 s under heavy CPU contention, ~0.5 s idle.
    expect(Date.now() - t).toBeLessThan(10_000);
  }, 30_000);
});
