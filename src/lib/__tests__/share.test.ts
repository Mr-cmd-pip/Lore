import { describe, expect, it } from "vitest";
import { demoRecords } from "../demo";
import { buildSource, newConfig } from "../recap";
import { approvedPayload, shareItems } from "../share";

const real = () => {
  const cfg = { ...newConfig(["spotify"]), period: { mode: "year" as const, year: 2026 }, tz: "UTC" };
  return { ...buildSource("spotify", demoRecords("spotify"), cfg), demo: false };
};

describe("share items", () => {
  it("never offers demo data", () => expect(shareItems([{ ...real(), demo: true }])).toEqual([]));
  it("flags identifying items as sensitive", () => {
    const items = shareItems([real()]);
    expect(items.find((i) => i.key.endsWith(".topEntity"))!.sensitive).toBe(true);
    expect(items.find((i) => i.key.endsWith(".total"))!.sensitive).toBe(false);
  });
  it("the payload contains exactly the chosen keys and nothing else", () => {
    const items = shareItems([real()]);
    const p = approvedPayload(items, new Set([items[0].key]));
    expect(p.keys).toEqual([items[0].key]);
    expect(Object.keys(p.stats)).toEqual([items[0].key]);
    expect(JSON.stringify(p)).not.toMatch(/topEntit|"ts"|monthly/);
  });
  it("an empty selection yields an empty payload (the database then refuses to publish)", () => expect(approvedPayload(shareItems([real()]), new Set()).keys).toEqual([]));
});
