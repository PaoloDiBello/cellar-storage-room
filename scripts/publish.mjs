import { copyFile, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const to = fileURLToPath(new URL('../index.html', import.meta.url));

await copyFile(from, to);

const html = await readFile(to, 'utf8');
if (!html.includes('<!doctype html')) {
  throw new Error('published file does not look like HTML');
}
if (/<script[^>]+src=/.test(html) || /<link[^>]+rel="stylesheet"[^>]+href="\.\//.test(html)) {
  throw new Error('published file still references external assets; single-file build failed');
}

const { size } = await stat(to);
console.log(`published index.html (${(size / 1024).toFixed(0)} kB)`);
