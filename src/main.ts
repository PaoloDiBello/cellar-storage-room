import { createApp } from './app';

function fail(message: string): void {
  console.error(message);
  const fallback = document.querySelector<HTMLElement>('#fallback');
  const text = document.querySelector<HTMLElement>('#fallback-text');
  document.querySelector<HTMLElement>('#c')?.setAttribute('hidden', '');
  document.querySelector<HTMLElement>('#labels')?.setAttribute('hidden', '');
  document.querySelector<HTMLElement>('#panel')?.setAttribute('hidden', '');
  if (text) text.textContent = message;
  if (fallback) fallback.hidden = false;
}

/** WebGL2 is the baseline; WebGPU is a roadmap item (see docs/ROADMAP.md). */
function hasWebGL2(): boolean {
  try {
    const probe = document.createElement('canvas');
    const context = probe.getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#c');
const labelsHost = document.querySelector<HTMLElement>('#labels');
const panelRoot = document.querySelector<HTMLElement>('#panel');
const sheetRoot = document.querySelector<HTMLElement>('#sheetOverlay');

if (!canvas || !labelsHost || !panelRoot || !sheetRoot) {
  fail('The page is missing its mount points (canvas, labels, panel or sheet).');
} else if (!hasWebGL2()) {
  fail(
    'This browser does not provide WebGL2, which the 3D view needs. ' +
      'Try a current version of Chrome, Edge, Firefox or Safari, or enable hardware acceleration.',
  );
} else {
  try {
    createApp({ canvas, labelsHost, panelRoot, sheetRoot });
  } catch (error) {
    fail(
      error instanceof Error
        ? `The 3D view could not start: ${error.message}`
        : 'The 3D view could not start.',
    );
  }
}
