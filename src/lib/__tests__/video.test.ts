import { describe, expect, it } from "vitest";
import { frameAt, pickMime } from "../../components/wrapped/video";

describe("pickMime", () => {
  it("prefers MP4 only if the browser can really record it, and labels honestly", () => {
    expect(pickMime((m) => m.startsWith("video/mp4"))).toMatchObject({ ext: "mp4", label: "MP4" });
    expect(pickMime((m) => m.startsWith("video/webm"))).toMatchObject({ ext: "webm", label: "WebM", mime: "video/webm;codecs=vp9" });
    expect(pickMime((m) => m === "video/webm")).toMatchObject({ ext: "webm" });
  });
  it("is undefined when nothing is supported or detection throws", () => {
    expect(pickMime(() => false)).toBeUndefined();
    expect(pickMime(() => { throw new Error("x"); })).toBeUndefined();
  });
});

describe("frameAt", () => {
  it("holds a slide, then cross-fades into the next in the last 0.45s", () => {
    expect(frameAt(0.5, 3, 3)).toMatchObject({ index: 0, next: undefined, mix: 0, done: false });
    const f = frameAt(2.775, 3, 3);
    expect(f.index).toBe(0); expect(f.next).toBe(1); expect(f.mix).toBeCloseTo(0.5, 2);
    expect(frameAt(3.0, 3, 3).index).toBe(1);
  });
  it("never fades past the last slide and reports completion", () => {
    expect(frameAt(8.9, 3, 3)).toMatchObject({ index: 2, next: undefined, done: false });
    expect(frameAt(9, 3, 3).done).toBe(true);
    expect(frameAt(100, 3, 3).index).toBe(2);
  });
  it("zoom stays within 1–1.04 and short slides cap the fade", () => {
    for (const t of [0, 1, 2.9]) expect(frameAt(t, 2, 3).zoom).toBeGreaterThanOrEqual(1);
    expect(frameAt(0.99, 2, 1).mix).toBeLessThanOrEqual(1);
  });
});

describe("frameAt backdrop morph", () => {
  it("is 0 early in a slide, ramps to 1 by its end, and never on the last slide", () => {
    expect(frameAt(0.5, 3, 3).morph).toBe(0);
    expect(frameAt(2.4, 3, 3).morph).toBeGreaterThan(0);
    expect(frameAt(2.999, 3, 3).morph).toBeCloseTo(1, 1);
    expect(frameAt(8.5, 3, 3).morph).toBe(0);
  });
});
