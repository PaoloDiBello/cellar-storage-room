import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC } from '../../src/config/defaults';
import { derive } from '../../src/model/derive';
import { buildTakeoff, type BoardPlan } from '../../src/model/takeoff';
import {
  KERF,
  nest,
  nestOnCatalogue,
  type BoardSize,
  type PackPiece,
} from '../../src/model/packing';

/**
 * The sheet used to order board area plus a flat 10% allowance. These tests hold
 * the replacement to the two properties a cutting list must have: nothing is
 * longer than the board it is cut from, and the pieces never add up to more
 * board than was bought.
 */

const EPS = 1e-9;
const shelfStock: BoardSize = { length: 3050, width: 610 };

const runAndReturn: PackPiece[] = [
  { id: 'run', mark: 'A', label: 'Worktop — long run', length: 3000, width: 600 },
  { id: 'return', mark: 'B', label: 'Worktop — back return', length: 900, width: 600 },
];

function overlaps(
  a: { x: number; y: number; length: number; width: number },
  b: typeof a,
): boolean {
  const apartAlong = a.x + a.length + KERF <= b.x || b.x + b.length + KERF <= a.x;
  const apartAcross = a.y + a.width + KERF <= b.y || b.y + b.width + KERF <= a.y;
  return !(apartAlong || apartAcross);
}

function expectBoardSound(plan: BoardPlan): void {
  const { nesting } = plan;
  expect(nesting.boards.length).toBe(plan.count);
  expect(nesting.placedArea).toBeLessThanOrEqual(nesting.boardArea + EPS);

  for (const board of nesting.boards) {
    let used = 0;
    for (const piece of board.pieces) {
      /* Every piece carries the cut-list mark it will be built from. */
      expect(piece.mark).toMatch(/^[A-F]$/);
      /* Nothing longer or wider than the board it is cut from. */
      expect(piece.length).toBeLessThanOrEqual(board.length + EPS);
      expect(piece.width).toBeLessThanOrEqual(board.width + EPS);
      expect(piece.x).toBeGreaterThanOrEqual(-EPS);
      expect(piece.y).toBeGreaterThanOrEqual(-EPS);
      expect(piece.x + piece.length).toBeLessThanOrEqual(board.length + EPS);
      expect(piece.y + piece.width).toBeLessThanOrEqual(board.width + EPS);
      used += (piece.length * piece.width) / 1_000_000;
    }
    expect(board.usedArea).toBeCloseTo(used, 9);

    for (const [index, piece] of board.pieces.entries()) {
      for (const other of board.pieces.slice(index + 1)) expect(overlaps(piece, other)).toBe(false);
    }
  }

  const placed = nesting.boards.reduce((sum, board) => sum + board.usedArea, 0);
  expect(nesting.placedArea).toBeCloseTo(placed, 9);
  expect(nesting.boardArea).toBeCloseTo(
    nesting.boards.reduce((sum, board) => sum + (board.length * board.width) / 1_000_000, 0),
    9,
  );
  expect(nesting.wasteArea).toBeCloseTo(nesting.boardArea - nesting.placedArea, 9);
  expect(nesting.wasteFraction).toBeGreaterThanOrEqual(0);
  expect(nesting.wasteFraction).toBeLessThanOrEqual(1);
}

