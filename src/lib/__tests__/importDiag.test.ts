import { describe, expect, it } from "vitest";
import { extent } from "../format";
import { diagnose } from "../importDiag";
import type { ParseResult, Rec } from "../types";

const rec = (d: number, x: Partial<Rec> = {}): Rec => ({ platform: "strava", ts: Date.UTC(2026, 0, d), kind: "Run", entity: "Run", value: 1, ...x });
const res = (records: Rec[], x: Partial<ParseResult> = {}): ParseResult => ({ records, skipped: 0, warnings: [], schema: "t", missing: {}, files: [], ...x });

describe("diagnose", () => {
  it("reports coverage, counts and the stats the fields actually support", () => {
    const r = [rec(1, { dist: 5000 }), rec(3, { dist: 6000, elev: 40 })];
    const d = diagnose("strava", res(r, { skipped: 2 }), r.slice(1), 1);
    expect(d.coverage).toEqual({ from: "2026-01-01", to: "2026-01-03", days: 3, activeDays: 2 });
    expect([d.processed, d.fresh, d.duplicates, d.skipped]).toEqual([2, 1, 1, 2]);
    expect(d.stats).toContain("Distance and pace by activity type");
    expect(d.stats).toContain("Elevation gain");
  });
  it("doesn't claim distance when no record has it, and lists missing fields and unused files", () => {
    const r = [rec(1), rec(2)];
    const d = diagnose("strava", res(r, { missing: { distance: 2, elevation: 0 }, files: [{ name: "x.csv", used: false, rows: 0, note: "no header" }] }), r, 0);
    expect(d.stats.join()).not.toMatch(/Distance|Elevation/);
    expect(d.unsupported).toEqual([{ field: "distance", rows: 2 }]);
    expect(d.ignoredFiles).toEqual([{ name: "x.csv", note: "no header" }]);
  });
  it("warns on a sparse long span and on poor quality, and handles no records", () => {
    const r = [rec(1), { ...rec(1), ts: Date.UTC(2026, 11, 1) }];
    expect(diagnose("strava", res(r), r, 0).warnings.join()).toMatch(/partial export/);
    expect(diagnose("strava", res(r), r, 0, { total: 10, valid: 5, validShare: 0.5, level: "poor", notes: [] }).warnings.join()).toMatch(/quality is poor: 50%/);
    expect(diagnose("strava", res([]), [], 0).coverage).toBeUndefined();
  });
});

describe("large imports", () => {
  it("extent and diagnose handle 1,000,000 records (Math.min(...a) throws RangeError at ~120k)", () => {
    const n = 1_000_000, recs = Array.from({ length: n }, (_, i) => rec(1, { ts: Date.UTC(2024, 0, 1) + i * 60_000 }));
    expect(() => Math.min(...recs.map((r) => r.ts))).toThrow(RangeError); // documents why the helper exists
    expect(extent(recs.map((r) => r.ts))).toEqual([Date.UTC(2024, 0, 1), Date.UTC(2024, 0, 1) + (n - 1) * 60_000]);
    const d = diagnose("strava", res(recs), recs, 0);
    expect(d.processed).toBe(n);
    expect(d.coverage?.from).toBe("2024-01-01");
  }, 60_000);
});
