import { defineConfig } from '@playwright/test';

/**
 * The e2e suite opens the *built* `index.html` over `file://` — the exact
 * artefact the user double-clicks. It uses the installed Chrome
 * (`channel: 'chrome'`), so no browser download is required.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  },
});
