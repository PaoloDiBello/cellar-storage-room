import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC } from '../../src/config/defaults';
import { derive } from '../../src/model/derive';
import { buildTakeoff } from '../../src/model/takeoff';

describe('buildTakeoff', () => {
  const d = derive(DEFAULT_SPEC);
  const takeoff = buildTakeoff(d);
  const byId = (id: string) => takeoff.items.find((item) => item.id === id);

  it('cuts the long run and the return from the worktop board', () => {
    expect(byId('worktop-run')).toMatchObject({
      length: 3000,
      width: 600,
      thickness: 38,
      qty: 1,
    });
    expect(byId('worktop-return')).toMatchObject({
      length: 900,
      width: 600,
      thickness: 38,
      qty: 1,
    });
  });

  it('orders one shelf per level at the derived length', () => {
    expect(byId('shelf')).toMatchObject({
      length: 2630,
      width: 300,
      thickness: 24,
      qty: 2,
    });
  });

  it('counts the legs and brackets that the model actually draws', () => {
    expect(d.worktop.legs).toHaveLength(6);
    expect(d.shelves.bracketZs).toHaveLength(4);
    expect(byId('leg')).toMatchObject({ length: 862, qty: 6, stock: 'steel' });
    expect(byId('bracket')).toMatchObject({ length: 260, qty: 8, stock: 'steel' });
  });

  it('quotes the boards it nested the pieces onto, not a percentage', () => {
    expect(takeoff.areas.worktop).toBeCloseTo(2.34, 6);
    expect(takeoff.areas.shelf).toBeCloseTo(1.578, 6);
    expect(takeoff.areas.apron).toBeCloseTo(0.315, 6);
    expect(takeoff.longestPiece).toBe(3000);

    /* One 4.1 m blank carries the 3 m run and its 0.9 m return end to end. */
    expect(takeoff.boardCount).toBe(3);
    expect(takeoff.boards.map((plan) => plan.nesting.size)).toEqual([
      { length: 4100, width: 620 },
      { length: 3050, width: 1220 },
      { length: 3050, width: 1220 },
    ]);
    expect(takeoff.boardArea).toBeCloseTo(2.542 + 3.721 + 3.721, 3);
    expect(takeoff.wasteArea).toBeCloseTo(takeoff.boardArea - 4.233, 3);
    expect(takeoff.wasteFraction).toBeGreaterThan(0);
    expect(takeoff.wasteFraction).toBeLessThan(1);
  });

  it('marks every cut piece and keeps the marks with its boards', () => {
    expect(takeoff.items.map((item) => item.mark)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
      'F',
      undefined,
      undefined,
    ]);
    expect(takeoff.boards.map((plan) => plan.marks)).toEqual([['A', 'B'], ['C'], ['D', 'E', 'F']]);

    for (const plan of takeoff.boards) {
      const marked = takeoff.items.filter((item) => item.stock === plan.stock && item.mark);
      for (const board of plan.nesting.boards) {
        for (const piece of board.pieces) {
          const item = marked.find((candidate) => candidate.mark === piece.mark);
          expect(item, `${piece.mark} is on the cut list`).toBeTruthy();
          expect(piece.length).toBe(item?.length);
          expect(piece.width).toBe(item?.width);
        }
      }
    }
  });

  it('quotes the room, walkway and shelf headroom in the notes', () => {
    const notes = takeoff.notes.join(' ');
    expect(notes).toContain('900 mm of walkway');
    expect(notes).toContain('420 mm above the worktop');
    expect(notes).toContain('360 mm between shelves');
    expect(notes).toContain('1500 × 3300 × 2200 mm');
  });

  it('keeps every cut dimension a positive whole millimetre', () => {
    for (const item of takeoff.items) {
      expect(Number.isInteger(item.length)).toBe(true);
      expect(Number.isInteger(item.width)).toBe(true);
      expect(Number.isInteger(item.thickness)).toBe(true);
      expect(item.length).toBeGreaterThan(0);
      expect(item.width).toBeGreaterThan(0);
      expect(item.qty).toBeGreaterThan(0);
    }
  });

  it('follows a changed room rather than repeating the defaults', () => {
    const small = buildTakeoff(derive({ ...DEFAULT_SPEC, width: 1.8, worktopDepth: 0.5 }));
    const run = small.items.find((item) => item.id === 'worktop-return');
    expect(run?.length).toBe(1300);
    expect(run?.width).toBe(500);
  });
});
