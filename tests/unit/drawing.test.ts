import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC } from '../../src/config/defaults';
import { derive } from '../../src/model/derive';
import { buildTakeoff } from '../../src/model/takeoff';
import {
  BOARD_BOX,
  DRAWING_SCALES,
  boardSvg,
  chooseScale,
  elevationSvg,
  planSvg,
} from '../../src/ui/drawing';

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
    expect(drawing.scale).toBe(30);
    expect(drawing.svg).toContain('width="78mm"');
    expect(drawing.svg).toContain('height="144mm"');
    expect(drawing.svg).toContain('viewBox="0 0 78 144"');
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

describe('boardSvg', () => {
  const takeoff = buildTakeoff(derive(DEFAULT_SPEC));

  it('draws one board per blank and every piece on it', () => {
    for (const plan of takeoff.boards) {
      const drawing = boardSvg(plan);
      expect(drawing.svg).toMatch(/^<svg /);
      expect(drawing.svg).toContain('viewBox="0 0 ');
      expect(drawing.svg).not.toContain('NaN');
      expect(drawing.svg).not.toContain('undefined');

      const boards = (drawing.svg.match(/class="board-paper"/g) ?? []).length;
      expect(boards).toBe(plan.count);
      for (const board of plan.nesting.boards) {
        for (const piece of board.pieces) {
          expect(drawing.svg, `${plan.stock} ${piece.mark} placed`).toContain(`>${piece.mark}<`);
        }
      }
    }
  });

  it('fits its box and states the scale it was drawn at', () => {
    for (const plan of takeoff.boards) {
      const drawing = boardSvg(plan);
      const width = Number(/width="([\d.]+)mm"/.exec(drawing.svg)?.[1]);
      const height = Number(/height="([\d.]+)mm"/.exec(drawing.svg)?.[1]);
      expect(width).toBeGreaterThan(0);
      expect(width).toBeLessThanOrEqual(BOARD_BOX.width + 0.1);
      expect(height).toBeLessThanOrEqual(BOARD_BOX.height + 0.1);
      expect(drawing.scale).toBeGreaterThan(0);
    }
  });

  it('is deterministic and hatches the offcut, not the pieces', () => {
    const plan = takeoff.boards[0];
    expect(plan).toBeTruthy();
    if (!plan) return;
    expect(boardSvg(plan).svg).toBe(boardSvg(plan).svg);
    expect(boardSvg(plan).svg).toContain('offcut-board');
  });
});
