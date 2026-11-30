import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC } from '../../src/config/defaults';
import { derive, sanitizeSpec } from '../../src/model/derive';

describe('derive', () => {
  const d = derive(DEFAULT_SPEC);

  it('keeps the 90 cm walkway from the defaults', () => {
    expect(d.walkway).toBeCloseTo(0.9, 6);
  });

  it('leaves 3.00 m of knee space behind the 0.30 m start', () => {
    expect(d.kneeSpaceLength).toBeCloseTo(3.0, 6);
  });

  it('hinges the door on the blank-wall side and leaves a 66 cm pier', () => {
    expect(d.door.hingeX).toBeCloseTo(0.06, 6);
    expect(d.door.latchX).toBeCloseTo(0.84, 6);
    expect(d.door.pierToWorktop).toBeCloseTo(0.66, 6);
  });

  it('opens the door inward', () => {
    expect(d.door.openingAngle).toBeGreaterThan(0);
    expect(d.door.openingAngle).toBeLessThan(Math.PI);
  });

  it('runs the worktop along the left wall and across the back wall', () => {
    expect(d.worktop.startZ).toBeCloseTo(0.3, 6);
    expect(d.worktop.leftLength).toBeCloseTo(3.0, 6);
    /* The return's wall edge reaches the blank wall; the mitre takes the corner. */
    expect(d.worktop.backLength).toBeCloseTo(1.5, 6);
    expect(d.worktop.height).toBeCloseTo(0.9, 6);
    expect(d.worktop.depth).toBeCloseTo(0.6, 6);
  });

  it('places two shelves above the worktop by default', () => {
    expect(d.shelves.heights).toEqual([1.32, 1.68]);
  });

  it('wraps both shelf runs round the corner onto the back wall', () => {
    expect(d.shelves.length).toBeCloseTo(2.95, 6);
    expect(d.shelves.backStart).toBeCloseTo(0.05, 6);
    expect(d.shelves.backLength).toBeCloseTo(1.45, 6);
    expect(d.shelves.bracketZs).toHaveLength(4);
    expect(d.shelves.bracketXs).toHaveLength(2);
  });

  it('drops shelves that would not fit in a low room', () => {
    const low = derive({ ...DEFAULT_SPEC, height: 1.9 });
    expect(low.shelves.heights).toEqual([1.32]);
  });

  it('leaves 60 cm beside the leaning ladder', () => {
    expect(d.ladderClearance).toBeCloseTo(0.6, 6);
  });

  it('sanitises its input instead of trusting the caller', () => {
    const tiny = derive({ ...DEFAULT_SPEC, width: 0.1 });
    expect(tiny.spec.width).toBe(1.2);
    expect(tiny.walkway).toBeGreaterThanOrEqual(0.45);
  });
});

describe('sanitizeSpec', () => {
  it('clamps every slider to its limits', () => {
    const s = sanitizeSpec({ width: 99, length: -1, height: 0.5 });
    expect(s.width).toBe(2.6);
    expect(s.length).toBe(2.0);
    expect(s.height).toBe(1.9);
  });

  it('never allows a walkway narrower than 45 cm', () => {
    const s = sanitizeSpec({ width: 1.2, worktopDepth: 0.95 });
    expect(s.width - s.worktopDepth).toBeGreaterThanOrEqual(0.45 - 1e-9);
  });

  it('keeps at least 80 cm of worktop run', () => {
    const s = sanitizeSpec({ length: 2.0, worktopStart: 5 });
    expect(s.length - s.worktopStart).toBeGreaterThanOrEqual(0.8 - 1e-9);
  });

  it('falls back to defaults for non-finite values', () => {
    const s = sanitizeSpec({ width: Number.NaN, height: Number.POSITIVE_INFINITY });
    expect(s.width).toBe(DEFAULT_SPEC.width);
    expect(s.height).toBe(DEFAULT_SPEC.height);
  });

  it('is idempotent', () => {
    const once = sanitizeSpec({ width: 1.77, worktopDepth: 0.53, doorWidth: 0.71 });
    expect(sanitizeSpec(once)).toEqual(once);
  });
});
