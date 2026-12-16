// Performance benchmark against a running production server (npx next start -p 3100).
// Usage: node qa/bench.mjs [sizes=10000,100000,500000] ; outputs JSON lines. Synthetic data only; files go to $TMPDIR and are deleted.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3100";
const sizes = (process.argv[2] ?? "10000,100000,500000").split(",").map(Number);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lore-bench-"));
const out = [];
const log = (o) => { out.push(o); console.log(JSON.stringify(o)); };
log({ env: { cpu: os.cpus()[0].model, cores: os.cpus().length, memGB: Math.round(os.totalmem() / 2 ** 30), os: `${os.platform()} ${os.release()}`, node: process.version } });

const mk = (n) => {
  const f = path.join(tmp, `Streaming_History_Audio_${n}.json`);
  const fd = fs.openSync(f, "w"); fs.writeSync(fd, "[");
  const base = Date.UTC(2024, 0, 1), step = Math.floor((2.8 * 365 * 864e5) / n);
  for (let i = 0; i < n; i += 5000) {
    const rows = []; for (let j = i; j < Math.min(n, i + 5000); j++) rows.push(JSON.stringify({ ts: new Date(base + j * step).toISOString(), ms_played: 60000 + (j % 240) * 1000, master_metadata_album_artist_name: "Artist " + (j % 900), master_metadata_track_name: "Track " + (j % 9000), skipped: j % 7 === 0, reason_end: "trackdone", platform: "ios" }));
    fs.writeSync(fd, (i ? "," : "") + rows.join(","));
  }
  fs.writeSync(fd, "]"); fs.closeSync(fd); return f;
};

const browser = await chromium.launch({ args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"] });
const heap = (p) => p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 2 ** 20));

for (const n of sizes) {
  const file = mk(n), mb = Math.round(fs.statSync(file).size / 2 ** 20);
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  await p.goto(`${BASE}/import`); await p.evaluate(() => indexedDB.deleteDatabase("rewind")); await p.reload();
  const base = await heap(p); let peak = base;
  const timer = setInterval(() => heap(p).then((h) => { peak = Math.max(peak, h); }).catch(() => {}), 100);
  const t0 = Date.now();
  await p.setInputFiles('input[type="file"]', file);
  await p.getByRole("heading", { name: /Spotify detected/ }).waitFor({ timeout: 600000 });
  const parseMs = Date.now() - t0;
  const heapAfterParse = await heap(p);
  const t1 = Date.now();
  await p.getByRole("button", { name: /^Import [\d,]+ records/ }).click();
  await p.getByRole("status").filter({ hasText: /Imported/ }).waitFor({ timeout: 600000 });
  const saveMs = Date.now() - t1; clearInterval(timer);
  const quota = await p.evaluate(async () => (await navigator.storage.estimate()).usage);
  // read back + analyse through the real recap path (worker)
  await p.goto(`${BASE}/life`); const t2 = Date.now();
  await p.getByRole("region", { name: "Lore Timeline" }).waitFor({ timeout: 600000 });
  const recapMs = Date.now() - t2;
  log({ records: n, fileMB: mb, parseToPreviewMs: parseMs, saveToIndexedDBMs: saveMs, recapLoadAnalyseMs: recapMs, heapBaseMB: base, heapPeakMB: peak, heapAfterParseMB: heapAfterParse, idbUsageMB: Math.round(quota / 2 ** 20) });
  await ctx.close(); fs.unlinkSync(file);
}

// raw IndexedDB: one array value per dataset (same shape as records.ts)
{
  const ctx = await browser.newContext(); const p = await ctx.newPage(); await p.goto(`${BASE}/privacy`);
  for (const n of sizes) {
    const r = await p.evaluate(async (n) => {
      const recs = Array.from({ length: n }, (_, i) => ({ platform: "spotify", ts: 1.7e12 + i * 60000, kind: "play", entity: "Artist " + (i % 900), item: "Track " + (i % 9000), value: 60000 + (i % 240) * 1000 }));
      const open = () => new Promise((ok, bad) => { const q = indexedDB.open("bench", 1); q.onupgradeneeded = () => q.result.createObjectStore("kv"); q.onsuccess = () => ok(q.result); q.onerror = () => bad(q.error); });
      const db = await open(); const tx = (m) => db.transaction("kv", m).objectStore("kv");
      const t0 = performance.now(); await new Promise((ok, bad) => { const q = tx("readwrite").put(recs, "k"); q.onsuccess = ok; q.onerror = bad; });
      const w = performance.now() - t0; const t1 = performance.now();
      const got = await new Promise((ok, bad) => { const q = tx("readonly").get("k"); q.onsuccess = () => ok(q.result.length); q.onerror = bad; });
      const rd = performance.now() - t1; db.close(); indexedDB.deleteDatabase("bench"); return { w, rd, got };
    }, n);
    log({ rawIndexedDB: n, writeMs: Math.round(r.w), readMs: Math.round(r.rd), readBackRecords: r.got });
  }
  await ctx.close();
}

if (process.env.IMPORT_ONLY) { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0); }

