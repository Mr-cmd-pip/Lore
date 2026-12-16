import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { ImportError, LIMITS, readZip } from "../files";
import { runJob } from "../importJob";
import { parseCustom } from "../parsers/custom";
import { htmlTablesToCsvs, jsonToCsv, xlsxToCsvs } from "../tables";

const run = (name: string, body: string | ArrayBuffer) => runJob({ files: [new File([body], name)] });

describe("hostile inputs fail safely", () => {
  it("deeply nested JSON does not crash the pipeline", async () => {
    const out = await run("deep.json", "[".repeat(50_000) + "]".repeat(50_000));
    expect(["unrecognised", "error"]).toContain(out.kind);
  });
  it("a JSON bomb of wide arrays is bounded by the table row cap", () => {
    const f = jsonToCsv(JSON.stringify(Array.from({ length: 5000 }, (_, i) => ({ a: i, n: { x: { y: { z: { w: 1 } } } } }))), "w")!;
    expect(f.text.split("\n").length).toBe(5001);
    expect(f.text).not.toContain("[object]".repeat(3));
  });
  it("a ZIP with an unsafe name is rejected whole", async () => {
    const z = new JSZip(); z.file("ok.json", "[]"); z.file("a/../../evil.json", "[]");
    await expect(readZip(await z.generateAsync({ type: "arraybuffer" }))).rejects.toThrow(ImportError);
  });
  it("a ZIP with more entries than allowed is rejected", async () => {
    const z = new JSZip();
    for (let i = 0; i < LIMITS.entries + 1; i++) z.file(`f${i}.json`, "[]");
    await expect(readZip(await z.generateAsync({ type: "arraybuffer", compression: "STORE" }))).rejects.toThrow(/limit/);
  }, 60_000);
  it("random bytes and empty files give a clean 'unrecognised' or error, never a throw", async () => {
    for (const body of ["", "\u0000\u0001\u0002", "{", "<html>", "a,b\n"]) {
      for (const name of ["x.json", "x.csv", "x.txt", "x.html"]) {
        const out = await run(name, body);
        expect(["unrecognised", "error", "parsed"]).toContain(out.kind);
      }
    }
  });
  it("a fake .xlsx is rejected with a clear message", async () => {
    await expect(xlsxToCsvs(new TextEncoder().encode("PK nope").buffer as ArrayBuffer, "x.xlsx")).rejects.toThrow(/valid \.xlsx/);
  });
  it("HTML event handlers, javascript: URLs and script blocks never reach the data", () => {
    const [t] = htmlTablesToCsvs('<table onclick="x()"><tr><td><img src=x onerror=alert(1)>a</td><td>b</td></tr><tr><td><script>evil()</script>c</td><td>d</td></tr></table>', "h");
    expect(t.text).not.toMatch(/onerror|evil|alert|onclick/);
  });
  it("spreadsheet formulas in CSV cells stay inert text (not executed, not exported)", () => {
    const r = parseCustom({ name: "f.csv", text: 'when,what,n\n2025-01-01,"=HYPERLINK(""http://evil"")",1\n' }, { ts: "when", entity: "what", noun: "rows" });
    expect(r.records[0].entity).toBe('=HYPERLINK("http://evil")');
  });
  it("huge single cell / header values don't break column mapping", async () => {
    const out = await run("big.csv", `when,${"x".repeat(100_000)}\n2025-01-01,1\n`);
    expect(out.kind).toBe("unrecognised");
  });
});

describe("zip bombs with forged headers", () => {
  /** A genuinely compressed entry whose declared uncompressed size (local + central header) is overwritten with a small lie. */
  async function forged(realBytes: number, lie = 1000): Promise<ArrayBuffer> {
    const z = new JSZip(); z.file("bomb.json", "0".repeat(realBytes), { compression: "DEFLATE" });
    const buf = new Uint8Array(await z.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }));
    const dv = new DataView(buf.buffer); let patched = 0;
    for (let i = 0; i + 30 < buf.length; i++) {
      if (dv.getUint32(i, true) === 0x04034b50) { dv.setUint32(i + 22, lie, true); patched++; } // local header: uncompressed size
      if (dv.getUint32(i, true) === 0x02014b50) { dv.setUint32(i + 24, lie, true); patched++; } // central directory: uncompressed size
    }
    expect(patched).toBe(2);
    return buf.buffer;
  }
  const tiny = { ...LIMITS, entryBytes: 2 * 1024 * 1024, totalBytes: 4 * 1024 * 1024 };

  it("an honest oversized entry is rejected up front from its declared size", async () => {
    const z = new JSZip(); z.file("big.json", "0".repeat(3 * 1024 * 1024), { compression: "DEFLATE" });
    await expect(readZip(await z.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }), "", tiny)).rejects.toThrow(/per-file limit/);
  });
  it("a forged header (declares 1 KB, really 30 MB) is stopped while inflating, at the real size", async () => {
    const buf = await forged(30 * 1024 * 1024);
    expect(buf.byteLength).toBeLessThan(200_000); // the archive itself is tiny: that is the point of a bomb
    await expect(readZip(buf, "", tiny)).rejects.toThrow(/expands to more than the 2 MB per-file limit/);
  });
  it("a forged header under the cap still fails JSZip's own size check rather than returning wrong data", async () => {
    await expect(readZip(await forged(100_000), "", tiny)).rejects.toThrow(ImportError);
  });
  it("many entries that are each under the cap are bounded by the shared total budget", async () => {
    const z = new JSZip(); for (let i = 0; i < 6; i++) z.file(`p${i}.json`, "0".repeat(1024 * 1024), { compression: "DEFLATE" });
    await expect(readZip(await z.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }), "", tiny)).rejects.toThrow(/total size limit/);
  });
  it("well-formed archives still read normally", async () => {
    const z = new JSZip(); z.file("a.json", '[{"x":1}]'); z.file("dir/b.csv", "a,b\n1,2");
    const out = await readZip(await z.generateAsync({ type: "arraybuffer" }));
    expect(out.map((f) => f.name).sort()).toEqual(["a.json", "dir/b.csv"]);
    expect(out.find((f) => f.name === "a.json")!.text).toBe('[{"x":1}]');
  });
});
