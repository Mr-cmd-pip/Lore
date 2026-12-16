// Renders every slide of a demo recap in each export ratio through the real Export Studio and saves the PNGs.
// Usage: node qa/ratios.mjs [sources=demo:spotify] [outdir=qa-screens/ratios] [ratios=16:9,1:1,4:5,9:16]
import { chromium } from "@playwright/test";
import fs from "node:fs";
const sources = process.argv[2] ?? "demo:spotify", out = process.argv[3] ?? "qa-screens/ratios", ratios = (process.argv[4] ?? "16:9,1:1,4:5,9:16").split(",");
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true });
const tag = sources.replace(/demo:/g, "").replace(/,/g, "+");
await p.goto(`http://localhost:3100/wrapped/demo?sources=${sources}&all=1`);
const total = Number(await p.getByRole("progressbar").first().getAttribute("aria-valuemax"));
for (let i = 1; i < total; i++) await p.keyboard.press("ArrowRight");
await p.getByRole("button", { name: "Export…" }).click();
const d = p.getByRole("dialog", { name: "Export" });
for (const r of ratios) {
  await d.getByLabel("Aspect ratio").selectOption(r);
  const only = process.env.SL?.split(",").map(Number);
  for (let n = 1; n <= total; n++) {
    if (only && !only.includes(n)) continue;
    await d.getByRole("button", { name: "Summary" }).click();
    await d.getByRole("checkbox", { name: new RegExp(`^${n}\\.`) }).check();
    if (n !== total) await d.getByRole("checkbox", { name: new RegExp(`^${total}\\.`) }).uncheck();
    await d.getByRole("button", { name: "Export PNG" }).click();
    const link = d.getByRole("link", { name: /Download PNG/ });
    const dl = p.waitForEvent("download"); await link.waitFor({ timeout: 60000 }); await link.click(); const f = await dl;
    await f.saveAs(`${out}/${tag}-${r.replace(":", "x")}-${String(n).padStart(2, "0")}.png`);
  }
}
await b.close(); console.log("slides", total);
