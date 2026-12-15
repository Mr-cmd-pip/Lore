import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import Papa from "papaparse";
import { ImportError } from "../files";
import { runJob } from "../importJob";
import { detectDateFormat, parseCustom, parseDate, suggestMapping } from "../parsers/custom";
import { htmlTablesToCsvs, jsonToCsv, mergeCsvs, txtToCsv, xlsxToCsvs } from "../tables";

async function xlsx(sheetXml: string, extra: Record<string, string> = {}, styles = "", workbook = '<workbook><sheets><sheet name="Log" sheetId="1"/></sheets></workbook>') {
  const z = new JSZip();
  z.file("xl/workbook.xml", workbook);
  z.file("xl/sharedStrings.xml", '<sst><si><t>When</t></si><si><t>What</t></si><si><t>Run &amp; Walk</t></si></sst>');
  z.file("xl/styles.xml", styles || '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>');
  z.file("xl/worksheets/sheet1.xml", sheetXml);
  for (const [k, v] of Object.entries(extra)) z.file(k, v);
  return z.generateAsync({ type: "arraybuffer" });
}
const sheet = `<worksheet><sheetData>
<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Km</t></is></c></row>
<row r="2"><c r="A2" s="1"><v>45292</v></c><c r="B2" t="s"><v>2</v></c><c r="C2"><f>1+1</f><v>5.5</v></c></row>
<row r="3"><c r="A3" s="1"><v>45293.5</v></c><c r="C3"><v>3</v></c></row>
</sheetData></worksheet>`;

describe("xlsx", () => {
  it("reads cached values, converts date-styled serials, decodes strings, ignores formulas", async () => {
    const [f] = await xlsxToCsvs(await xlsx(sheet), "log.xlsx");
    expect(f.name).toBe("log.xlsx#Log.csv");
    const rows = Papa.parse<string[]>(f.text).data;
    expect(rows[0]).toEqual(["When", "What", "Km"]);
    expect(rows[1]).toEqual(["2024-01-01T00:00:00Z", "Run & Walk", "5.5"]); // cached 5.5, not evaluated 1+1
    expect(rows[2][0]).toBe("2024-01-02T12:00:00Z");
    expect(rows[2][1]).toBe(""); // sparse cell stays aligned
  });
  it("never reads macros, external links or other parts, and rejects non-xlsx", async () => {
    const evil = await xlsx(sheet, { "xl/vbaProject.bin": "MACRO", "xl/externalLinks/e1.xml": "<x/>", "../evil.xml": "x" }).catch(() => null);
    if (evil) await expect(xlsxToCsvs(evil, "e.xlsx")).rejects.toThrow(ImportError);
    await expect(xlsxToCsvs(new TextEncoder().encode("not a zip").buffer as ArrayBuffer, "x.xlsx")).rejects.toThrow(/valid \.xlsx/);
  });
  it("end-to-end: an unrecognised spreadsheet becomes a mappable table", async () => {
    const buf = await xlsx(sheet);
    const file = new File([buf], "log.xlsx");
    const out = await runJob({ files: [file] });
    expect(out.kind).toBe("unrecognised");
    if (out.kind === "unrecognised") {
      expect(out.tables).toHaveLength(1);
      const r = parseCustom(out.tables[0], { ts: "When", entity: "What", value: "Km", noun: "km" });
      expect(r.records.map((x) => x.value)).toEqual([5.5, 3]);
    }
  });
});

describe("html", () => {
  it("extracts tables as text and ignores scripts, styles and event handlers", () => {
    const html = `<html><script>alert(1)</script><style>td{}</style><body onload="x()"><table><tr><th>Date</th><th>Thing</th></tr>
      <tr><td>2024-01-01</td><td><a href="javascript:evil()">Tea &amp; <b>cake</b></a><script>steal()</script></td></tr></table></body></html>`;
    const [t] = htmlTablesToCsvs(html, "x.html");
    expect(Papa.parse<string[]>(t.text).data).toEqual([["Date", "Thing"], ["2024-01-01", "Tea & cake"]]);
    expect(t.text).not.toMatch(/alert|steal|evil/);
  });
  it("errors clearly when there is no table", () => expect(() => htmlTablesToCsvs("<p>hi</p>", "x.html")).toThrow(/No data tables/));
});

