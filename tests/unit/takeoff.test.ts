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
    /* Mitred at the corner, so the return's wall edge is the room width. */
    expect(byId('worktop-return')).toMatchObject({
      length: 1500,
      width: 600,
      thickness: 38,
      qty: 1,
    });
  });

  it('orders a left board at every level and a back board on the top one', () => {
    expect(byId('shelf-left')).toMatchObject({
      length: 2950,
      width: 300,
      thickness: 24,
      qty: 2,
    });
    expect(byId('shelf-back')).toMatchObject({
      length: 1450,
      width: 300,
      thickness: 24,
      qty: 1,
    });
  });

  it('counts the legs and brackets that the model actually draws', () => {
    expect(d.worktop.legs).toHaveLength(5);
    expect(d.shelves.bracketZs).toHaveLength(4);
    expect(d.shelves.bracketXs).toHaveLength(2);
    expect(byId('leg')).toMatchObject({ length: 862, qty: 5, stock: 'steel' });
    expect(byId('bracket')).toMatchObject({ length: 260, qty: 10, stock: 'steel' });
  });

  it('quotes the boards it nested the pieces onto, not a percentage', () => {
    expect(takeoff.areas.worktop).toBeCloseTo(2.7, 6);
    expect(takeoff.areas.shelf).toBeCloseTo(2.205, 6);
    expect(takeoff.longestPiece).toBe(3000);

    /* Two 3.05 m blanks carry the two mitred tops; one sheet carries the shelves. */
    expect(takeoff.boardCount).toBe(3);
    expect(takeoff.boards.map((plan) => plan.nesting.size)).toEqual([
      { length: 3050, width: 620 },
      { length: 3050, width: 1220 },
    ]);
    expect(takeoff.boardArea).toBeCloseTo(1.891 + 1.891 + 3.721, 3);
    expect(takeoff.wasteArea).toBeCloseTo(takeoff.boardArea - 4.905, 3);
    expect(takeoff.wasteFraction).toBeGreaterThan(0);
    expect(takeoff.wasteFraction).toBeLessThan(1);
  });

  it('marks every cut piece and keeps the marks with its boards', () => {
    expect(takeoff.items.map((item) => item.mark)).toEqual([
      'A',
      'B',
      'C',
      'D',
      undefined,
      undefined,
    ]);
    expect(takeoff.boards.map((plan) => plan.marks)).toEqual([
      ['A', 'B'],
      ['C', 'D'],
    ]);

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
    expect(notes).toContain('mitred 45°');
    expect(notes).not.toContain('apron');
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
    expect(run?.length).toBe(1800);
    expect(run?.width).toBe(500);
  });
});
