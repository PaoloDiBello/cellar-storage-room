import { describe, expect, it } from 'vitest';
import { clamp, cm, easeInOutCubic, fitDistance } from '../../src/core/math';

describe('clamp', () => {
  it('bounds both ends', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.5, 0, 1)).toBe(0.5);
  });
});

describe('cm', () => {
  it('rounds metres to whole centimetres', () => {
    expect(cm(0.904)).toBe(90);
    expect(cm(0.906)).toBe(91);
    expect(cm(3)).toBe(300);
  });
});

describe('easeInOutCubic', () => {
  it('is pinned at both ends and symmetric in the middle', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 6);
  });

  it('stays monotonic', () => {
    let previous = -1;
    for (let i = 0; i <= 20; i++) {
      const value = easeInOutCubic(i / 20);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });
});

describe('fitDistance', () => {
  it('grows with the subject', () => {
    const small = fitDistance(1, 1, 40, 1.6);
    const large = fitDistance(4, 4, 40, 1.6);
    expect(large).toBeGreaterThan(small);
  });

  it('grows for a narrower viewport', () => {
    const wide = fitDistance(3, 1, 40, 2.0);
    const narrow = fitDistance(3, 1, 40, 1.0);
    expect(narrow).toBeGreaterThan(wide);
  });

  it('is always positive for sensible input', () => {
    expect(fitDistance(2, 2, 40, 1.6)).toBeGreaterThan(0);
  });
});
