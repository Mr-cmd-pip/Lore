// Generates Loreprint, Lore Identity, PDF, video and Life Lore export artifacts from the real UI with synthetic demo data, for visual QA.
// Usage: node qa/artifacts.mjs [outdir=qa-screens/artifacts]   (server on :3100)
import { chromium } from "@playwright/test";
import fs from "node:fs";
const out = process.argv[2] ?? "qa-screens/artifacts"; fs.mkdirSync(out, { recursive: true });
const B = process.env.BASE ?? "http://localhost:3100";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true }); const p = await ctx.newPage();
const save = async (dl, name) => { const d = await dl; await d.saveAs(`${out}/${name}`); };
// Loreprint, six styles at 4:5
await p.goto(B + "/loreprint");
await p.getByLabel("Aspect ratio").selectOption("4:5"); await p.getByLabel("PNG size (short side)").selectOption("1080");
for (const s of ["Orbit", "Pulse", "Mosaic", "Constellation", "Bloom", "Chronicle"]) {
  await p.getByRole("radio", { name: new RegExp(`^${s}`) }).check(); await p.waitForTimeout(400);
  const dl = p.waitForEvent("download"); await p.getByRole("button", { name: "Download PNG" }).click(); await save(dl, `loreprint-${s.toLowerCase()}.png`);
}
// Identity cards
await p.goto(B + "/identity"); await p.getByRole("img", { name: /Lore Identity card/ }).first().waitFor();
const n = await p.getByRole("button", { name: "Download card (PNG)" }).count();
for (let i = 0; i < n; i++) { const dl = p.waitForEvent("download"); await p.getByRole("button", { name: "Download card (PNG)" }).nth(i).click(); await save(dl, `identity-${i + 1}.png`); }
// PDF: three single-slide selections of the demo recap, printed with the app's own print stylesheet
await p.goto(B + "/wrapped/demo?sources=demo:spotify,demo:netflix,demo:strava,demo:github&all=1");
const total = Number(await p.getByRole("progressbar").first().getAttribute("aria-valuemax"));
for (let i = 1; i < total; i++) await p.keyboard.press("ArrowRight");
await p.evaluate(() => { window.__p = 0; window.print = () => { window.__p++; }; });
await p.getByRole("button", { name: "Export…" }).click(); const d = p.getByRole("dialog", { name: "Export" });
await d.getByRole("tab", { name: "PDF" }).click();
for (const [label, sel] of [["summary", total], ["slide2", 2], ["slide6", 6]]) {
  await d.getByRole("button", { name: "Summary" }).click();
  await d.getByRole("checkbox", { name: new RegExp(`^${sel}\\.`) }).check();
  if (sel !== total) await d.getByRole("checkbox", { name: new RegExp(`^${total}\\.`) }).uncheck();
  const before = await p.evaluate(() => window.__p); await d.getByRole("button", { name: "Open print dialog" }).click();
  await p.waitForFunction((x) => window.__p > x, before); await p.waitForTimeout(800);
  await p.pdf({ path: `${out}/pdf-${label}.pdf`, preferCSSPageSize: true, printBackground: true });
}
// Video: first three slides, SD
await d.getByRole("tab", { name: "Video" }).click();
await d.getByRole("button", { name: "Summary" }).click();
for (const k of [1, 2, 3]) await d.getByRole("checkbox", { name: new RegExp(`^${k}\\.`) }).check();
if (total > 3) await d.getByRole("checkbox", { name: new RegExp(`^${total}\\.`) }).uncheck();
await d.getByRole("button", { name: "Record video" }).click();
const link = d.getByRole("link", { name: /Download/ }); await link.waitFor({ timeout: 120000 });
const vd = p.waitForEvent("download"); await link.click(); const v = await vd; await v.saveAs(`${out}/video${v.suggestedFilename().match(/\.\w+$/)?.[0] ?? ".bin"}`);
console.log("warning text:", await d.getByRole("alert").allTextContents());
// Life Lore chapters at 4:5
await p.goto(B + "/wrapped/demo?life=1&sources=demo:spotify,demo:netflix,demo:strava,demo:github&all=1");
const t2 = Number(await p.getByRole("progressbar").first().getAttribute("aria-valuemax"));
for (let i = 1; i < t2; i++) await p.keyboard.press("ArrowRight");
await p.getByRole("button", { name: "Export…" }).click(); const d2 = p.getByRole("dialog", { name: "Export" });
await d2.getByLabel("Aspect ratio").selectOption("4:5");
for (const n of [1, 3, 5, t2]) {
  await d2.getByRole("button", { name: "Summary" }).click();
  if (n !== t2) { await d2.getByRole("checkbox", { name: new RegExp(`^${n}\\.`) }).check(); await d2.getByRole("checkbox", { name: new RegExp(`^${t2}\\.`) }).uncheck(); }
  await d2.getByRole("button", { name: "Export PNG" }).click(); const l = d2.getByRole("link", { name: /Download PNG/ }); await l.waitFor({ timeout: 60000 });
  const dl = p.waitForEvent("download"); await l.click(); await save(dl, `life-4x5-${String(n).padStart(2, "0")}.png`);
}
await b.close(); console.log(fs.readdirSync(out).join("\n"));
