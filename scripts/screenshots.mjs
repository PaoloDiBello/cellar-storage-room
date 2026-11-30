import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

/**
 * Regenerates the README images from the built, self-contained `index.html`.
 * Run `npm run build` first; then `npm run screenshots`.
 */
const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const outDir = path.join(projectRoot, 'docs', 'screenshots');
const pageUrl = pathToFileURL(path.join(projectRoot, 'index.html')).href;
const extension = 'jpg';

const views = ['iso', 'plan', 'entry', 'left'];

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});

for (const view of views) {
  await page.goto(`${pageUrl}?view=${view}`);
  await page.waitForFunction(() => Boolean(globalThis.__cellar));
  /* The hint is a first-run nudge, not part of the picture. */
  await page.addStyleTag({ content: '#hint { display: none !important; }' });
  await page.waitForTimeout(600);
  const file = path.join(outDir, `${view}.${extension}`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 90 });
  console.log(`wrote ${path.relative(projectRoot, file)}`);
}

/* The build sheet is an A3 landscape page, so it gets its own frame. */
await page.setViewportSize({ width: 1600, height: 1130 });
await page.goto(`${pageUrl}?sheet=1`);
await page.waitForFunction(() => Boolean(globalThis.__cellar));
await page.addStyleTag({ content: '#hint { display: none !important; }' });
await page.waitForTimeout(800);
const sheetFile = path.join(outDir, `sheet.${extension}`);
await page.screenshot({ path: sheetFile, type: 'jpeg', quality: 90 });
console.log(`wrote ${path.relative(projectRoot, sheetFile)}`);

await browser.close();
