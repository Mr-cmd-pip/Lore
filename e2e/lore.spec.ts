import JSZip from "jszip";
import { expect, test, type Page } from "@playwright/test";

const spotifyRows = Array.from({ length: 60 }, (_, i) => ({
  ts: new Date(Date.UTC(2026, 2, 1 + (i % 6), 22, i)).toISOString(), ms_played: 200000 + i * 1000,
  master_metadata_track_name: `Track ${i % 7}`, master_metadata_album_artist_name: `Artist ${i % 3}`,
}));
const spotifyFile = { name: "Streaming_History_Audio_2026.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(spotifyRows)) };

test.beforeEach(async ({ page }) => { await page.goto("/"); await page.evaluate(() => indexedDB.deleteDatabase("rewind")); });

async function importSpotify(page: Page) {
  await page.goto("/import");
  await page.setInputFiles('input[type="file"]', spotifyFile);
  await expect(page.getByRole("heading", { name: /Spotify detected/ })).toBeVisible();
}

test("landing sample recap responds to the keyboard", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("progressbar").first();
  await page.getByLabel("Interactive sample recap").focus();
  await page.getByRole("region", { name: /Lore recap/ }).focus();
  const before = await bar.getAttribute("aria-valuenow");
  await page.keyboard.press("ArrowRight");
  await expect(bar).not.toHaveAttribute("aria-valuenow", before!);
  await expect(page.getByText("DEMO DATA").first()).toBeVisible();
});

test("import → preview → save, then a repeat import is flagged as duplicate", async ({ page }) => {
  await importSpotify(page);
  await expect(page.getByText("New records").locator("..")).toContainText("60");
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  await expect(page.getByText("Imported datasets").locator("..").getByText(/60 records/)).toBeVisible();
  await page.setInputFiles('input[type="file"]', spotifyFile);
  await expect(page.getByRole("button", { name: "Nothing new to import" })).toBeDisabled();
  await expect(page.getByText("Already imported").locator("..")).toContainText("60");
});

