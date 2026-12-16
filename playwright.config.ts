import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  webServer: { command: "npm run build && npx next start -p 3100", url: "http://localhost:3100", reuseExistingServer: true, timeout: 240_000 },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] }, grepInvert: /@mobile|@visual|@video/ }, { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/, grepInvert: /@visual|@video/ },
    // screenshot regression (Chromium only; baselines are per-OS): npx playwright test --project=visual [--update-snapshots]
    { name: "visual", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: "dark", reducedMotion: "reduce", locale: "en-US", timezoneId: "UTC" }, grep: /@visual/ },
    // cross-engine coverage; run with: npx playwright test --project=firefox --project=webkit
    { name: "firefox", use: { ...devices["Desktop Firefox"] }, grepInvert: /@mobile|@visual|@video/ },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, grepInvert: /@mobile|@visual|@video/ },
    // Video export records in real time and is starved by parallel load (Chromium then silently produces a much shorter file), so these run alone:
    // npm run test:e2e:video  (= --workers=1)
    { name: "video-chromium", use: { ...devices["Desktop Chrome"] }, grep: /@video/ },
    { name: "video-firefox", use: { ...devices["Desktop Firefox"] }, grep: /@video/ },
    { name: "video-webkit", use: { ...devices["Desktop Safari"] }, grep: /@video/ }],
});
