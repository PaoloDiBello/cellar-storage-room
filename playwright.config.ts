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
  expect: {
    timeout: 5_000,
    /*
     * Baselines are rendered by the CI runner and compared there, so the
     * tolerance only has to absorb driver-level noise on that one machine.
     * Two percent was too generous: repainting the whole worktop changed only
     * 1.25% of pixels and sailed through, so the budget is a tenth of that.
     */
    toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: 'disabled', caret: 'hide' },
  },
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    /* Camera moves become instant cuts, so a capture never catches a tween. */
    reducedMotion: 'reduce',
  },
});
