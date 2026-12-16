import { expect, test, type Page } from "@playwright/test";

// Screenshot regression for representative slides. Motion is frozen (`still=1`), so frames are deterministic.
// Baselines live in e2e/visual.spec.ts-snapshots/ with a per-OS suffix (-darwin / -linux): text anti-aliasing differs by OS, so they are never shared.
// Linux baselines are generated in the pinned Playwright container by the "visual" CI job (manual run with update_baselines). Regenerate deliberately: npx playwright test --project=visual --update-snapshots
// Deterministic settle: wait for webfonts (not a fixed sleep) and two painted frames.
const settle = async (page: Page) => {
  await page.getByRole("progressbar").first().waitFor();
  await page.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
};
const PLATFORMS = ["spotify", "discord", "github", "chatgpt", "youtube", "netflix", "letterboxd", "strava"];
const SLIDES = { intro: 0, top: 3, details: 4, calendar: 8 };

for (const p of PLATFORMS) {
  for (const [name, i] of Object.entries(SLIDES)) {
    test(`@visual ${p} ${name}`, async ({ page }) => {
      await page.goto(`/wrapped/demo?sources=demo:${p}&still=1&all=1&slide=${i}`);
      await settle(page);
      await expect(page).toHaveScreenshot(`${p}-${name}.png`, { maxDiffPixelRatio: 0.015 });
    });
  }
}

test("@visual multi-platform summary fits four sources", async ({ page }) => {
  await page.goto("/wrapped/demo?sources=demo:spotify,demo:netflix,demo:github,demo:chatgpt&still=1&all=1&slide=42");
  await settle(page);
  await expect(page).toHaveScreenshot("multi-summary.png", { maxDiffPixelRatio: 0.015 });
});

for (const [name, i] of [["year", 1], ["active", 5], ["identity", 7]] as const) {
  test(`@visual life lore ${name}`, async ({ page }) => {
    await page.goto(`/wrapped/demo?sources=demo:spotify,demo:netflix,demo:github,demo:chatgpt,demo:strava,demo:discord&life=1&still=1&slide=${i}`);
    await settle(page);
    await expect(page).toHaveScreenshot(`life-${name}.png`, { maxDiffPixelRatio: 0.015 });
  });
}

test("@visual paper palette summary", async ({ page }) => {
  await page.goto("/wrapped/demo?sources=demo:letterboxd&palette=paper&still=1&all=1&slide=11");
  await settle(page);
  await expect(page).toHaveScreenshot("paper-summary.png", { maxDiffPixelRatio: 0.015 });
});
