import { beforeEach, describe, expect, it, vi } from "vitest";
import { cloudAllowed, mayUpload } from "../cloud/config";
import { describeSnapshot, pushRecaps, snapshotOf, syncableSources, type CloudClient } from "../cloud/sync";
import { demoConfig, buildSource, newConfig } from "../recap";
import { demoRecords } from "../demo";
import { __resetRateLimit, memoryStore, rateLimit, rateLimitWith, safeNext, sameOrigin, type RateStore } from "../security";

const fakeClient = () => {
  const calls: unknown[] = [];
  const c: CloudClient = {
    upsertRecap: vi.fn(async (_u, s) => { calls.push(s); }),
    listRecaps: vi.fn(async () => []), listConnections: vi.fn(async () => []), createShareLink: vi.fn(async () => "s"), listShareLinks: vi.fn(async () => []), revokeShareLink: vi.fn(async () => {}), deleteShareLink: vi.fn(async () => {}), deleteMyCloudData: vi.fn(async () => {}), setSyncMode: vi.fn(async () => {}),
  };
  return { c, calls };
};
const realish = () => {
  const cfg = { ...newConfig(["spotify"]), period: { mode: "year" as const, year: 2026 }, tz: "UTC" };
  const src = buildSource("spotify", demoRecords("spotify"), cfg); // built from demo records, then re-labelled as non-demo
  return snapshotOf(cfg, [{ ...src, demo: false }]);
};

describe("mode gating", () => {
  it("private mode blocks every cloud call, even when configured", () => {
    expect(cloudAllowed("private", true)).toBe(false);
    expect(mayUpload("private", true, true)).toBe(false);
  });
  it("guest mode never uploads; account mode needs sign-in and configuration", () => {
    expect(mayUpload("guest", true, true)).toBe(false);
    expect(mayUpload("account", false, true)).toBe(false);
    expect(mayUpload("account", true, false)).toBe(false);
    expect(mayUpload("account", true, true)).toBe(true);
  });
  it("without configuration the cloud is simply unavailable (guest mode unaffected)", () => {
    expect(cloudAllowed("guest", false)).toBe(false);
    expect(cloudAllowed("account", false)).toBe(false);
  });
});

describe("sync", () => {
  it("refuses to upload unless account mode + signed in", async () => {
    const { c } = fakeClient();
    for (const [mode, signed] of [["guest", true], ["private", true], ["account", false]] as const) {
      await expect(pushRecaps(c, "u", mode, signed, [realish()])).rejects.toThrow(/sync is off/);
    }
    expect(c.upsertRecap).not.toHaveBeenCalled();
  });
  it("uploads only what was passed, and the payload holds derived stats, never raw records", async () => {
    const { c, calls } = fakeClient();
    const snap = realish();
    expect(await pushRecaps(c, "u", "account", true, [snap])).toEqual({ pushed: 1 });
    const json = JSON.stringify(calls[0]);
    expect(json).not.toContain('"records"');
    expect(json).not.toMatch(/"ts":\d{13}/); // no per-event timestamps
    expect(snap.sources[0].stats.events).toBeGreaterThan(1000); // yet stats clearly carry the aggregate
  });
  it("never syncs demo recaps", async () => {
    const { c } = fakeClient();
    expect(syncableSources(demoConfig())).toBe(false);
    const cfg = demoConfig(["demo:spotify"]);
    const snap = snapshotOf(cfg, [buildSource("demo:spotify", demoRecords("spotify"), cfg)]);
    expect(await pushRecaps(c, "u", "account", true, [snap])).toEqual({ pushed: 0 });
  });
  it("consent text names what is sent and what is not", () => {
    const t = describeSnapshot(realish()).join("\n");
    expect(t).toMatch(/names of your top 5/);
    expect(t).toMatch(/Not included: raw records/);
  });
});

describe("security helpers", () => {
  const req = (h: Record<string, string>) => ({ headers: { get: (n: string) => h[n.toLowerCase()] ?? null } });
  it("sameOrigin rejects cross-site and missing origins", () => {
    expect(sameOrigin(req({ origin: "https://lore.app", host: "lore.app" }))).toBe(true);
    expect(sameOrigin(req({ origin: "https://evil.com", host: "lore.app" }))).toBe(false);
    expect(sameOrigin(req({ host: "lore.app" }))).toBe(false);
    expect(sameOrigin(req({ origin: "not a url", host: "lore.app" }))).toBe(false);
  });
  it("safeNext blocks open redirects", () => {
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "/ok\r\nSet-Cookie: x"]) expect(safeNext(bad)).toBe("/settings");
    expect(safeNext("/dashboard?x=1")).toBe("/dashboard?x=1");
    expect(safeNext(null)).toBe("/settings");
  });
  describe("rateLimit", () => {
    beforeEach(__resetRateLimit);
    it("allows up to the limit within the window, then blocks, then recovers", () => {
      expect([1, 2, 3].map((i) => rateLimit("k", 3, 1000, i))).toEqual([true, true, true]);
      expect(rateLimit("k", 3, 1000, 4)).toBe(false);
      expect(rateLimit("other", 3, 1000, 4)).toBe(true);
      expect(rateLimit("k", 3, 1000, 2000)).toBe(true);
    });
    it("rateLimitWith enforces the same limit through any RateStore, including a shared one", async () => {
      expect(await Promise.all([1, 2, 3, 4].map(() => rateLimitWith(memoryStore, "m", 3, 1000)))).toEqual([true, true, true, false]);
      const shared = new Map<string, number>(); // stands in for Redis INCR
      const redisLike: RateStore = { hit: async (k) => { shared.set(k, (shared.get(k) ?? 0) + 1); return shared.get(k)!; } };
      expect([await rateLimitWith(redisLike, "x", 1, 1000), await rateLimitWith(redisLike, "x", 1, 1000)]).toEqual([true, false]);
    });
  });
});
