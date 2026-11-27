import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC, DEFAULT_VIEW, sanitizeUi } from '../../src/config/defaults';
import { derive } from '../../src/model/derive';
import { cameraFor } from '../../src/config/views';

describe('sanitizeUi', () => {
  it('returns the defaults for empty input', () => {
    expect(sanitizeUi()).toEqual(DEFAULT_VIEW);
  });

  it('rejects unknown views', () => {
    const ui = sanitizeUi({ view: 'nope' as never });
    expect(ui.view).toBe(DEFAULT_VIEW.view);
  });

  it('keeps valid toggles', () => {
    const ui = sanitizeUi({ dims: false, contents: false, ceiling: true });
    expect(ui.dims).toBe(false);
    expect(ui.contents).toBe(false);
    expect(ui.ceiling).toBe(true);
  });
});

describe('cameraFor', () => {
  const d = derive(DEFAULT_SPEC);

  it('frames the plan from straight above', () => {
    const pose = cameraFor('plan', d, 1.6);
    expect(pose.up).toEqual([0, 0, 1]);
    expect(pose.position[1]).toBeGreaterThan(pose.target[1]);
    expect(pose.target[0]).toBeCloseTo(DEFAULT_SPEC.width / 2, 6);
  });

  it('frames the isometric view at the documented distance', () => {
    const pose = cameraFor('iso', d, 1.6);
    const distance = Math.hypot(
      pose.position[0] - pose.target[0],
      pose.position[1] - pose.target[1],
      pose.position[2] - pose.target[2],
    );
    expect(distance).toBeCloseTo(5.6, 6);
  });

  it('puts the left-wall camera outside the blank wall', () => {
    const pose = cameraFor('left', d, 1.6);
    expect(pose.position[0]).toBeLessThan(0);
    expect(pose.position[1]).toBeCloseTo(DEFAULT_SPEC.height / 2, 6);
  });

  it('always returns finite coordinates', () => {
    for (const view of ['iso', 'plan', 'entry', 'left'] as const) {
      const pose = cameraFor(view, d, 1.6);
      expect(pose.position.every(Number.isFinite)).toBe(true);
      expect(pose.target.every(Number.isFinite)).toBe(true);
      expect(pose.fov).toBeGreaterThan(0);
    }
  });
});