describe("txt", () => {
  it("detects delimiters", () => expect(Papa.parse<string[]>(txtToCsv("date\tn\n2024-01-01\t3\n2024-01-02\t4", "a").text).data[1]).toEqual(["2024-01-01", "3"]));
  it("reads dated log lines", () => expect(Papa.parse<string[]>(txtToCsv("2024-01-01 10:00 woke up\n2024-01-02 - slept", "a").text).data).toEqual([["date", "text"], ["2024-01-01 10:00", "woke up"], ["2024-01-02", "slept"]]));
  it("refuses prose", () => expect(() => txtToCsv("just\nsome words\nhere", "a")).toThrow(/can't be mapped/));
});

describe("nested json", () => {
  it("finds the main array, flattens nested keys and joins scalar arrays", () => {
    const f = jsonToCsv(JSON.stringify({ meta: { v: 1 }, data: { items: [{ at: "2024-01-01", user: { name: "a" }, tags: ["x", "y"] }, { at: "2024-01-02", user: { name: "b" }, tags: [] }] } }), "n.json")!;
    const rows = Papa.parse<Record<string, string>>(f.text, { header: true }).data;
    expect(rows[0]).toMatchObject({ at: "2024-01-01", "user.name": "a", tags: "x, y" });
    expect(rows).toHaveLength(2);
  });
  it("returns null for non-tabular JSON and invalid JSON", () => { expect(jsonToCsv('{"a":1}', "x")).toBeNull(); expect(jsonToCsv("{nope", "x")).toBeNull(); });
  it("is bounded: prototype-pollution keys are plain strings", () => {
    const f = jsonToCsv('[{"__proto__":{"x":1},"d":"2024-01-01"},{"__proto__":{"x":2},"d":"2024-01-02"}]', "p")!;
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect(f.text).toContain("__proto__.x");
  });
});

describe("multi-csv", () => {
  it("merges identical headers and keeps different layouts apart", () => {
    const out = mergeCsvs([{ name: "2023.csv", text: "Date,N\n2023-01-01,1\n" }, { name: "2024.csv", text: "date,n\n2024-01-01,2\n" }, { name: "other.csv", text: "a,b\n1,2\n" }]);
    expect(out).toHaveLength(2);
    expect(Papa.parse(out[0].text, { header: true }).data).toHaveLength(2);
  });
});

describe("dates", () => {
  it("day-first and month-first are explicit, impossible dates are rejected", () => {
    expect(new Date(parseDate("31/01/2024 13:05", "dmy")).toISOString()).toBe("2024-01-31T13:05:00.000Z");
    expect(new Date(parseDate("01/31/2024 1:05 PM", "mdy")).toISOString()).toBe("2024-01-31T13:05:00.000Z");
    expect(parseDate("31/02/2024", "dmy")).toBeNaN();
    expect(parseDate("13/13/2024", "mdy")).toBeNaN();
  });
  it("auto refuses ambiguous slash dates instead of guessing", () => expect(parseDate("03/04/2024", "auto")).toBeNaN());
  it("epoch seconds and milliseconds", () => {
    expect(parseDate("1704067200", "auto")).toBe(1704067200000);
    expect(parseDate("1704067200000", "auto")).toBe(1704067200000);
    expect(parseDate("1704067200", "epoch-s")).toBe(1704067200000);
  });
  it("detects format only when the sample proves it", () => {
    expect(detectDateFormat(["25/12/2024", "01/02/2024"])).toMatchObject({ format: "dmy", ambiguous: false });
    expect(detectDateFormat(["12/25/2024"])).toMatchObject({ format: "mdy" });
    expect(detectDateFormat(["03/04/2024"])).toMatchObject({ ambiguous: true });
    expect(detectDateFormat(["2024-01-01"])).toMatchObject({ ambiguous: false, slash: false });
  });
});

describe("mapping suggestions", () => {
  it("picks date, category and numeric columns by name", () => {
    const sample = [{ Notes: "x", Created: "2024-01-01", Sport: "run", Distance: "5.2" }];
    expect(suggestMapping(["Notes", "Created", "Sport", "Distance"], sample)).toEqual({ ts: "Created", entity: "Sport", value: "Distance" });
  });
  it("won't suggest a non-numeric column as the value", () => expect(suggestMapping(["date", "total"], [{ date: "2024-01-01", total: "abc" }]).value).toBe(""));
});
