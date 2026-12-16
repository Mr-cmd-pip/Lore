// Records the ~55 s product walkthrough (synthetic data only) to portfolio/walkthrough.mp4. Server on :3100, ffmpeg on PATH.
import { chromium } from "@playwright/test"; import fs from "node:fs"; import { execFileSync } from "node:child_process";
const B = process.env.BASE ?? "http://localhost:3100", tmp = "qa-screens/wt"; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } }, timezoneId: "UTC", locale: "en-US", colorScheme: "dark" });
const p = await c.newPage();
const cap = async (t) => p.evaluate((t) => { let d = document.getElementById("__cap"); if (!d) { d = document.createElement("div"); d.id = "__cap"; d.style.cssText = "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:99999;background:#000c;color:#fff;font:600 26px Inter,system-ui,sans-serif;padding:12px 26px;border-radius:14px;border:2px solid #c6ff3a;pointer-events:none"; document.body.append(d); } d.textContent = t; }, t);
const rows = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 1800; i++) rows.push({ ts: new Date(Date.UTC(2026, 0, 1 + Math.floor(rnd() * 340), Math.floor(rnd() * 24), Math.floor(rnd() * 60))).toISOString(), ms_played: 120000 + Math.floor(rnd() * 200000), master_metadata_track_name: `Demo Track ${Math.floor(rnd() * 30)}`, master_metadata_album_artist_name: ["Velvet Static", "Harbor Lights", "Neon Orchard", "Glass Meridian"][Math.floor(rnd() * 4)] });
const wait = (ms) => p.waitForTimeout(ms);
await p.goto(B + "/"); await cap("Your year, as lore. Counted from your own files."); await wait(4500);
await p.goto(B + "/wrapped/demo?sources=demo:spotify,demo:netflix,demo:strava,demo:github&all=1"); await p.getByRole("progressbar").first().waitFor(); await cap("Every number is counted, never estimated."); await wait(2500);
for (let i = 0; i < 5; i++) { await p.keyboard.press("ArrowRight"); await wait(1700); }
await p.goto(B + "/import"); await cap("Import the export you already own. It is parsed in your browser."); await wait(1500);
await p.setInputFiles('input[type="file"]', { name: "Streaming_History_Audio_2026.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(rows)) });
await p.getByRole("heading", { name: /Spotify detected/ }).waitFor(); await cap("Preview and diagnostics before anything is saved. Nothing is uploaded."); await wait(5000);
await p.goto(B + "/studio"); await cap("Make it yours: palette, font, motion."); await wait(5000);
await p.goto(B + "/wrapped/demo?sources=demo:spotify&all=1"); await p.getByRole("progressbar").first().waitFor();
const tot = Number(await p.getByRole("progressbar").first().getAttribute("aria-valuemax")); for (let i = 1; i < tot; i++) await p.keyboard.press("ArrowRight");
await p.getByRole("button", { name: "Export…" }).click(); const d = p.getByRole("dialog", { name: "Export" }); await cap("Export for any surface: 9:16, 1:1, 4:5, 16:9. PNG, video or PDF."); await wait(1500);
for (const r of ["1:1", "4:5", "16:9", "9:16"]) { await d.getByLabel("Aspect ratio").selectOption(r); await wait(1500); }
await p.goto(B + "/life"); await cap("Life Lore: one story across platforms, units never added together."); await wait(5500);
await p.goto(B + "/loreprint"); await cap("Loreprint: generative art from your year."); await wait(1500);
for (const s of ["Pulse", "Mosaic", "Bloom"]) { await p.getByRole("radio", { name: new RegExp(`^${s}`) }).check(); await wait(1600); }
await p.goto(B + "/identity"); await cap("Lore Identity cards. Private beta. Synthetic demo data."); await wait(4000);
await c.close(); await b.close();
const webm = fs.readdirSync(tmp).find((f) => f.endsWith(".webm"));
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${tmp}/${webm}`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", "portfolio/walkthrough.mp4"]);
console.log(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", "portfolio/walkthrough.mp4"]).toString().trim(), "s");