describe('nest', () => {
  it('places every piece inside the board', () => {
    const nesting = nest(runAndReturn, { length: 4100, width: 620 });
    expect(nesting.boards).toHaveLength(1);
    expect(nesting.boards[0]?.pieces).toHaveLength(2);
    for (const piece of nesting.boards[0]?.pieces ?? []) {
      expect(piece.x + piece.length).toBeLessThanOrEqual(4100 + EPS);
      expect(piece.y + piece.width).toBeLessThanOrEqual(620 + EPS);
    }
  });

  it('keeps a kerf between pieces and never overlaps them', () => {
    const nesting = nest(runAndReturn, { length: 4100, width: 620 });
    const [run, back] = nesting.boards[0]?.pieces ?? [];
    expect(run && back).toBeTruthy();
    if (run && back) expect(back.x - (run.x + run.length)).toBeGreaterThanOrEqual(KERF - EPS);
  });

  it('uses a 4.1 m blank rather than two 3 m ones for a 3 m run and its return', () => {
    const nesting = nestOnCatalogue(runAndReturn, [
      { length: 3050, width: 620 },
      { length: 4100, width: 620 },
    ]);
    expect(nesting.boards).toHaveLength(1);
    expect(nesting.size).toEqual({ length: 4100, width: 620 });
    expect(nesting.wasteFraction).toBeLessThan(0.1);
  });

  it('never rotates a piece to make it fit', () => {
    const wide: PackPiece[] = [
      { id: 'wide', mark: 'A', label: 'Too wide', length: 500, width: 700 },
    ];
    const nesting = nestOnCatalogue(wide, [shelfStock]);
    expect(nesting.custom).toBe(true);
    expect(nesting.size.width).toBe(700);
    expect(nesting.boards[0]?.pieces[0]).toMatchObject({ length: 500, width: 700 });
  });

  it('cuts a made-to-length blank when nothing in the catalogue holds the run', () => {
    const long: PackPiece[] = [
      { id: 'long', mark: 'A', label: 'Very long run', length: 4700, width: 600 },
    ];
    const nesting = nestOnCatalogue(long, [
      { length: 3050, width: 620 },
      { length: 4100, width: 620 },
    ]);
    expect(nesting.custom).toBe(true);
    expect(nesting.size.length).toBe(4700);
    expect(nesting.boards).toHaveLength(1);
  });

  it('keeps a stock width when only the length has to be made to order', () => {
    const longShelf: PackPiece[] = [
      { id: 's', mark: 'A', label: 'Shelf', length: 4330, width: 300 },
    ];
    const nesting = nestOnCatalogue(longShelf, [
      { length: 2440, width: 610 },
      { length: 3050, width: 610 },
    ]);
    expect(nesting.custom).toBe(true);
    expect(nesting.size).toEqual({ length: 4330, width: 610 });
    expect(nesting.wasteFraction).toBeGreaterThan(0.4);
  });

  it('is deterministic', () => {
    expect(JSON.stringify(nest(runAndReturn, shelfStock))).toBe(
      JSON.stringify(nest(runAndReturn, shelfStock)),
    );
  });
});

describe('the take-off draws from real boards', () => {
  const specs = [
    DEFAULT_SPEC,
    { ...DEFAULT_SPEC, width: 1.2, length: 2.0, height: 1.9 },
    { ...DEFAULT_SPEC, width: 2.6, length: 5.0, height: 2.7, worktopDepth: 0.75 },
    { ...DEFAULT_SPEC, length: 5.0 },
    {
      ...DEFAULT_SPEC,
      width: 1.8,
      length: 4.0,
      worktopHeight: 0.95,
      worktopDepth: 0.7,
    },
    { ...DEFAULT_SPEC, width: 1.4, length: 3.0, worktopDepth: 0.45 },
    { ...DEFAULT_SPEC, width: 1.2, length: 5.0, worktopDepth: 0.4, worktopStart: 0.6 },
  ];

  it('places every board piece soundly, at every room', () => {
    for (const spec of specs) {
      const takeoff = buildTakeoff(derive(spec));
      expect(takeoff.boards).toHaveLength(2);
      for (const plan of takeoff.boards) expectBoardSound(plan);
      expect(takeoff.boardCount).toBe(plan_count(takeoff.boards));
    }
  });

  it('accounts for every cut piece, once', () => {
    for (const spec of specs) {
      const takeoff = buildTakeoff(derive(spec));
      for (const plan of takeoff.boards) {
        const placed = plan.nesting.boards.reduce((sum, board) => sum + board.pieces.length, 0);
        const expected = takeoff.items
          .filter((item) => item.stock === plan.stock)
          .reduce((sum, item) => sum + item.qty, 0);
        expect(placed).toBe(expected);
      }
    }
  });

  it('keeps the bought area at or above the nested area and reports the difference', () => {
    for (const spec of specs) {
      const takeoff = buildTakeoff(derive(spec));
      const placed = takeoff.boards.reduce((sum, plan) => sum + plan.nesting.placedArea, 0);
      expect(placed).toBeLessThanOrEqual(takeoff.boardArea + EPS);
      expect(takeoff.wasteArea).toBeCloseTo(takeoff.boardArea - placed, 9);
      expect(takeoff.wasteFraction).toBeCloseTo(takeoff.wasteArea / takeoff.boardArea, 9);
      expect(takeoff.wasteFraction).toBeLessThan(1);
    }
  });

  it('beats the old 10% guess on a default room, and says so with a board count', () => {
    const takeoff = buildTakeoff(derive(DEFAULT_SPEC));
    expect(takeoff.boardCount).toBe(3);
    expect(takeoff.notes.join(' ')).toContain('Boards to buy');
    expect(takeoff.notes.join(' ')).not.toContain('10%');
    expect(takeoff.boardArea).toBeLessThan(10.1);

    /* Waste is reported per board, the way the question was asked. */
    const note = takeoff.notes.find((entry) => entry.startsWith('Boards to buy')) ?? '';
    expect(note).toContain('2 × 3050 × 620 × 38 mm worktop (29% offcut)');
    expect(note).toContain('1 × 3050 × 1220 × 24 mm shelf (41% offcut)');
  });
});

function plan_count(plans: BoardPlan[]): number {
  return plans.reduce((sum, plan) => sum + plan.count, 0);
}