test("malformed and unsupported files give clear errors", async ({ page }) => {
  await page.goto("/import");
  await page.setInputFiles('input[type="file"]', { name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{not json") });
  await expect(page.locator("p[role=alert]")).toContainText("couldn't recognise");
  await page.setInputFiles('input[type="file"]', { name: "notes.docx", mimeType: "application/octet-stream", buffer: Buffer.from("hi") });
  await expect(page.locator("p[role=alert]")).toContainText("isn't supported");
  await page.setInputFiles('input[type="file"]', { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.locator("p[role=alert]")).toContainText("can't be mapped");
  await page.setInputFiles('input[type="file"]', { name: "empty.json", mimeType: "application/json", buffer: Buffer.from("[]") });
  await expect(page.locator("p[role=alert]")).toBeVisible();
});

test("a zip with a path-traversal entry is rejected", async ({ page }) => {
  const z = new JSZip(); z.file("../evil.json", "[]");
  await page.goto("/import");
  await page.setInputFiles('input[type="file"]', { name: "evil.zip", mimeType: "application/zip", buffer: await z.generateAsync({ type: "nodebuffer" }) });
  await expect(page.locator("p[role=alert]")).toContainText("unsafe path");
});

test("discord zip is detected without storing message text", async ({ page }) => {
  const z = new JSZip();
  z.file("messages/index.json", JSON.stringify({ "1": "general in Test Server" }));
  z.file("messages/c1/messages.json", JSON.stringify([{ ID: "1", Timestamp: "2026-01-05 21:00:00+00:00", Contents: "TOPSECRET", Attachments: "" }]));
  await page.goto("/import");
  await page.setInputFiles('input[type="file"]', { name: "package.zip", mimeType: "application/zip", buffer: await z.generateAsync({ type: "nodebuffer" }) });
  await expect(page.getByRole("heading", { name: /Discord detected/ })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("TOPSECRET");
});

test("unknown CSV goes through manual column mapping", async ({ page }) => {
  await page.goto("/import");
  await page.setInputFiles('input[type="file"]', { name: "runs.csv", mimeType: "text/csv", buffer: Buffer.from("when,what\n2026-01-02,run\n2026-01-03,swim\n") });
  await expect(page.getByRole("heading", { name: /Map columns/ })).toBeVisible();
  await page.getByRole("button", { name: "Preview import" }).click();
  await expect(page.getByText("New records").locator("..")).toContainText("2");
});

test("demo recap: keyboard to the summary, export PNG, replay", async ({ page }) => {
  await page.goto("/wrapped/demo");
  const bar = page.getByRole("progressbar");
  const total = Number(await bar.getAttribute("aria-valuemax"));
  await expect(page.getByText("DEMO DATA").first()).toBeVisible();
  for (let i = 1; i < total; i++) await page.keyboard.press("ArrowRight");
  await expect(bar).toHaveAttribute("aria-valuenow", String(total));
  await page.getByRole("button", { name: "Export…" }).click();
  const dlg = page.getByRole("dialog", { name: "Export" });
  await dlg.getByRole("button", { name: "Summary" }).click();
  await dlg.getByRole("button", { name: "Export PNG" }).click();
  const dl = page.waitForEvent("download");
  await dlg.getByRole("link", { name: "Download PNG" }).click();
  expect((await dl).suggestedFilename()).toMatch(/^lore-2026-9x16-\d+-summary\.png$/);
  await dlg.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Replay from start" }).click();
  await expect(bar).toHaveAttribute("aria-valuenow", "1");
});

test("reduced motion: recap starts paused and still navigable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/wrapped/demo");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await page.waitForTimeout(1200);
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
});

test("studio: excluding a statistic removes it from the preview and privacy list", async ({ page }) => {
  await importSpotify(page);
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  await page.goto("/studio?sources=spotify&period=year-2026");
  await expect(page.getByTestId("preview").getByRole("progressbar")).toBeVisible();
  await expect(page.getByText("the name of your #1")).toBeVisible();
  await page.getByRole("checkbox", { name: "Top five" }).uncheck();
  await expect(page.getByText("the name of your #1")).toHaveCount(0);
  await page.getByRole("button", { name: /Save recap/ }).click();
  await expect(page).toHaveURL(/\/wrapped\//);
  await expect(page.getByRole("progressbar")).toBeVisible();
});

test("empty period shows a message, not a broken recap", async ({ page }) => {
  await importSpotify(page);
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  await page.goto("/studio?sources=spotify&period=year-2019");
  await expect(page.getByText(/No activity in 2019/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Save recap/ })).toBeDisabled();
});

test("settings can permanently delete all data", async ({ page }) => {
  await importSpotify(page);
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Imported 60" })).toBeVisible(); // the write is committed before we navigate away
  await page.goto("/settings");
  const del = page.getByRole("button", { name: /Permanently delete/ });
  // a fill before hydration is reset by React, so retry until the confirmation actually enables the button
  await expect(async () => { await page.getByLabel("Type DELETE to confirm").fill("DELETE"); await expect(del).toBeEnabled({ timeout: 1000 }); }).toPass();
  await del.click();
  await expect(page.getByText("All local data was deleted.")).toBeVisible();
  // not just an empty UI: no record, dataset, log, recap or saved mapping is left in the database
  const left = await page.evaluate(() => new Promise<number>((res) => { const r = indexedDB.open("rewind"); r.onsuccess = () => { const db = r.result; let n = 0; const names = [...db.objectStoreNames]; if (!names.length) { db.close(); return res(0); } const tx = db.transaction(names, "readonly"); for (const s of names) { const c = tx.objectStore(s).count(); c.onsuccess = () => { n += c.result; }; } tx.oncomplete = () => { db.close(); res(n); }; }; }));
  expect(left).toBe(0);
  await page.goto("/dashboard");
  await expect(page.getByText("No datasets yet.")).toBeVisible();
});

test("@mobile tap advances the recap and layout doesn't overflow", async ({ page }) => {
  await page.goto("/wrapped/demo");
  const bar = page.getByRole("progressbar");
  await expect(bar).toBeVisible();
  await page.mouse.click(300, 400);
  await expect(bar).not.toHaveAttribute("aria-valuenow", "1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("unrecognised files offer structure-only diagnostics", async ({ page }) => {
  await page.goto("/import");
  await page.setInputFiles('input[type="file"]', { name: "mystery.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify([{ someField: "PRIVATE-VALUE", n: 1 }])) });
  await page.getByText("Technical details").click();
  const box = page.getByLabel("Import diagnostics");
  await expect(box).toHaveValue(/someField/);
  await expect(box).not.toHaveValue(/PRIVATE-VALUE/);
});

test("preview reports layout and data quality", async ({ page }) => {
  await importSpotify(page);
  await expect(page.getByText(/Layout:/)).toContainText("spotify-extended");
  await expect(page.getByText(/Data quality:/)).toContainText("good");
});

test("modes: guest by default, account unavailable without Supabase, private mode persists", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("radio", { name: /^Guest/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /^Account/ })).toBeDisabled();
  await expect(page.getByText(/Accounts, sync and public share links/).first()).toBeVisible();
  await page.getByRole("radio", { name: /^Private/ }).check();
  await expect.poll(() => page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open("rewind");
    r.onsuccess = () => { const g = r.result.transaction("kv").objectStore("kv").get("mode"); g.onsuccess = () => res(g.result); };
  }))).toBe("private");
  await page.reload();
  await expect(page.getByRole("radio", { name: /^Private/ })).toBeChecked();
});

test("login page explains itself and keeps guest mode one click away", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText(/Accounts, sync and public share links/)).toBeVisible();
  await page.getByRole("link", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

test("guest mode makes no Supabase requests while importing", async ({ page, baseURL }) => {
  const hosts: string[] = [];
  page.on("request", (r) => hosts.push(new URL(r.url()).host));
  await importSpotify(page);
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  expect(hosts.filter((h) => h && h !== new URL(baseURL!).host)).toEqual([]); // only the app's own origin // data:/blob: URLs have no host
});

test("callback and delete routes fail closed when accounts aren't configured", async ({ request, baseURL }) => {
  const own = new URL(baseURL!).origin;
  expect((await request.get("/auth/callback?code=x", { maxRedirects: 0 })).status()).toBe(307);
  const del = await request.post("/api/account/delete", { headers: { origin: own } });
  expect(del.status()).toBe(501);
  expect((await request.get("/api/integrations/github/start", { maxRedirects: 0 })).status()).toBe(501);
  expect((await request.post("/api/integrations/github/sync", { headers: { origin: own } })).status()).toBe(501);
  expect((await request.post("/api/integrations/github/sync", { headers: { origin: "https://evil.example" } })).status()).toBe(403);
});

test("public share page shows a neutral not-available state for unknown links and never throws", async ({ page }) => {
  await page.goto("/r/aaaaaaaaaaaaaaaaaaaaaaaa");
  await expect(page.getByRole("heading", { name: /isn.t available/ })).toBeVisible();
  await page.goto("/r/short");
  await expect(page.getByRole("heading", { name: /isn.t available/ })).toBeVisible();
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toMatch(/noindex/);
});

test("xlsx upload: suggested mapping, explicit day-first dates, preset remembered", async ({ page }) => {
  const z = new JSZip();
  z.file("xl/workbook.xml", '<workbook><sheets><sheet name="Walks" sheetId="1"/></sheets></workbook>');
  z.file("xl/worksheets/sheet1.xml", `<worksheet><sheetData>
    <row r="1"><c r="A1" t="inlineStr"><is><t>Date</t></is></c><c r="B1" t="inlineStr"><is><t>Sport</t></is></c><c r="C1" t="inlineStr"><is><t>Distance</t></is></c></row>
    <row r="2"><c r="A2" t="inlineStr"><is><t>25/01/2026</t></is></c><c r="B2" t="inlineStr"><is><t>walk</t></is></c><c r="C2"><f>2+2</f><v>4</v></c></row>
    <row r="3"><c r="A3" t="inlineStr"><is><t>26/01/2026</t></is></c><c r="B3" t="inlineStr"><is><t>run</t></is></c><c r="C3"><v>6</v></c></row></sheetData></worksheet>`);
  const buffer = await z.generateAsync({ type: "nodebuffer" });
  await page.goto("/import");
  await page.setInputFiles('input[type="file"]', { name: "walks.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer });
  await expect(page.getByRole("heading", { name: /Map columns/ })).toBeVisible();
  await expect(page.getByLabel("Date / time column (required)")).toHaveValue("Date");
  await expect(page.getByLabel("Category column (optional)")).toHaveValue("Sport");
  await expect(page.getByLabel(/Number column/)).toHaveValue("Distance");
  await expect(page.getByLabel("Date format")).toHaveValue("dmy"); // 25/01 can only be day-first
  await expect(page.getByText(/2026-01-25T00:00:00Z/)).toBeVisible();
  await page.getByRole("button", { name: "Preview import" }).click();
  await expect(page.getByText("New records").locator("..")).toContainText("2");
  // same layout again → the saved mapping is applied
  await page.reload();
  await page.setInputFiles('input[type="file"]', { name: "walks.xlsx", mimeType: "application/octet-stream", buffer });
  await expect(page.getByText(/saved mapping for this layout was applied/)).toBeVisible();
});

test("unsupported legacy .xls is rejected with guidance", async ({ page }) => {
  await page.goto("/import");
  await page.setInputFiles('input[type="file"]', { name: "old.xls", mimeType: "application/vnd.ms-excel", buffer: Buffer.from("x") });
  await expect(page.getByRole("alert").filter({ hasText: /isn.t supported/ })).toBeVisible();
});

test("Life Lore shows each platform in its own units and a timeline", async ({ page }) => {
  await page.goto("/life");
  await expect(page.getByRole("heading", { name: "Life Lore" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Spotify" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "GitHub" })).toBeVisible();
  await expect(page.getByText(/never added together/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lore Timeline" })).toBeVisible();
  await page.getByText("Lore Identity traits").first().click();
  await expect(page.getByText(/Night Owl/).first()).toBeVisible();
});

test("Lore vs. Lore explains why a comparison isn't fair", async ({ page }) => {
  await page.goto("/compare");
  await page.getByLabel("Period A month").selectOption("2");
  await page.getByLabel("Period B month").selectOption("3");
  await expect(page.getByRole("note").filter({ hasText: /different lengths/ })).toBeVisible();
  await page.getByLabel("Period B month").selectOption("1");
  await page.getByLabel("Period A month").selectOption("3");
  await expect(page.getByRole("table")).toContainText("Per active day");
});

test("Loreprint is deterministic and downloads a PNG", async ({ page }) => {
  await page.goto("/loreprint");
  const art = page.getByRole("img", { name: /Loreprint/ });
  await expect(art.locator("path").first()).toBeVisible();
  const first = await art.innerHTML();
  await page.reload();
  await expect(art.locator("path").first()).toBeVisible();
  expect(await art.innerHTML()).toBe(first);
  const dl = page.waitForEvent("download");
  await page.getByLabel("PNG size (short side)").selectOption("1080");
  await page.getByRole("button", { name: "Download PNG" }).click();
  expect((await dl).suggestedFilename()).toBe("loreprint-orbit-1x1-2026-1080.png");
});

test("video export records a real file with progress and honest format @video", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/wrapped/demo");
  // Playwright's Linux WebKit build ships without MediaRecorder; the app then (correctly) says video isn't available, covered by the test below.
  test.skip(await page.evaluate(() => typeof MediaRecorder === "undefined"), "this browser build has no MediaRecorder");
  const bar = page.getByRole("progressbar").first();
  const total = Number(await bar.getAttribute("aria-valuemax"));
  for (let i = 1; i < total; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Export…" }).click();
  const dlg = page.getByRole("dialog", { name: "Export" });
  await dlg.getByRole("tab", { name: "Video" }).click();
  await expect(dlg).toContainText(/Your browser will produce a (WebM|MP4) file/);
  await dlg.getByLabel("Seconds per slide").selectOption("1");
  await dlg.getByLabel("Aspect ratio").selectOption("1:1");
  // Three slides, not all of them: the recording is real-time and slide capture is CPU-bound, so a 27-slide export takes ~50 s in Firefox
  // on an idle machine and misses any fixed window under parallel load. Three still exercises capture, transitions and the recorder.
  await dlg.getByRole("button", { name: "Summary" }).click();
  await dlg.getByRole("checkbox", { name: /^1\./ }).check();
  await dlg.getByRole("checkbox", { name: /^2\./ }).check();
  await expect(dlg).toContainText("Slides (3 of");
  await dlg.getByRole("button", { name: "Record video" }).click();
  await expect(dlg.getByRole("progressbar", { name: "Export progress" })).toBeVisible({ timeout: 60_000 });
  const link = dlg.getByRole("link", { name: /Download (WEBM|MP4)/ });
  await expect(link).toBeVisible({ timeout: 60_000 });
  // the produced file must decode, have the requested size and a real duration, and actually play
  const media = await page.evaluate(async ([href, slides]) => {
    const v = document.createElement("video"); v.muted = true; v.src = href as string;
    await new Promise<void>((ok, bad) => { v.onloadedmetadata = () => ok(); v.onerror = () => bad(new Error("video failed to load")); });
    if (!Number.isFinite(v.duration)) { // MediaRecorder files often lack a duration header: seek past the end to learn it
      await new Promise<void>((ok) => { v.ondurationchange = () => { if (Number.isFinite(v.duration)) ok(); }; v.currentTime = 1e7; });
      v.currentTime = 0;
    }
    await v.play(); await new Promise((r) => setTimeout(r, 800)); const t = v.currentTime; v.pause();
    return { w: v.videoWidth, h: v.videoHeight, duration: v.duration, played: t, slides };
  }, [await link.getAttribute("href"), 3] as const);
  expect([media.w, media.h]).toEqual([720, 720]);
  expect(Math.abs(media.duration - 3)).toBeLessThan(1.5); // 1 s per slide
  expect(media.played).toBeGreaterThan(0.2);
  await expect(dlg.getByText(/could only record/)).toHaveCount(0); // the app's own duration check agrees the file is complete
  const dl = page.waitForEvent("download");
  await link.click();
  const file = await (await dl).path();
  expect((await import("node:fs")).statSync(file).size).toBeGreaterThan(5_000);
  expect(await link.getAttribute("download")).toMatch(/-1x1\.(webm|mp4)$/);
  expect((await dlg.textContent())!).toMatch(/Done: [\d.]+ (MB|KB)/);
});

test("video export can be cancelled, and unsupported browsers get a clear message", async ({ page }) => {
  await page.goto("/wrapped/demo");
  const total = Number(await page.getByRole("progressbar").first().getAttribute("aria-valuemax"));
  for (let i = 1; i < total; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Export…" }).click();
  const dlg = page.getByRole("dialog", { name: "Export" });
  await dlg.getByRole("tab", { name: "Video" }).click();
  if (!(await page.evaluate(() => typeof MediaRecorder === "undefined"))) { // Linux WebKit has none: only the unsupported path below applies
    await dlg.getByRole("button", { name: "Record video" }).click();
    await dlg.getByRole("button", { name: "Cancel" }).click();
    await expect(dlg.getByRole("button", { name: "Record video" })).toBeVisible();
    await expect(dlg.getByRole("link", { name: /Download/ })).toHaveCount(0);
  }
  await dlg.getByRole("button", { name: "Close" }).click();
  await page.addInitScript(() => { Object.defineProperty(window, "MediaRecorder", { value: undefined }); });
  await page.reload();
  const t2 = Number(await page.getByRole("progressbar").first().getAttribute("aria-valuemax"));
  for (let i = 1; i < t2; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Export…" }).click();
  await page.getByRole("dialog", { name: "Export" }).getByRole("tab", { name: "Video" }).click();
  await expect(page.getByRole("dialog", { name: "Export" })).toContainText(/video export isn.t available/);
});

test("security headers and CSP are served; app still works under CSP", async ({ page, request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["content-security-policy"]).toMatch(/frame-ancestors 'none'/);
  expect(h["x-powered-by"]).toBeUndefined();
  const violations: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text()); });
  await importSpotify(page);
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  await page.goto("/wrapped/demo");
  await expect(page.getByRole("progressbar").first()).toBeVisible();
  await page.goto("/loreprint");
  await expect(page.getByRole("img", { name: /Loreprint/ })).toBeVisible();
  expect(violations).toEqual([]);
});

test("privacy page, sitemap, robots and OG image exist", async ({ page, request }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.locator("#delete")).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Terms", exact: true })).toBeVisible();
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/privacy"); expect(sitemap).toContain("/terms");
  expect(await (await request.get("/robots.txt")).text()).toMatch(/Disallow: \/r\//);
  const og = await request.get("/opengraph-image");
  expect(og.headers()["content-type"]).toBe("image/png");
});

test("recap includes the calendar heatmap and a resolving ranking", async ({ page }) => {
  await page.goto("/wrapped/demo");
  await page.keyboard.press("Space");
  for (let i = 0; i < 40 && !(await page.getByText("Every day, at a glance").first().isVisible()); i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(350); }
  await expect(page.getByRole("img", { name: /Calendar heatmap: active on \d+ days/ })).toBeVisible();
  await page.goto("/wrapped/demo");
  await page.keyboard.press("Space");
  for (let i = 0; i < 40 && !(await page.getByText("Your top artists").first().isVisible()); i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(350); }
  const first = page.locator("ol li").first();
  await expect(first).toContainText("Velvet Static", { timeout: 5000 }); // after the re-sort the leader is first
});

test("export studio: PNG dimensions follow ratio and resolution, multi-slide gives a zip", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/wrapped/demo");
  const total = Number(await page.getByRole("progressbar").first().getAttribute("aria-valuemax"));
  for (let i = 1; i < total; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Export…" }).click();
  const dlg = page.getByRole("dialog", { name: "Export" });
  await dlg.getByRole("button", { name: "Summary" }).click();
  const cases: [string, string, number, number][] = [["4:5", "1", 1080, 1350], ["16:9", "1", 1920, 1080], ["1:1", "2", 2160, 2160]];
  for (const [ratio, scale, w, h] of cases) {
    await dlg.getByLabel("Aspect ratio").selectOption(ratio);
    await dlg.getByLabel("Resolution").selectOption(scale);
    await dlg.getByRole("button", { name: "Export PNG" }).click();
    const link = dlg.getByRole("link", { name: "Download PNG" });
    await expect(link).toBeVisible({ timeout: 60_000 });
    const dims = await page.evaluate(async (href) => { const img = new Image(); img.src = href; await img.decode(); return [img.naturalWidth, img.naturalHeight]; }, (await link.getAttribute("href"))!);
    expect(dims).toEqual([w, h]);
  }
  // two slides → one zip with two PNGs
  await dlg.getByRole("button", { name: "Current" }).click();
  await dlg.getByRole("checkbox").nth(1).check();
  await dlg.getByLabel("Resolution").selectOption("1");
  await dlg.getByRole("button", { name: "Export 2 PNGs" }).click();
  const zip = dlg.getByRole("link", { name: "Download ZIP" });
  await expect(zip).toBeVisible({ timeout: 60_000 });
  expect(await zip.getAttribute("download")).toMatch(/\.zip$/);
});

test("export studio: theme and background options change the render", async ({ page }) => {
  await page.goto("/wrapped/demo");
  await page.keyboard.press("Space");
  const total = Number(await page.getByRole("progressbar").first().getAttribute("aria-valuemax"));
  for (let i = 1; i < total; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Export…" }).click();
  const dlg = page.getByRole("dialog", { name: "Export" });
  const prev = dlg.getByRole("img", { name: /Preview of/ });
  await expect(prev).toBeVisible();
  const before = await prev.screenshot();
  await dlg.getByLabel("Theme").selectOption("paper");
  await expect.poll(async () => (await prev.screenshot()).equals(before)).toBe(false);
  await dlg.getByLabel("Show background shapes").uncheck();
  await expect(dlg.getByLabel("Show background shapes")).not.toBeChecked();
});

test("PDF export opens the browser print flow with one page per slide", async ({ page }) => {
  await page.goto("/wrapped/demo");
  await page.keyboard.press("Space");
  const total = Number(await page.getByRole("progressbar").first().getAttribute("aria-valuemax"));
  for (let i = 1; i < total; i++) await page.keyboard.press("ArrowRight");
  await page.evaluate(() => { (window as unknown as { __printed: number }).__printed = 0; window.print = () => { (window as unknown as { __printed: number }).__printed++; }; });
  await page.getByRole("button", { name: "Export…" }).click();
  const dlg = page.getByRole("dialog", { name: "Export" });
  await dlg.getByRole("tab", { name: "PDF" }).click();
  await expect(dlg).toContainText(/Save as PDF/);
  await dlg.getByRole("button", { name: "Open print dialog" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  await expect(page.locator(".print-sheet > div")).toHaveCount(1);
  expect(await page.locator(".print-sheet style").textContent()).toMatch(/@page \{ size: 152mm 270mm/);
});

test("Life Lore 2.0: customise chapters, play the story, hide names, export is offered", async ({ page }) => {
  await page.goto("/life");
  await expect(page.getByRole("heading", { name: "Life Lore", exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: /Your memorable milestones/ }).uncheck();
  await page.getByRole("checkbox", { name: /Hide names/ }).check();
  await page.getByRole("button", { name: "Play Life Lore" }).click();
  const bar = page.getByRole("progressbar").first();
  await page.keyboard.press("Space");
  // default demo sources are Spotify, GitHub and Netflix, so "explored" has no data and milestones are off:
  // intro, year, entertained, created, active, identity, summary
  await expect(bar).toHaveAttribute("aria-valuemax", "7");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Your digital year").first()).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("What kept you entertained").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Velvet Static"); // hidden names
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Export…" })).toBeVisible();
});

test("Life Lore custom range validates the dates", async ({ page }) => {
  await page.goto("/life");
  await page.getByLabel("Period").selectOption("custom");
  await page.getByLabel("From", { exact: true }).fill("2026-06-01");
  await page.getByLabel("To", { exact: true }).fill("2026-01-01");
  await expect(page.getByRole("alert").filter({ hasText: /on or before/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play Life Lore" })).toBeDisabled();
  await page.getByLabel("To", { exact: true }).fill("2026-12-31");
  await expect(page.getByRole("button", { name: "Play Life Lore" })).toBeEnabled();
});

test("Loreprint 2.0: six styles differ, ratio changes the PNG, SVG export carries no personal data", async ({ page }) => {
  await page.goto("/loreprint");
  const art = page.getByRole("img", { name: /Your Loreprint/ });
  const seen = new Set<string>();
  for (const name of ["Orbit", "Pulse", "Mosaic", "Constellation", "Bloom", "Chronicle"]) {
    await page.getByRole("radio", { name: new RegExp(`^${name}`) }).check();
    await expect(art).toHaveAttribute("aria-label", new RegExp(name));
    await expect(art.locator("path").first()).toBeVisible();
    seen.add(await art.innerHTML());
    await expect(page.getByRole("heading", { name: "How your data shapes this" })).toBeVisible();
  }
  expect(seen.size).toBe(6);
  // 4:5 at 1080 short side → 1080×1350
  await page.getByLabel("Aspect ratio").selectOption("4:5");
  await page.getByLabel("PNG size (short side)").selectOption("1080");
  const png = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const pngFile = await (await png).path();
  const buf = (await import("node:fs")).readFileSync(pngFile);
  expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual([1080, 1350]);
  // SVG: title only, no names/metadata
  await page.getByLabel("Title").fill("My 2026");
  const svgDl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SVG" }).click();
  const d = await svgDl;
  expect(d.suggestedFilename()).toBe("loreprint-chronicle-4x5-2026.svg");
  const svg = (await import("node:fs")).readFileSync((await d.path())!, "utf8");
  expect(svg).toContain("<title>My 2026</title>");
  expect(svg).not.toMatch(/Velvet Static|demo|Spotify|GitHub|<metadata|<desc|data-/i);
});

test("Lore Identity: cards with visible rules, per-card PNG at 2160×2700", async ({ page }) => {
  await page.goto("/identity");
  await expect(page.getByRole("heading", { name: "Lore Identity", exact: true })).toBeVisible();
  const cards = page.getByRole("img", { name: /Lore Identity card/ });
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBe(3);
  await page.getByText("How this was decided").first().click();
  await expect(page.getByText(/threshold|rule|activity on 80%|or more/i).first()).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download card (PNG)" }).first().click();
  const d = await dl;
  expect(d.suggestedFilename()).toMatch(/^lore-identity-spotify-[a-z-]+\.png$/);
  const buf = (await import("node:fs")).readFileSync((await d.path())!);
  expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual([2160, 2700]);
});

test("Lore vs. Lore: quarter vs custom range, rankings and coverage shown", async ({ page }) => {
  await page.goto("/compare");
  await page.getByLabel("Period A type").selectOption("quarter");
  await page.getByLabel("Period A quarter").selectOption("1");
  await page.getByLabel("Period B type").selectOption("custom");
  await page.getByLabel("Period B from").fill("2026-04-01");
  await page.getByLabel("Period B to").fill("2026-06-30");
  await expect(page.getByText(/Your imported data covers 2026-01-01 to/)).toBeVisible();
  await expect(page.getByRole("table")).toContainText("Per calendar day");
  await expect(page.getByRole("heading", { name: /Ranking in/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /New milestones in/ })).toBeVisible();
  await page.getByLabel("Period B to").fill("2026-03-01");
  await expect(page.getByRole("alert").filter({ hasText: /on or before/ })).toBeVisible();
});

test("Lore vs. Lore: a period before the data says missing, not zero", async ({ page }) => {
  await page.goto("/compare");
  await page.getByLabel("Period B type").selectOption("year");
  await page.getByLabel("Period B year").selectOption("2023");
  await expect(page.getByRole("note").filter({ hasText: /missing, not zero/ })).toBeVisible();
});

test("Lore Timeline: filter by platform and kind, jump to a month", async ({ page }) => {
  await page.goto("/life");
  const tl = page.getByRole("region", { name: "Lore Timeline" });
  await expect(tl).toBeVisible();
  const count = () => tl.locator("li").count();
  const all = await count();
  await tl.getByRole("checkbox", { name: "Spotify (demo data)" }).uncheck();
  expect(await count()).toBeLessThan(all);
  await tl.getByRole("checkbox", { name: "Starts" }).uncheck();
  await expect(tl.getByText(/First activity in this period/)).toHaveCount(0);
  await tl.getByLabel("Jump to month").selectOption({ index: 2 });
  await expect(tl.getByRole("heading", { level: 3 }).first()).toBeVisible();
  await expect(tl.getByRole("button", { name: "Next month" })).toBeEnabled();
});

test("guided import: steps, diagnostics, wrong-source warning, done state", async ({ page }) => {
  await page.goto("/import");
  const steps = page.getByRole("list", { name: "Import steps" });
  await expect(steps.getByRole("listitem").nth(1)).toHaveAttribute("aria-current", "step");
  await page.getByLabel("Source", { exact: true }).selectOption("discord");
  await expect(page.getByText(/How to get it:/)).toBeVisible();
  await page.setInputFiles('input[type="file"]', spotifyFile);
  const diag = page.getByLabel("Import diagnostics");
  await expect(diag).toContainText("Spotify");
  await expect(diag).toContainText("60 records read, 60 new, 0 duplicate");
  await expect(diag).toContainText(/Covers \d{4}-\d{2}-\d{2} to/);
  await expect(diag).toContainText("Stats this unlocks");
  await expect(page.getByText(/You chose Discord, but this looks like Spotify/)).toBeVisible();
  await expect(steps.getByRole("listitem").nth(3)).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /Imported 60 Spotify records/ })).toBeVisible();
  await expect(steps.getByRole("listitem").nth(6)).toHaveAttribute("aria-current", "step");
});

test("import cancel: held worker is terminated, nothing persists, existing data intact, retry works", async ({ page }) => {
  // Deterministic: a Worker wrapper swallows the "import" message while window.__hold is true, so the import can never finish on its own.
  await page.addInitScript(() => {
    const Orig = window.Worker;
    (window as unknown as { __hold: boolean; __terminated: number }).__hold = true;
    (window as unknown as { __terminated: number }).__terminated = 0;
    window.Worker = class extends Orig {
      postMessage(m: unknown, ...rest: unknown[]) { if ((m as { op?: string })?.op === "import" && (window as unknown as { __hold: boolean }).__hold) return; (super.postMessage as (...a: unknown[]) => void)(m, ...rest); }
      terminate() { (window as unknown as { __terminated: number }).__terminated++; super.terminate(); }
    } as typeof Worker;
  });
  await page.goto("/import");
  // 1. an existing dataset (let the first import through)
  await page.evaluate(() => { (window as unknown as { __hold: boolean }).__hold = false; });
  await page.setInputFiles('input[type="file"]', spotifyFile);
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /Imported 60 Spotify records/ })).toBeVisible();
  // 2. a second import that is held, then cancelled
  await page.evaluate(() => { (window as unknown as { __hold: boolean }).__hold = true; });
  const other = { ...spotifyFile, name: "Streaming_History_Audio_2025.json", buffer: Buffer.from(JSON.stringify(spotifyRows.map((r, i) => ({ ...r, ts: new Date(Date.UTC(2025, 0, 1 + i)).toISOString() })))) };
  await page.setInputFiles('input[type="file"]', other);
  await expect(page.getByRole("button", { name: "Cancel" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).first().click();
  await expect(page.locator("p[role=alert]")).toContainText("Import cancelled");
  expect(await page.evaluate(() => (window as unknown as { __terminated: number }).__terminated)).toBe(1);
  await expect(page.getByRole("button", { name: "Cancel" })).toHaveCount(0); // busy state cleared, UI responsive
  await expect(page.getByRole("heading", { name: /detected/ })).toHaveCount(0); // nothing staged
  // 3. nothing persisted: still exactly one dataset with the original 60 records
  const stored = await page.evaluate(async () => {
    const dbs = await indexedDB.databases(); const name = dbs.find((d) => d.name === "rewind")!.name!;
    return await new Promise<number>((res) => { const r = indexedDB.open(name); r.onsuccess = () => { const db = r.result; let n = 0; const tx = db.transaction(db.objectStoreNames, "readonly"); for (const s of db.objectStoreNames) { const c = tx.objectStore(s).count(); c.onsuccess = () => { n += c.result; }; } tx.oncomplete = () => { db.close(); res(n); }; }; });
  });
  expect(stored).toBeGreaterThan(0);
  await expect(page.getByText("Imported datasets").locator("..").getByText(/60 records/)).toBeVisible();
  await expect(page.getByText("Imported datasets").locator("..").getByText(/120 records/)).toHaveCount(0);
  // 4. retry succeeds (new worker, import message delivered)
  await page.evaluate(() => { (window as unknown as { __hold: boolean }).__hold = false; });
  await page.setInputFiles('input[type="file"]', other);
  await expect(page.getByRole("heading", { name: /Spotify detected/ })).toBeVisible();
  await expect(page.getByText("New records").locator("..")).toContainText("60");
});

test("native export layouts: every slide in every ratio keeps its text inside the frame and unoverlapped", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/wrapped/demo?sources=demo:spotify,demo:netflix,demo:strava,demo:github&all=1");
  const total = Number(await page.getByRole("progressbar").first().getAttribute("aria-valuemax"));
  for (let i = 1; i < total; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Export…" }).click();
  const dlg = page.getByRole("dialog", { name: "Export" });
  const problems: string[] = [];
  for (const ratio of ["16:9", "1:1", "4:5", "9:16"]) {
    await dlg.getByLabel("Aspect ratio").selectOption(ratio);
    for (let n = 1; n <= total; n++) {
      await dlg.getByRole("button", { name: "Summary" }).click();
      await dlg.getByRole("checkbox", { name: new RegExp(`^${n}\\.`) }).check();
      if (n !== total) await dlg.getByRole("checkbox", { name: new RegExp(`^${total}\\.`) }).uncheck();
      const bad = await page.locator("[data-export-frame]").evaluate((frame) => {
        const f = frame.getBoundingClientRect(), out: string[] = [];
        const leaves = [...frame.querySelectorAll<HTMLElement>("*")].filter((e) => e.childElementCount === 0 && (e.textContent ?? "").trim() && !e.closest("[aria-hidden='true'], [data-noexport]") && getComputedStyle(e).visibility !== "hidden");
        const rects = leaves.map((e) => ({ t: (e.textContent ?? "").trim().slice(0, 24), r: e.getBoundingClientRect() }));
        for (const { t, r } of rects) if (r.width && (r.left < f.left - 1 || r.right > f.right + 1 || r.top < f.top - 1 || r.bottom > f.bottom + 1)) out.push(`outside: "${t}"`);
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i].r, b = rects[j].r, ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > 2 && oy > Math.min(a.height, b.height) * 0.35) out.push(`overlap: "${rects[i].t}" / "${rects[j].t}"`);
        }
        return out;
      });
      for (const b of bad) problems.push(`${ratio} slide ${n}: ${b}`);
    }
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("help page: features carry honest status, cloud is off, and the report preview contains no record data", async ({ page }) => {
  await importSpotify(page);
  await page.getByRole("button", { name: /Import 60 records/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Imported 60" })).toBeVisible(); // the write is committed before we navigate away
  await page.goto("/help");
  await expect(page.getByRole("heading", { name: "Help & feedback" })).toBeVisible();
  await expect(page.getByText("Accounts, sync and public share links", { exact: false }).first()).toBeVisible();
  const preview = page.getByLabel("Report preview");
  await expect(preview).toContainText("Datasets: spotify ×1 (60 records)");
  await page.getByLabel(/Describe it/).fill("looks off");
  const text = (await preview.textContent()) ?? "";
  expect(text).toContain("looks off");
  expect(text).not.toMatch(/\.json|\.csv|\.zip/i); // no file names
});

test("no page logs console errors or hydration mismatches", async ({ page }) => {
  const errors: string[] = [];
  // Firefox logs a CSP "blocked a JavaScript eval" line for a dependency's try/catch-guarded feature test (`Function("return function*(){}")`); the code has a fallback and nothing breaks. Documented in docs/SECURITY.md.
  const known = /blocked a JavaScript eval/;
  page.on("console", (m) => { if (m.type() === "error" && !known.test(m.text())) errors.push(m.text().slice(0, 120)); });
  page.on("pageerror", (e) => { if (!known.test(String(e))) errors.push(String(e).slice(0, 120)); });
  for (const p of ["/", "/dashboard", "/import", "/studio", "/life", "/compare", "/loreprint", "/identity", "/help", "/settings", "/privacy", "/terms", "/login", "/wrapped/demo"]) {
    await page.goto(p); await page.waitForTimeout(800);
  }
  expect(errors).toEqual([]);
});
