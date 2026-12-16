// Builds contact sheets (all slides of a target at one viewport) from qa/visual.mjs output. Usage: node qa/sheet.mjs <target> <vp> [outDir]
import { chromium } from "@playwright/test";
import fs from "node:fs"; import path from "node:path";
const [target, vp, dir = "qa-screens/v"] = process.argv.slice(2);
const files = fs.readdirSync(`${dir}/${target}`).filter((f) => f.startsWith(vp + "-")).sort();
const per = 12;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1320, height: 980 } });
for (let s = 0; s * per < files.length; s++) {
  const html = `<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(6,210px);gap:6px;padding:6px">${files.slice(s * per, (s + 1) * per).map((f) => `<div style="color:#fff;font:11px sans-serif"><img src="file://${path.resolve(dir, target, f)}" style="width:210px;display:block">${f.replace(".png", "")}</div>`).join("")}</body>`;
  fs.writeFileSync(`${dir}/_sheet.html`, html);
  await p.goto(`file://${path.resolve(dir, "_sheet.html")}`); await p.waitForTimeout(500);
  await p.screenshot({ path: `${dir}/sheet-${target}-${vp}-${s}.png`, fullPage: true });
}
await b.close();
