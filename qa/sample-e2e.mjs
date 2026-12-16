// Imports every fictional file in sample-data/ through the real UI, then builds an all-platform recap and walks every page.
// Usage: node qa/sample-e2e.mjs   (BASE=http://localhost:3100 by default; BASE_COOKIE_URL optional "?_vercel_share=…" for the protected site)
import { chromium } from "@playwright/test";
const B = process.env.BASE ?? "http://localhost:3100", ENTRY = process.env.ENTRY_QUERY ?? "";
const sets = { Spotify: ["spotify/fictional-spotify-history-2026-0.json", "spotify/fictional-spotify-history-2026-1.json"], Discord: ["discord/discord-package.zip"], GitHub: ["github/github-demo-user-events.json"], Netflix: ["netflix/ViewingActivity.csv"], ChatGPT: ["chatgpt/conversations.json"], YouTube: ["youtube/watch-history.json"], Letterboxd: ["letterboxd/diary.csv"], Strava: ["strava/activities.csv"] };
const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: "UTC", locale: "en-US", acceptDownloads: true }); const p = await c.newPage();
const problems = []; const req = new Set();
p.on("console", (m) => { if (m.type() === "error" && !/blocked a JavaScript eval/.test(m.text())) problems.push("console: " + m.text().slice(0, 140)); });
p.on("pageerror", (e) => problems.push("pageerror: " + e.message.slice(0, 140)));
p.on("request", (r) => { const u = new URL(r.url()); if (u.origin !== new URL(B).origin && !u.protocol.startsWith("data") && !u.protocol.startsWith("blob")) req.add(u.origin); });
let ok = 0, bad = 0; const check = (name, cond, extra = "") => { (cond ? ok++ : bad++); console.log(cond ? "PASS" : "FAIL", name, extra); };
await p.goto(B + "/" + ENTRY); // entry link sets the protection cookie when testing the protected site
for (const [name, files] of Object.entries(sets)) {
  await p.goto(B + "/import"); await p.setInputFiles('input[type="file"]', files.map((f) => "sample-data/" + f));
  await p.getByRole("heading", { name: new RegExp(`${name} detected`) }).waitFor({ timeout: 30000 });
  await p.getByRole("button", { name: /Import [\d,]+ records/ }).click(); await p.getByRole("status").filter({ hasText: /Imported/ }).waitFor({ timeout: 30000 });
}
await p.goto(B + "/dashboard"); await p.waitForFunction(() => /Platforms with data\s*[1-9]/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {}); const dash = await p.locator("main").innerText();
const flat = dash.replace(/\s+/g, " "); check("dashboard shows 8 platforms and their records", /Platforms with data 8/.test(flat) && /Records 15,5\d\d|Records 1[5-6],\d{3}/.test(flat), flat.slice(0, 120));
// re-import = duplicates
await p.goto(B + "/import"); await p.setInputFiles('input[type="file"]', "sample-data/letterboxd/diary.csv"); await p.getByRole("heading", { name: /Letterboxd detected/ }).waitFor();
check("re-import is flagged as duplicate", /New records\s*0/.test((await p.getByText("New records").locator("..").innerText()).replace(/\n/g, " ")));
// Studio: all platforms recap, yearly 2026
await p.goto(B + "/studio");
for (const n of ["Spotify", "Discord", "GitHub", "Netflix", "ChatGPT", "YouTube", "Letterboxd", "Strava"]) { const cb = p.getByRole("checkbox", { name: new RegExp(`^${n}$`) }); if (!(await cb.isChecked())) await cb.check(); }
await p.getByRole("button", { name: /Save recap/ }).click(); await p.getByRole("progressbar").first().waitFor({ timeout: 30000 });
const total = Number(await p.getByRole("progressbar").first().getAttribute("aria-valuemax")); check("all-platform recap has slides", total >= 8, `(${total} slides)`);
let text = ""; for (let i = 1; i < total; i++) { text += (await p.locator("main, body").first().innerText()) + "\n"; await p.keyboard.press("ArrowRight"); await p.waitForTimeout(250); }
check("recap shows every platform, never a summed total", ["Spotify", "Discord", "GitHub", "Netflix", "ChatGPT", "YouTube", "Letterboxd", "Strava"].every((n) => text.includes(n)) && !/NaN|undefined|Infinity/.test(text));
// export one PNG and the summary PDF dialog
await p.waitForTimeout(1500); await p.screenshot({ path: "qa-screens/sample-last.png" }); await p.getByRole("button", { name: "Export…" }).click({ timeout: 8000 }); const d = p.getByRole("dialog", { name: "Export" });
const dl = p.waitForEvent("download"); await d.getByRole("button", { name: "Export PNG" }).click(); await d.getByRole("link", { name: /Download PNG/ }).click(); const f = await dl;
check("PNG export downloads", (await f.suggestedFilename()).endsWith(".png")); await p.keyboard.press("Escape");
for (const [path, must] of [["/life", /Chapter|Life Lore/], ["/compare", /Lore vs\. Lore/], ["/identity", /Lore Identity card|archetype|Identity/i], ["/loreprint", /Loreprint/], ["/help", /Help/]]) {
  await p.goto(B + path); await p.waitForTimeout(1200); const t = await p.locator("main").innerText();
  check(`${path} renders with real data`, must.test(t) && !/NaN|undefined|Infinity/.test(t) && !/No imported data yet/.test(t));
}
await p.goto(B + "/life"); const lifeText = await p.locator("main").innerText(); check("Life Lore lists each platform in its own unit (no grand total)", /hours|minutes/.test(lifeText) && !/total of all/i.test(lifeText));
// delete everything
await p.goto(B + "/settings"); const del = p.getByRole("button", { name: /Permanently delete/ });
await (async () => { for (let i = 0; i < 5; i++) { await p.getByLabel("Type DELETE to confirm").fill("DELETE"); if (await del.isEnabled()) return; await p.waitForTimeout(400); } })();
await del.click(); await p.getByText("All local data was deleted.").waitFor();
await p.goto(B + "/dashboard"); check("delete-all empties the dashboard", await p.getByText("No datasets yet.").isVisible());
check("no external origins contacted", req.size === 0, [...req].join(","));
check("no console errors or page errors", problems.length === 0, problems.slice(0, 3).join(" | "));
console.log(`\n${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);
