// Renders portfolio/src/*.html to PNG (cover, architecture, stack). No server needed.
import { chromium } from "@playwright/test"; import path from "node:path";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2400, height: 1260 } });
for (const [f, out, h] of [["cover", "cover", 1260], ["architecture", "diagrams/architecture", 1200], ["stack", "diagrams/tech-stack", 1200]]) {
  await p.setViewportSize({ width: 2400, height: h }); await p.goto("file://" + path.resolve(`portfolio/src/${f}.html`)); await p.waitForTimeout(500);
  await p.screenshot({ path: `portfolio/${out}.png` });
}
await b.close();