// load + routes + animation, desktop and throttled "mobile" (Pixel 7 viewport, 4x CPU slowdown via CDP)
for (const mode of ["desktop", "mobile-4xCPU"]) {
  const ctx = await browser.newContext(mode === "desktop" ? { viewport: { width: 1280, height: 800 } } : { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  if (mode !== "desktop") { const c = await ctx.newCDPSession(p); await c.send("Emulation.setCPUThrottlingRate", { rate: 4 }); }
  await p.addInitScript(() => { window.__lcp = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); });
  for (const route of ["/", "/dashboard", "/import", "/studio"]) {
    await p.goto(`${BASE}${route}`, { waitUntil: "load" }); await p.waitForTimeout(1500);
    const m = await p.evaluate(() => { const n = performance.getEntriesByType("navigation")[0], fcp = performance.getEntriesByName("first-contentful-paint")[0]; const bytes = performance.getEntriesByType("resource").reduce((s, r) => s + (r.transferSize || 0), 0) + n.transferSize; return { ttfb: Math.round(n.responseStart), fcp: Math.round(fcp?.startTime ?? 0), lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3), load: Math.round(n.loadEventEnd), kb: Math.round(bytes / 1024) }; });
    log({ mode, route, ...m });
  }
  // client-side route transitions (app shell navigation)
  await p.goto(`${BASE}/dashboard`); await p.waitForTimeout(800);
  const tr = [];
  for (const [name, h] of [["Import studio", /Import studio/], ["Life Lore", /Life Lore/], ["Lore vs. Lore", /Lore vs/], ["Overview", /Overview|Your/]]) {
    const t = Date.now(); await p.getByRole("link", { name: new RegExp(name.replace(/\./g, "\\.")) }).first().click(); await p.getByRole("heading", { level: 1 }).first().waitFor(); await p.waitForFunction((n) => document.querySelector("h1")?.textContent?.match(n), h.source ? new RegExp(h.source) : h).catch(() => {}); tr.push({ to: name, ms: Date.now() - t });
  }
  log({ mode, routeTransitions: tr });
  // animation: autoplay demo recap, rAF intervals + long tasks
  await p.goto(`${BASE}/wrapped/demo`); await p.waitForTimeout(500);
  await p.getByRole("region", { name: /Lore recap/ }).focus().catch(() => {});
  await p.evaluate(() => { window.__dts = []; window.__long = 0; window.__longMs = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__long++; window.__longMs += e.duration; } }).observe({ entryTypes: ["longtask"] }); let last = performance.now(); const f = (t) => { window.__dts.push(t - last); last = t; if (!window.__stop) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  for (let i = 0; i < 16; i++) { await p.keyboard.press("ArrowRight"); await p.waitForTimeout(500); }
  const a = await p.evaluate(() => { window.__stop = true; return { dts: window.__dts, long: window.__long, longMs: window.__longMs }; });
  const ds = a.dts.slice(5).sort((x, y) => x - y); const pc = (q) => +ds[Math.floor(ds.length * q)].toFixed(1);
  log({ mode, slideAdvance16x500ms: { frames: ds.length, avgFps: +(1000 / (ds.reduce((s, x) => s + x, 0) / ds.length)).toFixed(1), p50ms: pc(0.5), p95ms: pc(0.95), p99ms: pc(0.99), over33ms: ds.filter((x) => x > 33.4).length, longTasks: a.long, longTaskMs: Math.round(a.longMs) } });
  await ctx.close();
}

// memory during video export (all 27 demo slides, 1 s each, 1:1) in Chromium, one fresh page per quality
for (const q of ["sd", "hd"]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage();
  await p.goto(`${BASE}/wrapped/demo`); const total = Number(await p.getByRole("progressbar").first().getAttribute("aria-valuemax"));
  for (let i = 1; i < total; i++) await p.keyboard.press("ArrowRight");
  await p.getByRole("button", { name: "Export…" }).click(); const d = p.getByRole("dialog", { name: "Export" }); await d.getByRole("tab", { name: "Video" }).click();
  await d.getByLabel("Seconds per slide").selectOption("1"); await d.getByLabel("Aspect ratio").selectOption("1:1");
  await d.getByLabel(/Quality/).selectOption(q).catch(() => {});
  const base = await heap(p); let peak = base; const timer = setInterval(() => heap(p).then((h) => { peak = Math.max(peak, h); }).catch(() => {}), 100);
  const t0 = Date.now(); await d.getByRole("button", { name: "Record video" }).click(); await d.getByRole("link", { name: /Download/ }).waitFor({ timeout: 300000 }); clearInterval(timer);
  log({ videoExport: q, slides: total, wallS: +((Date.now() - t0) / 1000).toFixed(1), heapBaseMB: base, heapPeakMB: peak, result: (await d.getByRole("status").last().innerText().catch(() => "")).slice(0, 60) });
  await ctx.close();
}
await browser.close(); fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(process.env.BENCH_OUT ?? "/dev/null", out.map((o) => JSON.stringify(o)).join("\n"));
