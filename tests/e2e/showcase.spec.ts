import { expect, test, type Page } from '@playwright/test';

/**
 * The showcase layer: command palette, presets and the guided tour, all
 * exercised on the published single-file build over `file://`. Run
 * `npm run build` first.
 */
const pageUrl = new URL('../../index.html', import.meta.url).href;

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

test.describe('command palette', () => {
  test('opens with Ctrl+K, filters, and runs a command with Enter', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const palette = page.locator('#palette');
    await expect(palette).toBeHidden();

    await page.keyboard.press('Control+k');
    await expect(palette).toBeVisible();
    await expect(page.locator('#paletteInput')).toBeFocused();
    /* The list is grouped, so the first option is the current view. */
    await expect(page.locator('.pal-item[aria-selected="true"]')).toHaveText(/3D view/);
    await expect(page.locator('.pal-group').first()).toHaveText('Views');

    await page.locator('#paletteInput').fill('sheet');
    await expect(page.locator('.pal-item')).toHaveCount(1);
    await expect(page.locator('.pal-item')).toContainText('Open the build sheet');

    await page.keyboard.press('Enter');
    await expect(palette).toBeHidden();
    await expect(page.locator('#sheetOverlay')).toBeVisible();
    await expect(page.locator('#sheet h2')).toHaveText('Build sheet');

    await page.keyboard.press('Escape');
    await expect(page.locator('#sheetOverlay')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('opens from the Commands button, navigates with arrows and closes on Escape', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const trigger = page.locator('#openPalette');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await trigger.click();

    const palette = page.locator('#palette');
    await expect(palette).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    /* Move down two rows: the second and third views. */
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.pal-item[aria-selected="true"]')).toHaveText(/Entrance view/);
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.__cellar?.store.get().ui.view)).toBe('entry');

    /* The same shortcut opens it from a clean page, and Escape backs out. */
    await page.keyboard.press('/');
    await expect(palette).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(errors).toEqual([]);
  });

  test('closes when the backdrop is clicked, and says so when nothing matches', async ({
    page,
  }) => {
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    await page.locator('#openPalette').click();
    const palette = page.locator('#palette');
    await expect(palette).toBeVisible();
    await page.locator('#paletteInput').fill('zzzz');
    await expect(page.locator('#paletteEmpty')).toBeVisible();
    await expect(page.locator('.pal-item')).toHaveCount(0);

    await palette.click({ position: { x: 6, y: 6 } });
    await expect(palette).toBeHidden();
  });
});

test.describe('presets', () => {
  test('applies a named layout, confirms it, and returns to Standard', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const preset = page.locator('#preset');
    await expect(preset).toHaveValue('standard');

    await preset.selectOption('workshop');
    const state = await page.evaluate(() => window.__cellar?.store.get().spec);
    expect(state?.width).toBeCloseTo(1.8, 6);
    expect(state?.length).toBeCloseTo(4.0, 6);
    await expect(page.locator('#summary')).toContainText('180 × 400 × 220');
    await expect(page.locator('#toast')).toHaveClass(/on/);
    await expect(page.locator('#toast')).toHaveText('Workshop preset applied');

    /* A hand edit is no longer a preset, and the footer offers a reset. */
    await page.locator('#sW').evaluate((element) => {
      const input = element as HTMLInputElement;
      input.value = '190';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(preset).toHaveValue('custom');
    await expect(page.locator('#resetAll')).toBeVisible();

    await preset.selectOption('standard');
    await expect(preset).toHaveValue('standard');
    await expect(page.locator('#resetAll')).toBeHidden();
    expect(errors).toEqual([]);
  });
});

test.describe('guided tour', () => {
  test('starts with T, hides the chrome, and stops with Escape', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const tour = page.locator('#tour');
    await expect(tour).toBeHidden();

    await page.keyboard.press('t');
    await expect(tour).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/touring/);
    await expect(page.locator('#tourCaption')).toContainText('The room as built');
    await expect(page.locator('#tourDots .tour-dot')).toHaveCount(4);
    await expect(page.locator('#tourDots .tour-dot').first()).toHaveAttribute('data-on', 'true');
    await expect(page.locator('#tourToggle')).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Escape');
    await expect(tour).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/touring/);
    await expect(page.locator('#tourToggle')).toHaveAttribute('aria-pressed', 'false');
    expect(errors).toEqual([]);
  });

  test('advances through the framed views and can be stopped by hand', async ({ page }) => {
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    await page.locator('#tourToggle').click();
    await expect(page.locator('#tour')).toBeVisible();
    expect(await page.evaluate(() => window.__cellar?.store.get().ui.view)).toBe('iso');

    /* The first hold is 5.4 s; the test budget is generous, the assertion is not. */
    await page.waitForFunction(() => window.__cellar?.store.get().ui.view === 'plan', undefined, {
      timeout: 9000,
    });
    await expect(page.locator('#tourDots .tour-dot').nth(1)).toHaveAttribute('data-on', 'true');

    /* A click on the model hands control back to the camera. */
    await page.locator('#c').click({ position: { x: 40, y: 40 } });
    await expect(page.locator('#tour')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/touring/);
  });
});
