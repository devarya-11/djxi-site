import { defineConfig, devices } from '@playwright/test';

const port = 4321;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: process.env.CI ? 2 : '50%',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    // Every test starts as a visitor who has already seen the tunnel
    // walk-out today; tests/walkout.spec.ts clears this to test it.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: `http://localhost:${port}`,
          localStorage: [{ name: 'djxi_intro', value: String(Date.now() + 30 * 864e5) }],
        },
      ],
    },
  },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  // Baselines are per platform: macOS and Linux render text differently.
  snapshotPathTemplate: '{testDir}/__snapshots__/{testFilePath}/{arg}-{projectName}-{platform}{ext}',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Tests run against the production build. DJXI_FIXTURES adds a test-only
    // published post; the real build never contains it.
    // --ignore-lock keeps astro preview in the foreground; Astro 7 otherwise
    // backgrounds it when it detects an agent or CI shell.
    command: `DJXI_FIXTURES=1 pnpm build && pnpm exec astro preview --ignore-lock --port ${port}`,
    port,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
