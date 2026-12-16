// Visual QA: opens every slide of every demo recap at several viewports with motion frozen, saves screenshots and flags text/boxes that leave the stage.
// Usage: node qa/visual.mjs [outDir]   (expects the production server on :3100)
import { chromium } from "@playwright/test";
import fs from "node:fs";
const OUT = process.argv[2] ?? "qa-screens/v";
const TARGETS = { spotify: "demo:spotify", discord: "demo:discord", github: "demo:github", chatgpt: "demo:chatgpt", youtube: "demo:youtube", netflix: "demo:netflix", letterboxd: "demo:letterboxd", strava: "demo:strava", multi: "demo:spotify,demo:netflix,demo:github,demo:chatgpt", life: "demo:spotify,demo:netflix,demo:github,demo:chatgpt,demo:strava,demo:discord&life=1" };
const VPS = { "320": [320, 640], "375": [375, 667], "390": [390, 844], "768": [768, 1024], "1024": [1024, 768], "1440": [1440, 900] };
const only = process.env.ONLY?.split(",");
const b = await chromium.launch();
const issues = [];
for (const [vpName, [w, h]] of Object.entries(VPS)) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  for (const [name, src] of Object.entries(TARGETS)) {
    if (only && !only.includes(name)) continue;
    const url = (i) => `http://localhost:3100/wrapped/demo?sources=${src}&still=1&all=1&slide=${i}`;
    await p.goto(url(0));
    await p.getByRole("progressbar").first().waitFor();
    const n = Number(await p.getByRole("progressbar").first().getAttribute("aria-valuemax"));
    fs.mkdirSync(`${OUT}/${name}`, { recursive: true });
    for (let i = 0; i < n; i++) {
      if (i) await p.goto(url(i));
      await p.getByRole("progressbar").first().waitFor();
      await p.waitForTimeout(250);
      const bad = await p.evaluate(() => {
        const st = document.querySelector(".stage"); if (!st) return ["no stage"];
        const r = st.getBoundingClientRect(), out = [];
        for (const el of st.querySelectorAll("*")) {
          if (el.closest("[aria-hidden=true]") || el.closest("[data-ui]") || el.closest("svg")) continue;
          if (!el.childNodes.length || ![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
          const b = el.getBoundingClientRect();
          if (b.width === 0) continue;
          if (b.right > r.right + 1 || b.left < r.left - 1 || b.bottom > r.bottom + 1) out.push(`outside: "${el.textContent.trim().slice(0, 40)}"`);
          else if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === "visible" && getComputedStyle(el).display !== "inline") out.push(`overflow: "${el.textContent.trim().slice(0, 40)}"`);
        }
        return out;
      });
      for (const m of bad) issues.push(`${name} @${vpName} slide ${i}: ${m}`);
      await p.screenshot({ path: `${OUT}/${name}/${vpName}-${String(i).padStart(2, "0")}.png` });
    }
  }
  await ctx.close();
}
await b.close();
fs.writeFileSync(`${OUT}/issues.txt`, issues.join("\n"));
console.log(issues.length ? issues.join("\n") : "no geometry issues");
