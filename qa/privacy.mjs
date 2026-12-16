// Production privacy check with a synthetic ChatGPT-shaped file full of marker strings.
// Usage: BASE=https://… [VERCEL_BYPASS=secret] node qa/privacy.mjs   (default BASE=http://localhost:3100)
// Asserts: no request carries a marker, no third-party host is contacted, data persists across reload, delete-all empties IndexedDB,
// feedback report omits markers and file names. Prints every distinct request (method, host, path) so each can be justified.
import { chromium } from "@playwright/test";
const BASE = (process.env.BASE ?? "http://localhost:3100").replace(/\/$/, "");
const headers = process.env.VERCEL_BYPASS ? { "x-vercel-protection-bypass": process.env.VERCEL_BYPASS, "x-vercel-set-bypass-cookie": "true" } : undefined;
const MARK = ["SECRET-TITLE-XJ9", "SECRET-MESSAGE-QW7", "conversations.json"];
const convos = Array.from({ length: 30 }, (_, i) => ({ title: MARK[0] + i, create_time: 1_700_000_000 + i * 86_400,
  mapping: { n: { message: { author: { role: "user" }, create_time: 1_700_000_000 + i * 86_400 + 60, content: { content_type: "text", parts: [MARK[1] + i] } } } } }));
const b = await chromium.launch(); const ctx = await b.newContext({ extraHTTPHeaders: headers }); const page = await ctx.newPage();
const reqs = []; const bad = []; const errors = [];
page.on("request", (r) => { const u = new URL(r.url()); if (u.protocol === "data:" || u.protocol === "blob:") return; reqs.push(`${r.method()} ${u.host}${u.pathname.replace(/[0-9a-f]{8,}/g, "…")}`); const body = r.postData() ?? ""; if (MARK.some((m) => (r.url() + body).includes(m))) bad.push(r.url()); });
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160))); page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
const ok = (c, msg) => { console.log(c ? "PASS" : "FAIL", msg); if (!c) process.exitCode = 1; };
await page.goto(BASE + "/import"); await page.waitForLoadState("networkidle");
await page.setInputFiles('input[type="file"]', { name: "conversations.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(convos)) });
await page.getByText(/30 (records|prompts)|Records/i).first().waitFor({ timeout: 20000 }).catch(() => {});
await page.getByRole("button", { name: /Import \d+ records/ }).click();
await page.getByRole("status").filter({ hasText: /Imported/ }).waitFor({ timeout: 20000 });
await page.waitForTimeout(1500);
const origin = new URL(BASE).host;
ok(bad.length === 0, `no request contained a marker (title, message text, file name): ${bad.length} found`);
ok(reqs.every((r) => r.split(" ")[1].startsWith(origin)), "every request so far went to the app's own origin");
await page.reload(); await page.waitForLoadState("networkidle");
await page.goto(BASE + "/dashboard");
ok(await page.getByText(/ChatGPT/i).first().isVisible().catch(() => false), "imported dataset is listed after reload and navigation");
const idb = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open("rewind"); r.onsuccess = () => { const db = r.result; const n = [...db.objectStoreNames]; if (!n.length) return res({ stores: 0, n: 0, text: "" }); const tx = db.transaction(n, "readonly"); let c = 0, text = ""; for (const s of n) { const g = tx.objectStore(s).getAll(); g.onsuccess = () => { c += g.result.length; text += JSON.stringify(g.result); }; } tx.oncomplete = () => { db.close(); res({ stores: n.length, n: c, text }); }; }; }));
const before = await idb();
ok(before.n > 0, `IndexedDB holds the data (${before.n} entries)`);
ok(!before.text.includes(MARK[1]), "stored records contain no message text");
console.log(before.text.includes(MARK[0]) ? "NOTE conversation titles ARE stored locally (documented: used for 'top chats'); they never appear in any request" : "NOTE titles are not stored");
await page.goto(BASE + "/help"); await page.getByLabel(/Describe it/).fill("note");
const report = (await page.getByLabel("Report preview").textContent()) ?? "";
ok(!MARK.some((m) => report.includes(m)) && !/\.json|\.zip|\.csv/.test(report), "feedback report excludes markers and file names by default");
await page.goto(BASE + "/settings"); await page.getByLabel("Type DELETE to confirm").fill("DELETE");
await page.getByRole("button", { name: /Permanently delete/ }).click(); await page.getByText("All local data was deleted.").waitFor();
const after = await idb(); ok(after.n === 0, `delete-all leaves ${after.n} entries in IndexedDB`);
for (const p of ["/api/account/delete", "/api/integrations/github/start", "/api/integrations/github/sync"]) {
  const r = await page.request.fetch(BASE + p, { method: p.includes("start") ? "GET" : "POST", headers, maxRedirects: 0 });
  const t = await r.text(); ok(r.status() >= 400 || r.status() === 307 || r.status() === 302, `${p} answers ${r.status()} without credentials`); ok(!/user|token|email/i.test(t) || r.status() >= 400, `${p} leaks nothing`);
}
const uniq = [...new Set(reqs)].sort(); console.log("\nDistinct requests:\n" + uniq.join("\n")); console.log("\nConsole/page errors:", errors.length ? errors : "none");
if (errors.length) process.exitCode = 1;
await b.close();
