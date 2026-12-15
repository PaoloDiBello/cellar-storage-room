import { expect, test, type Page } from '@playwright/test';

/**
 * These tests open the *published* `index.html` over `file://`, i.e. the exact
 * artefact you get by double-clicking it. Run `npm run build` first.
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

test.describe('built file over file://', () => {
  test('renders the model with no console errors', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    await expect(page.locator('canvas#c')).toBeVisible();
    /* The page carries its own icon, inlined so the single file stays one file. */
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /^data:image\/svg\+xml/);
    await expect(page.locator('#summary')).toContainText('90 cm high');
    await expect(page.locator('#spec')).toContainText('hinged right');
    await expect(page.locator('#verdict')).toHaveAttribute('data-state', 'ok');

    expect(errors).toEqual([]);
  });

  test('switches views by click and keyboard', async ({ page }) => {
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const plan = page.getByRole('button', { name: 'Plan', exact: true });
    await plan.click();
    await expect(plan).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.__cellar?.store.get().ui.view)).toBe('plan');

    await page.keyboard.press('3');
    expect(await page.evaluate(() => window.__cellar?.store.get().ui.view)).toBe('entry');
    await expect(page.getByRole('button', { name: 'Entrance', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('reads dimensions from the URL', async ({ page }) => {
    await page.goto(`${pageUrl}?view=left&w=160&l=340&th=95&td=55`);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const state = await page.evaluate(() => window.__cellar?.store.get());
    expect(state?.ui.view).toBe('left');
    expect(state?.spec.width).toBeCloseTo(1.6, 6);
    expect(state?.spec.length).toBeCloseTo(3.4, 6);
    expect(state?.spec.worktopHeight).toBeCloseTo(0.95, 6);
    expect(state?.spec.worktopDepth).toBeCloseTo(0.55, 6);
  });

  test('opens a named preset, and ignores an unknown one', async ({ page }) => {
    await page.goto(`${pageUrl}?preset=workshop`);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const state = await page.evaluate(() => window.__cellar?.store.get());
    expect(state?.spec.width).toBeCloseTo(1.8, 6);
    expect(state?.spec.length).toBeCloseTo(4.0, 6);
    expect(state?.spec.worktopHeight).toBeCloseTo(0.95, 6);
    await expect(page.locator('#summary')).toContainText('95 cm high');
    await expect(page.locator('#spec')).toContainText('370 cm along the left wall');

    await page.goto(`${pageUrl}?preset=not-a-preset`);
    await page.waitForFunction(() => Boolean(window.__cellar));
    const fallback = await page.evaluate(() => window.__cellar?.store.get());
    expect(fallback?.spec.width).toBeCloseTo(1.5, 6);
  });

  test('reports a narrow walkway as a check to watch', async ({ page }) => {
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    await page.locator('#sW').evaluate((element) => {
      const input = element as HTMLInputElement;
      input.value = '120';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const walkway = page.locator('#checks li[data-id="walkway"]');
    await expect(walkway).toContainText('60 cm');
    await expect(walkway).toHaveAttribute('data-state', 'attention');
    await expect(page.locator('#verdict')).toHaveAttribute('data-state', 'attention');
    await expect(page.locator('#verdict')).toContainText('clear walkway');
  });

  test('remembers a collapsed panel across reloads', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    await page.locator('#panelToggle').click();
    await expect(page.locator('#panel')).toHaveClass(/collapsed/);
    await expect(page.locator('#panelBody')).toBeHidden();

    await page.reload();
    await page.waitForFunction(() => Boolean(window.__cellar));
    await expect(page.locator('#panel')).toHaveClass(/collapsed/);
    await expect(page.locator('#panelToggle')).toHaveAttribute('aria-expanded', 'false');

    await page.locator('#panelToggle').click();
    await expect(page.locator('#panelBody')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('double-clicking the canvas resets the camera', async ({ page }) => {
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const start = await page.evaluate(() => window.__cellar?.camera.position.toArray());
    const canvas = page.locator('#c');
    const box = await canvas.boundingBox();
    if (!box) throw new Error('canvas has no box');

    /* Orbit away, prove the camera moved, then reset with a double-click. */
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 180, box.y + box.height / 2 + 40, {
      steps: 12,
    });
    await page.mouse.up();
    await page.waitForTimeout(300);

    const moved = await page.evaluate(() => window.__cellar?.camera.position.toArray());
    expect(moved?.some((value, index) => Math.abs(value - (start?.[index] ?? 0)) > 0.05)).toBe(
      true,
    );

    await canvas.dblclick();
    await page.waitForFunction(
      (from) => {
        const now = window.__cellar?.camera.position.toArray();
        const origin = from ?? [];
        return (
          now !== undefined &&
          now.every((value, index) => Math.abs(value - (origin[index] ?? 0)) < 0.05)
        );
      },
      start,
      { timeout: 8000 },
    );
  });

  test('fullscreen button is present and never errors', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const full = page.locator('#fullToggle');
    await expect(full).toBeVisible();
    await expect(full).toHaveAttribute('aria-label', 'Enter fullscreen');
    await full.click();
    await page.waitForTimeout(400);
    /* Headless Chrome may refuse fullscreen; either way it must not throw. */
    expect(errors).toEqual([]);
  });

  test('writes per-view screenshots when VISUAL=1', async ({ page }) => {
    test.skip(!process.env.VISUAL, 'set VISUAL=1 to write per-view screenshots');

    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const views = [
      ['1', 'iso'],
      ['2', 'plan'],
      ['3', 'entry'],
      ['4', 'left'],
    ] as const;

    for (const [key, name] of views) {
      await page.keyboard.press(key);
      await page.waitForTimeout(750);
      await page.screenshot({ path: `test-results/visual/${name}.png` });
    }
  });
});

test.describe('build sheet', () => {
  test('opens with B, shows the take-off, closes with Escape', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const sheet = page.locator('#sheetOverlay');
    await expect(sheet).toBeHidden();

    await page.keyboard.press('b');
    await expect(sheet).toBeVisible();
    await expect(page.locator('#sheet h2')).toHaveText('Build sheet');
    await expect(page.locator('.cut-list tbody tr')).toHaveCount(6);
    await expect(page.locator('.cut-list tbody tr').first()).toContainText('3000 × 600 × 38');
    await expect(page.locator('.sheet-checks li')).toHaveCount(5);
    await expect(page.locator('.sheet-figure svg')).toHaveCount(2);
    /* The cut list quotes the boards it nested onto, not a waste percentage. */
    await expect(page.locator('.sheet-total')).toContainText('3 boards');
    await expect(page.locator('.sheet-total')).toContainText('offcut 35%');
    await expect(page.locator('.sheet-total')).toContainText('Longest piece 3000 mm');

    /* Each board is drawn, its pieces are marked to match the cut list, and the
       stock sizes say where they come from rather than appearing from nowhere. */
    await expect(page.locator('.board-figure')).toHaveCount(2);
    await expect(page.locator('.board-figure svg')).toHaveCount(2);
    await expect(page.locator('.board-figure').first()).toContainText('3050 × 620');
    await expect(page.locator('.cut-list .mark').first()).toHaveText('A');
    await expect(page.locator('.sheet-basis')).toContainText('2440 / 3050 × 1220');

    /* The sheet carries a render of the model, not only linework. */
    const shot = page.locator('.sheet-shot img');
    await expect(shot).toHaveCount(1);
    await expect(shot).toHaveAttribute('src', /^data:image\/jpeg/);
    expect(await shot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(200);

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('closes when the backdrop around the sheet is clicked', async ({ page }) => {
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));

    const sheet = page.locator('#sheetOverlay');
    await page.keyboard.press('b');
    await expect(sheet).toBeVisible();

    /* The sheet itself must not dismiss: only the dark surround does. */
    await page.locator('#sheet').click();
    await expect(sheet).toBeVisible();

    await page.locator('#sheetViewport').click({ position: { x: 2, y: 2 } });
    await expect(sheet).toBeHidden();
  });

  test('opens from ?sheet=1 and follows the dimensions', async ({ page }) => {
    await page.goto(`${pageUrl}?w=160&l=340&sheet=1`);
    await page.waitForFunction(() => Boolean(window.__cellar));

    await expect(page.locator('#sheetOverlay')).toBeVisible();
    await expect(page.locator('.sheet-meta')).toContainText('1600 × 3400');
    await expect(page.locator('.cut-list tbody tr')).toHaveCount(6);
    await expect(page.locator('.sheet-shot img')).toHaveCount(1);
    expect((await page.locator('#sheet').boundingBox())?.width ?? 0).toBeGreaterThan(600);
  });

  test('fits A3 at both ends of the spec range', async ({ page }) => {
    /* The smallest and largest rooms the sliders allow. */
    const extremes = ['w=120&l=200&h=190&td=40&th=72', 'w=260&l=500&h=270&td=75&th=105'];

    for (const query of extremes) {
      await page.goto(`${pageUrl}?${query}&sheet=1`);
      await page.waitForFunction(() => Boolean(window.__cellar));
      await expect(page.locator('#sheet h2')).toHaveText('Build sheet');
      await expect(page.locator('.cut-list tbody tr').first()).toBeVisible();

      await page.emulateMedia({ media: 'print' });
      await expect(page.locator('#sheet')).toHaveCSS('transform', 'none');

      /* Clipped content is invisible to a print dialog, so measure the box. */
      const fits = await page.evaluate(() => {
        const sheet = document.querySelector('#sheet');
        if (!sheet) return false;
        return (
          sheet.scrollHeight <= sheet.clientHeight + 1 && sheet.scrollWidth <= sheet.clientWidth + 1
        );
      });
      expect(fits, `sheet overflows at ${query}`).toBe(true);

      await page.emulateMedia({ media: 'screen' });
    }
  });

  test('lays the sheet out on A3 landscape for print', async ({ page }) => {
    await page.goto(`${pageUrl}?sheet=1`);
    await page.waitForFunction(() => Boolean(window.__cellar));
    await page.emulateMedia({ media: 'print' });
    /* Print rules drop the fit-to-screen transform; wait for them to land. */
    await expect(page.locator('#sheet')).toHaveCSS('transform', 'none');

    /* A3 at 96 dpi is 1587 × 1123 px. */
    const box = await page.locator('#sheet').boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(1500);
    expect(box?.width ?? 0).toBeLessThan(1650);
    expect(box?.height ?? 0).toBeGreaterThan(1080);
    expect(box?.height ?? 0).toBeLessThan(1160);
  });
});
