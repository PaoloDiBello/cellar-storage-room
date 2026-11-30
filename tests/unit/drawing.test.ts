import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC } from '../../src/config/defaults';
import { derive } from '../../src/model/derive';
import { DRAWING_SCALES, chooseScale, elevationSvg, planSvg } from '../../src/ui/drawing';

describe('chooseScale', () => {
  it('picks the largest standard scale that fits', () => {
    expect(chooseScale(1500, 3300, 140, 162)).toBe(25);
    expect(chooseScale(3300, 2200, 220, 162)).toBe(20);
  });

  it('falls back to the smallest scale for a huge subject', () => {
    expect(chooseScale(50_000, 50_000, 140, 162)).toBe(50);
  });

  it('only ever returns a standard denominator', () => {
    for (const width of [800, 1500, 2600, 5000]) {
      expect(DRAWING_SCALES).toContain(chooseScale(width, 3300, 140, 162));
    }
  });
});

describe('planSvg', () => {
  const d = derive(DEFAULT_SPEC);
  const drawing = planSvg(d);

  it('is sized in millimetres at the stated scale', () => {
    expect(drawing.scale).toBe(25);
    expect(drawing.svg).toContain('width="88mm"');
    expect(drawing.svg).toContain('height="166mm"');
    expect(drawing.svg).toContain('viewBox="0 0 88 166"');
  });

  it('draws the fitted furniture, the door swing and the blank wall', () => {
    expect(drawing.svg).toContain('hatch-plan');
    expect(drawing.svg).toContain('WORKTOP 600 DEEP');
    expect(drawing.svg).toContain('ENTRANCE');
    expect(drawing.svg).toContain('BLANK WALL');
    expect(drawing.svg).toContain('1500');
    expect(drawing.svg).toContain('3300');
    expect(drawing.svg).toContain('780');
  });

  it('produces no placeholder text when a value is missing', () => {
    expect(drawing.svg).not.toContain('undefined');
    expect(drawing.svg).not.toContain('NaN');
  });

  it('is deterministic for the same model', () => {
    expect(planSvg(derive(DEFAULT_SPEC)).svg).toBe(drawing.svg);
  });
});

describe('elevationSvg', () => {
  const d = derive(DEFAULT_SPEC);
  const drawing = elevationSvg(d);

  it('is sized in millimetres at the stated scale', () => {
    expect(drawing.scale).toBe(20);
    expect(drawing.svg).toContain('width="193mm"');
    expect(drawing.svg).toContain('height="138mm"');
  });

  it('labels the worktop, shelves and knee space', () => {
    expect(drawing.svg).toContain('hatch-elevation');
    expect(drawing.svg).toContain('WORKTOP · 900 HIGH · 600 DEEP');
    expect(drawing.svg).toContain('SHELVES · 300 DEEP');
    expect(drawing.svg).toContain('KNEE SPACE 3000');
  });

  it('dimensions the build-up chain from floor to ceiling', () => {
    expect(drawing.svg).toContain('900');
    expect(drawing.svg).toContain('420');
    expect(drawing.svg).toContain('360');
    expect(drawing.svg).toContain('520');
    expect(drawing.svg).not.toContain('NaN');
  });
});
