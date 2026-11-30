import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/**
 * Visual regression against baselines rendered by the CI runner.
 *
 * WebGL output depends on the GPU and driver, so a baseline captured on a
 * developer machine would never match the runner and the gate would be red for
 * reasons that have nothing to do with the code. Baselines are therefore
 * generated on `ubuntu-latest` (see `.github/workflows/visual.yml`) and
 * committed with their platform suffix, which is what Playwright already uses
 * to keep snapshots per platform. Anywhere the baseline for the current
 * platform is missing — a laptop, or a runner before the first refresh — the
 * test skips instead of failing.
 */
const pageUrl = new URL('../../index.html', import.meta.url).href;
const updating = process.env.UPDATE_SNAPSHOTS === '1';

const views = [
  ['1', 'iso'],
  ['2', 'plan'],
  ['3', 'entry'],
  ['4', 'left'],
] as const;

for (const [key, name] of views) {
  test(`matches the committed baseline: ${name}`, async ({ page }) => {
    const baseline = test.info().snapshotPath(`${name}.png`);
    test.skip(
      !updating && !existsSync(baseline),
      `no ${process.platform} baseline for ${name}; run the Visual baselines workflow`,
    );

    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));
    /* The first render lands asynchronously; the labels need a frame too. */
    await page.waitForTimeout(600);

    await page.keyboard.press(key);
    await page.waitForTimeout(800);

    /*
     * Playwright waits for two identical frames before capturing; a live render
     * loop with damping never obliges, which times out on a software renderer.
     * Stop the loop so the last frame is the only frame.
     */
    await page.evaluate(() => window.__cellar?.renderer.setAnimationLoop(null));
    await page.waitForTimeout(150);

    await expect(page).toHaveScreenshot(`${name}.png`, { timeout: 15_000 });
  });
}
