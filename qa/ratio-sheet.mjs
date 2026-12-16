// node qa/ratio-sheet.mjs <tag> <ratio> [dir]  -> <dir>/sheet-<tag>-<ratio>.png (contact sheet of every slide)
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [tag, ratio, dir = "qa-screens/ratios"] = process.argv.slice(2);
const r = ratio.replace(":", "x"), files = fs.readdirSync(dir).filter((f) => f.startsWith(`${tag}-${r}-`) && f.endsWith(".png")).sort();
const [a, b] = ratio.split(":").map(Number), cw = a / b > 1.2 ? 420 : 300, cols = a / b > 1.2 ? 3 : 4;
const html = `<body style="margin:0;background:#333;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:6px;padding:6px">${files.map((f, i) => `<div style="color:#fff;font:11px sans-serif"><img src="file://${process.cwd()}/${dir}/${f}" style="width:${cw}px;display:block"> ${i + 1}</div>`).join("")}</body>`;
fs.writeFileSync(`${dir}/_sheet.html`, html);
const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: cols * (cw + 6) + 6, height: 600 } });
await p.goto(`file://${process.cwd()}/${dir}/_sheet.html`); await p.waitForTimeout(500);
await p.screenshot({ path: `${dir}/sheet-${tag}-${r}.png`, fullPage: true }); await br.close();
