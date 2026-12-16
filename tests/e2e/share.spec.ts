import { expect, test, type Page } from '@playwright/test';

/**
 * The share button is checked against the *published* `index.html` over
 * `file://`, where the Clipboard API is not guaranteed. The suites stub the two
 * copy paths so success and failure are both deterministic. Run `npm run build`
 * first.
 */
const pageUrl = new URL('../../index.html', import.meta.url).href;

type CopyWindow = Window & {
  __copied?: string;
  __shareFeedback?: { state: string | null; text: string }[];
};

/**
 * Record every state the Share button passes through. The confirmation is
 * transient, and on a software renderer a poll can arrive after the revert
 * even though the label was shown; the observer catches the pair as it lands.
 */
async function watchShareFeedback(page: Page): Promise<void> {
  await page.evaluate(() => {
    const share = document.querySelector<HTMLButtonElement>('#share');
    if (!share) throw new Error('share button is missing');
    const seen: { state: string | null; text: string }[] = [];
    (window as CopyWindow).__shareFeedback = seen;
    const record = (): void => {
      seen.push({
        state: share.dataset.state ?? null,
        text: (share.textContent ?? '').trim(),
      });
    };
    new MutationObserver(record).observe(share, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
    record();
  });
}

function shareFeedback(page: Page): Promise<{ state: string | null; text: string }[]> {
  return page.evaluate(() => (window as CopyWindow).__shareFeedback ?? []);
}

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

function readCopied(page: Page): Promise<string | undefined> {
  return page.evaluate(() => (window as CopyWindow).__copied);
}

/** Make the modern Clipboard API available and record what it was given. */
async function stubClipboard(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText(text: string) {
          (window as CopyWindow).__copied = text;
          return Promise.resolve();
        },
      },
    });
  });
}

/** Hide the Clipboard API and answer `execCommand('copy')` ourselves. */
async function stubLegacyCopy(page: Page, works: boolean): Promise<void> {
  await page.addInitScript((succeeds) => {
    Object.defineProperty(Navigator.prototype, 'clipboard', {
      configurable: true,
      get: () => undefined,
    });
    document.execCommand = (command: string): boolean => {
      if (command !== 'copy') return false;
      if (!succeeds) return false;
      const active = document.activeElement;
      if (active instanceof HTMLTextAreaElement) {
        (window as CopyWindow).__copied = active.value;
      }
      return true;
    };
  }, works);
}

test.describe('share link', () => {
  test('copies the current view and dimensions even before the URL debounce', async ({ page }) => {
    const errors = trackErrors(page);
    await stubClipboard(page);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));
    await watchShareFeedback(page);

    /* Change the width, switch view and click Share in one task: the address
       bar still holds the previous state, so the copy must be built fresh. */
    await page.evaluate(() => {
      const width = document.querySelector<HTMLInputElement>('#sW');
      const plan = document.querySelector<HTMLButtonElement>('button[data-view="plan"]');
      const share = document.querySelector<HTMLButtonElement>('#share');
      if (!width || !plan || !share) throw new Error('share controls are missing');
      width.value = '160';
      width.dispatchEvent(new Event('input', { bubbles: true }));
      plan.click();
      share.click();
    });

    const share = page.locator('#share');
    await expect
      .poll(() => shareFeedback(page))
      .toContainEqual({ state: 'copied', text: 'Link copied' });

    const copied = await readCopied(page);
    expect(copied).toBeTruthy();
    const url = new URL(copied ?? '');
    expect(url.protocol).toBe('file:');
    expect(url.searchParams.get('view')).toBe('plan');
    expect(url.searchParams.get('w')).toBe('160');
    expect(url.searchParams.get('l')).toBe('330');
    expect(url.searchParams.get('h')).toBe('220');
    expect(url.searchParams.get('th')).toBe('90');
    expect(url.searchParams.get('td')).toBe('60');

    /* The confirmation is transient, not a permanent relabel. */
    await expect(share).toHaveText('Share link');
    await expect(share).toHaveAttribute('data-state', 'idle');
    expect(errors).toEqual([]);
  });

  test('falls back to execCommand when the Clipboard API is unavailable', async ({ page }) => {
    const errors = trackErrors(page);
    await stubLegacyCopy(page, true);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));
    await watchShareFeedback(page);

    await page.locator('#share').click();

    await expect
      .poll(() => shareFeedback(page))
      .toContainEqual({ state: 'copied', text: 'Link copied' });
    const copied = await readCopied(page);
    expect(copied).toBeTruthy();
    expect(new URL(copied ?? '').searchParams.get('view')).toBe('iso');
    expect(errors).toEqual([]);
  });

  test('reports a blocked clipboard instead of failing silently', async ({ page }) => {
    const errors = trackErrors(page);
    await stubLegacyCopy(page, false);
    await page.goto(pageUrl);
    await page.waitForFunction(() => Boolean(window.__cellar));
    await watchShareFeedback(page);

    const share = page.locator('#share');
    await share.click();

    await expect
      .poll(() => shareFeedback(page))
      .toContainEqual({ state: 'failed', text: 'Copy failed' });
    await expect(share).toHaveAttribute('title', /address bar/);

    await expect(share).toHaveText('Share link');
    await expect(share).toHaveAttribute('data-state', 'idle');
    expect(errors).toEqual([]);
  });
});
