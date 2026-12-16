// Captures the portfolio screenshots (synthetic demo data only) into portfolio/screenshots. Server on :3100.
// Usage: node qa/portfolio.mjs [outdir=portfolio/screenshots]
import { chromium } from "@playwright/test";
import fs from "node:fs";
const out = process.argv[2] ?? "portfolio/screenshots"; fs.mkdirSync(out, { recursive: true });
const B = process.env.BASE ?? "http://localhost:3100";
const b = await chromium.launch();
const mk = async (w, h, dpr, mobile = false) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, colorScheme: "dark", timezoneId: "UTC", locale: "en-US", reducedMotion: "reduce" }); return c; };
const shot = async (p, name, full = false) => { await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${name}.png`, fullPage: full }); };
// synthetic Spotify-shaped history (60 artists-free generic names), ~1 year
const rows = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const artists = ["Velvet Static", "Harbor Lights", "Neon Orchard", "Paper Satellites", "Glass Meridian", "Quiet Frontier"];
for (let i = 0; i < 2600; i++) { const day = Math.floor(rnd() * 340), hr = Math.floor(rnd() < 0.4 ? 21 + rnd() * 3 : 8 + rnd() * 12);
  rows.push({ ts: new Date(Date.UTC(2026, 0, 1 + day, hr % 24, Math.floor(rnd() * 60))).toISOString(), ms_played: 90000 + Math.floor(rnd() * 240000), master_metadata_track_name: `Demo Track ${Math.floor(rnd() * 40)}`, master_metadata_album_artist_name: artists[Math.floor(rnd() ** 2 * artists.length)] }); }
const file = { name: "Streaming_History_Audio_2026.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(rows)) };
// desktop
let c = await mk(1440, 900, 2), p = await c.newPage();
await p.goto(B + "/"); await shot(p, "landing-desktop");
await p.goto(B + "/import"); await p.setInputFiles('input[type="file"]', file); await p.getByRole("heading", { name: /Spotify detected/ }).waitFor();
await shot(p, "import-preview-desktop");
await p.getByRole("button", { name: /Import [\d,]+ records/ }).click(); await p.getByRole("status").filter({ hasText: /Imported/ }).waitFor(); await shot(p, "import-saved-desktop");
await p.goto(B + "/dashboard"); await shot(p, "dashboard-desktop");
await p.goto(B + "/studio"); await shot(p, "studio-desktop");
await p.goto(B + "/life"); await shot(p, "life-lore-desktop", true);
await p.goto(B + "/compare"); await shot(p, "compare-desktop", true);
await p.goto(B + "/loreprint"); await shot(p, "loreprint-desktop");
await p.goto(B + "/identity"); await shot(p, "identity-desktop", true);
await p.goto(B + "/wrapped/demo?sources=demo:spotify&all=1"); await p.getByRole("progressbar").first().waitFor();
await p.keyboard.press("ArrowRight"); await shot(p, "recap-viewer-desktop");
const tot = Number(await p.getByRole("progressbar").first().getAttribute("aria-valuemax")); for (let i = 2; i < tot; i++) await p.keyboard.press("ArrowRight");
await p.getByRole("button", { name: "Export…" }).click(); await shot(p, "export-studio-desktop");
await c.storageState({ path: "/tmp/lore-portfolio-state.json" }); await c.close();
// mobile (shares the imported data via storage state would not carry IndexedDB; import again)
c = await mk(390, 844, 3, true); p = await c.newPage();
await p.goto(B + "/"); await shot(p, "landing-mobile");
await p.goto(B + "/import"); await p.setInputFiles('input[type="file"]', file); await p.getByRole("heading", { name: /Spotify detected/ }).waitFor();
await p.getByRole("button", { name: /Import [\d,]+ records/ }).click(); await p.getByRole("status").filter({ hasText: /Imported/ }).waitFor();
await p.goto(B + "/dashboard"); await shot(p, "dashboard-mobile");
await p.goto(B + "/wrapped/demo?sources=demo:spotify&all=1"); await p.getByRole("progressbar").first().waitFor(); await p.keyboard.press("ArrowRight"); await shot(p, "recap-viewer-mobile");
await p.goto(B + "/life"); await shot(p, "life-lore-mobile");
await b.close(); console.log("ok");
