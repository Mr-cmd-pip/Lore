import { describe, expect, it } from "vitest";
import { backdropBlobs, easeInOut, lerpBlobs } from "../backdrop";
import { estimateVideoBytes, fileSafe, fmtBytes, outSize, pageMm, RATIOS, VIDEO_QUALITY } from "../../components/wrapped/export";

describe("export model", () => {
  it("every shape has the advertised aspect ratio and 2× of 9:16 / 16:9 is 4K", () => {
    for (const [id, r] of Object.entries(RATIOS)) { const [a, b] = id.split(":").map(Number); expect(r.w / r.h).toBeCloseTo(a / b, 2); }
    expect(outSize("9:16", 2)).toEqual({ w: 2160, h: 3840 });
    expect(outSize("16:9", 2)).toEqual({ w: 3840, h: 2160 });
  });
  it("video sizes are even (H.264 needs it) and the 720p class is 720 on the short side", () => {
    for (const r of Object.keys(RATIOS) as (keyof typeof RATIOS)[]) for (const q of Object.values(VIDEO_QUALITY)) { const d = outSize(r, q.scale); expect(d.w % 2).toBe(0); expect(d.h % 2).toBe(0); }
    expect(outSize("9:16", VIDEO_QUALITY.sd.scale)).toEqual({ w: 720, h: 1280 });
    expect(outSize("4:5", VIDEO_QUALITY.sd.scale)).toEqual({ w: 720, h: 900 });
  });
  it("estimates, formats and names", () => {
    expect(estimateVideoBytes(8_000_000, 10)).toBe(10_000_000);
    expect(fmtBytes(3 * 1048576)).toBe("3.0 MB");
    expect(fmtBytes(10)).toBe("1 KB");
    expect(fileSafe("Jan 1 – Dec 31, 2026")).toBe("jan-1-dec-31-2026");
    expect(pageMm("9:16")).toEqual({ w: 152, h: 270 });
    expect(pageMm("16:9")).toEqual({ w: 270, h: 152 });
  });
});

describe("backdrop geometry", () => {
  it("is deterministic per slide, differs between slides, and interpolates exactly", () => {
    expect(backdropBlobs(3)).toEqual(backdropBlobs(3));
    expect(backdropBlobs(3)).not.toEqual(backdropBlobs(4));
    const a = backdropBlobs(1), b = backdropBlobs(2);
    expect(lerpBlobs(a, b, 0)).toEqual(a);
    expect(lerpBlobs(a, b, 1)).toEqual(b);
    expect(easeInOut(0)).toBe(0); expect(easeInOut(1)).toBe(1); expect(easeInOut(0.5)).toBeCloseTo(0.5);
  });
});
