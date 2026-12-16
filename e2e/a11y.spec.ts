import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/dashboard", "/import", "/studio", "/settings", "/life", "/compare", "/loreprint", "/identity", "/help", "/privacy", "/terms", "/login", "/r/aaaaaaaaaaaaaaaaaaaaaaaa"];

for (const theme of ["light", "dark"] as const) {
  for (const path of PAGES) {
    test(`a11y ${theme} ${path}`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("rw-theme", t), theme);
      // Entrance animations (landing buttons fade in at 1.1 s) made axe sample mid-fade colours on slow CI runners; settled colours are what users read.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await page.waitForTimeout(600);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    });
  }
}

test("reduced motion: the demo recap does not autoplay and still navigates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/wrapped/demo");
  const bar = page.getByRole("progressbar").first();
  await expect(bar).toHaveAttribute("aria-valuenow", "1");
  await page.waitForTimeout(8000);
  await expect(bar).toHaveAttribute("aria-valuenow", "1"); // no auto-advance
  await page.keyboard.press("ArrowRight");
  await expect(bar).toHaveAttribute("aria-valuenow", "2");
});
