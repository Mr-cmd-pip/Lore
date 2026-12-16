import { expect, test } from "@playwright/test";

// Screenshot regression for representative slides. Motion is frozen (`still=1`), so frames are deterministic.
// Baselines live in e2e/visual.spec.ts-snapshots/ (per OS). Regenerate deliberately: npx playwright test --project=visual --update-snapshots
const PLATFORMS = ["spotify", "discord", "github", "chatgpt", "youtube", "netflix", "letterboxd", "strava"];
const SLIDES = { intro: 0, top: 3, details: 4, calendar: 8 };

for (const p of PLATFORMS) {
  for (const [name, i] of Object.entries(SLIDES)) {
    test(`@visual ${p} ${name}`, async ({ page }) => {
      await page.goto(`/wrapped/demo?sources=demo:${p}&still=1&all=1&slide=${i}`);
      await page.getByRole("progressbar").first().waitFor();
      await page.waitForTimeout(300);
      await expect(page).toHaveScreenshot(`${p}-${name}.png`, { maxDiffPixelRatio: 0.015 });
    });
  }
}

test("@visual multi-platform summary fits four sources", async ({ page }) => {
  await page.goto("/wrapped/demo?sources=demo:spotify,demo:netflix,demo:github,demo:chatgpt&still=1&all=1&slide=42");
  await page.getByRole("progressbar").first().waitFor();
  await page.waitForTimeout(300);
  await expect(page).toHaveScreenshot("multi-summary.png", { maxDiffPixelRatio: 0.015 });
});

for (const [name, i] of [["year", 1], ["active", 5], ["identity", 7]] as const) {
  test(`@visual life lore ${name}`, async ({ page }) => {
    await page.goto(`/wrapped/demo?sources=demo:spotify,demo:netflix,demo:github,demo:chatgpt,demo:strava,demo:discord&life=1&still=1&slide=${i}`);
    await page.getByRole("progressbar").first().waitFor();
    await page.waitForTimeout(300);
    await expect(page).toHaveScreenshot(`life-${name}.png`, { maxDiffPixelRatio: 0.015 });
  });
}

test("@visual paper palette summary", async ({ page }) => {
  await page.goto("/wrapped/demo?sources=demo:letterboxd&palette=paper&still=1&all=1&slide=11");
  await page.getByRole("progressbar").first().waitFor();
  await page.waitForTimeout(300);
  await expect(page).toHaveScreenshot("paper-summary.png", { maxDiffPixelRatio: 0.015 });
});
