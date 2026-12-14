import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC } from '../../src/config/defaults';
import { buildShareUrl } from '../../src/core/share';

const SPEC = {
  ...DEFAULT_SPEC,
  width: 1.6,
  length: 3.4,
  height: 2.15,
  worktopHeight: 0.95,
  worktopDepth: 0.55,
};

describe('buildShareUrl', () => {
  it('writes the view and every editable dimension in centimetres', () => {
    const url = new URL(buildShareUrl('file:///C:/cellar/index.html', SPEC, 'plan'));

    expect(url.searchParams.get('view')).toBe('plan');
    expect(url.searchParams.get('w')).toBe('160');
    expect(url.searchParams.get('l')).toBe('340');
    expect(url.searchParams.get('h')).toBe('215');
    expect(url.searchParams.get('th')).toBe('95');
    expect(url.searchParams.get('td')).toBe('55');
  });

  it('overwrites stale dimensions rather than inheriting them', () => {
    const base = 'file:///C:/cellar/index.html?view=left&w=120&l=200&h=190&th=72&td=40';
    const url = new URL(buildShareUrl(base, SPEC, 'entry'));

    expect(url.searchParams.get('view')).toBe('entry');
    expect(url.searchParams.get('w')).toBe('160');
    expect(url.searchParams.get('l')).toBe('340');
    expect(url.searchParams.get('h')).toBe('215');
    expect(url.searchParams.get('th')).toBe('95');
    expect(url.searchParams.get('td')).toBe('55');
  });

  it('keeps unrelated parameters and the fragment', () => {
    const base = 'https://example.test/cellar/?preset=workshop&sheet=1#model';
    const url = new URL(buildShareUrl(base, SPEC, 'iso'));

    expect(url.searchParams.get('preset')).toBe('workshop');
    expect(url.searchParams.get('sheet')).toBe('1');
    expect(url.hash).toBe('#model');
  });

  it('rounds to the nearest whole centimetre', () => {
    const url = new URL(
      buildShareUrl('https://example.test/', { ...SPEC, width: 1.604, worktopDepth: 0.566 }, 'iso'),
    );

    expect(url.searchParams.get('w')).toBe('160');
    expect(url.searchParams.get('td')).toBe('57');
  });
});
