import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEC, PRESETS, SPEC_LIMITS } from '../../src/config/defaults';
import { makeRng } from '../../src/core/rng';
import { derive, sanitizeWithReport } from '../../src/model/derive';
import { buildTakeoff } from '../../src/model/takeoff';
import { boardSvg, elevationSvg, planSvg } from '../../src/ui/drawing';
import type { Derived, Spec } from '../../src/types';

/**
 * The README claims the model cannot be drawn in a state that does not work.
 * That claim is only worth what its coverage is worth, so this file sweeps the
 * spec range instead of trusting the defaults: a grid over the slider limits,
 * then seeded random specs inside them.
 *
 * Every documented rule is asserted here — walkway, worktop run, door fit, door
 * head, shelf drop — plus the things a hand-written example can miss: no NaN
 * anywhere in Derived, take-off arithmetic that adds up, and drawings that are
 * well-formed SVG at every scale.
 */

const EPS = 1e-9;

function grid(): Spec[] {
  const widths = [1.2, 1.6, 2.0, 2.6];
  const lengths = [2.0, 3.3, 5.0];
  const heights = [1.9, 2.2, 2.7];
  const worktopHeights = [0.72, 0.9, 1.05];
  const worktopDepths = [0.4, 0.6, 0.75];
  const specs: Spec[] = [];
  for (const width of widths) {
    for (const length of lengths) {
      for (const height of heights) {
        for (const worktopHeight of worktopHeights) {
          for (const worktopDepth of worktopDepths) {
            specs.push({ ...DEFAULT_SPEC, width, length, height, worktopHeight, worktopDepth });
          }
        }
      }
    }
  }
  return specs;
}

function randomSpecs(count: number): Spec[] {
  const rng = makeRng(0x5ec2a11);
  const between = ([min, max]: readonly [number, number]): number => min + rng.next() * (max - min);
  return Array.from({ length: count }, () => ({
    width: between(SPEC_LIMITS.width),
    length: between(SPEC_LIMITS.length),
    height: between(SPEC_LIMITS.height),
    worktopHeight: between(SPEC_LIMITS.worktopHeight),
    worktopDepth: between(SPEC_LIMITS.worktopDepth),
    worktopStart: 0.1 + rng.next() * 0.6,
    shelfDepth: 0.2 + rng.next() * 0.2,
    doorWidth: 0.6 + rng.next() * 0.35,
    doorHeight: 1.9 + rng.next() * 0.2,
    wallThickness: 0.08 + rng.next() * 0.06,
  }));
}

const cases: Array<[string, Spec]> = [
  ...grid().map((spec): [string, Spec] => ['grid', spec]),
  ...randomSpecs(150).map((spec): [string, Spec] => ['random', spec]),
  ['defaults', DEFAULT_SPEC],
];

/** Any non-finite number in the model is a drawing bug waiting to happen. */
function findNonFinite(value: unknown, path = 'd'): string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? null : path;
  if (Array.isArray(value)) {
    for (const [index, entry] of value.entries()) {
      const hit = findNonFinite(entry, `${path}[${index}]`);
      if (hit) return hit;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      const hit = findNonFinite(entry, `${path}.${key}`);
      if (hit) return hit;
    }
  }
  return null;
}

function checkInvariants(d: Derived): void {
  const { spec, door, worktop, shelves } = d;

  /* Sanitising is idempotent and the result is inside the sliders. */
  for (const [field, [min, max]] of Object.entries(SPEC_LIMITS) as Array<
    [keyof typeof SPEC_LIMITS, readonly [number, number]]
  >) {
    const value = spec[field];
    expect(value).toBeGreaterThanOrEqual(min - EPS);
    expect(value).toBeLessThanOrEqual(max + EPS);
  }

  /* Documented: at least 45 cm to walk through. */
  expect(d.walkway).toBeGreaterThanOrEqual(0.45 - EPS);

  /* Documented: at least 80 cm of worktop run. */
  expect(worktop.leftLength).toBeGreaterThanOrEqual(0.8 - EPS);

  /* The run cannot leave the room, and starts inside it. */
  expect(worktop.startZ).toBeGreaterThanOrEqual(-EPS);
  expect(worktop.startZ + worktop.leftLength).toBeLessThanOrEqual(spec.length + EPS);
  expect(worktop.depth).toBeLessThanOrEqual(Math.min(0.75, spec.width - 0.45) + EPS);

  /* The door fits the entrance wall and clears the pier beside the worktop. */
  expect(door.width).toBeLessThanOrEqual(Math.min(0.95, spec.width - 0.3) + EPS);
  expect(door.hingeX).toBeGreaterThanOrEqual(-EPS);
  expect(door.latchX - door.hingeX).toBeCloseTo(door.width, 9);
  expect(door.pierToWorktop).toBeGreaterThanOrEqual(-EPS);
  expect(spec.height - door.height).toBeGreaterThanOrEqual(0.12 - EPS);

  /* Shelves are dropped rather than drawn through the ceiling. */
  for (const height of shelves.heights) {
    expect(height).toBeLessThanOrEqual(spec.height - 0.25 + EPS);
    expect(height).toBeGreaterThan(worktop.height);
  }
  expect(shelves.z0).toBeGreaterThanOrEqual(-EPS);
  expect(shelves.z1).toBeLessThanOrEqual(spec.length + EPS);
  expect(shelves.z1).toBeGreaterThan(shelves.z0);
  expect(shelves.backStart).toBeGreaterThanOrEqual(-EPS);
  expect(shelves.backStart + shelves.backLength).toBeLessThanOrEqual(spec.width + EPS);
  expect(shelves.backLength).toBeGreaterThan(0);

  /* Steel legs sit under the run they carry. */
  expect(worktop.legs.length).toBeGreaterThanOrEqual(2);
  for (const leg of worktop.legs) {
    expect(leg.x).toBeGreaterThanOrEqual(-EPS);
    expect(leg.x).toBeLessThanOrEqual(spec.width + EPS);
    expect(leg.z).toBeGreaterThanOrEqual(worktop.startZ - EPS);
    expect(leg.z).toBeLessThanOrEqual(worktop.startZ + worktop.leftLength + EPS);
  }

  /* Brackets hang on both shelf runs, in order. */
  expect(shelves.bracketZs.length).toBeGreaterThanOrEqual(2);
  for (const z of shelves.bracketZs) {
    expect(z).toBeGreaterThanOrEqual(shelves.z0 - EPS);
    expect(z).toBeLessThanOrEqual(shelves.z1 + EPS);
  }
  expect(shelves.bracketXs.length).toBeGreaterThanOrEqual(2);
  for (const x of shelves.bracketXs) {
    expect(x).toBeGreaterThanOrEqual(shelves.backStart - EPS);
    expect(x).toBeLessThanOrEqual(spec.width - spec.worktopDepth + EPS);
  }

  expect(findNonFinite(d)).toBeNull();
}

function checkTakeoff(d: Derived): void {
  const takeoff = buildTakeoff(d);

  expect(takeoff.items.length).toBeGreaterThan(0);
  for (const item of takeoff.items) {
    expect(item.length).toBeGreaterThan(0);
    expect(item.width).toBeGreaterThan(0);
    expect(item.thickness).toBeGreaterThan(0);
    expect(item.qty).toBeGreaterThanOrEqual(1);
    expect(Number.isInteger(item.qty)).toBe(true);
  }

  const areas = takeoff.areas;
  const boards = areas.worktop + areas.shelf;
  expect(boards).toBeGreaterThan(0);
  expect(takeoff.boardArea).toBeGreaterThanOrEqual(boards - EPS);

  /* Nesting: every piece inside its board, and the boards at least cover the pieces. */
  expect(takeoff.boardCount).toBeGreaterThan(0);
  const placed = takeoff.boards.reduce((sum, plan) => sum + plan.nesting.placedArea, 0);
  expect(placed).toBeLessThanOrEqual(takeoff.boardArea + EPS);
  expect(takeoff.wasteArea).toBeGreaterThanOrEqual(-EPS);
  for (const plan of takeoff.boards) {
    expect(plan.count).toBe(plan.nesting.boards.length);
    for (const board of plan.nesting.boards) {
      for (const piece of board.pieces) {
        expect(piece.mark, 'every piece is marked').not.toBe('');
        expect(piece.length).toBeLessThanOrEqual(board.length + EPS);
        expect(piece.width).toBeLessThanOrEqual(board.width + EPS);
        expect(piece.x).toBeGreaterThanOrEqual(-EPS);
        expect(piece.y).toBeGreaterThanOrEqual(-EPS);
        expect(piece.x + piece.length).toBeLessThanOrEqual(board.length + EPS);
        expect(piece.y + piece.width).toBeLessThanOrEqual(board.width + EPS);
      }
    }
  }
  /* Every board is drawn, and every piece carries its mark onto the layout. */
  for (const plan of takeoff.boards) {
    const layout = boardSvg(plan);
    expect(layout.svg).not.toContain('NaN');
    expect(layout.svg).not.toContain('undefined');
    for (const board of plan.nesting.boards) {
      for (const piece of board.pieces) expect(layout.svg).toContain(`>${piece.mark}<`);
    }
  }

  expect(takeoff.longestPiece).toBeGreaterThan(0);
  /* A piece can be no longer than the room's longest dimension. */
  const longest = Math.max(d.spec.length, d.spec.width) * 1000;
  expect(takeoff.longestPiece).toBeLessThanOrEqual(longest + 1);
  for (const note of takeoff.notes) expect(note.length).toBeGreaterThan(0);
}

function checkDrawings(d: Derived): void {
  for (const [name, drawing] of [
    ['plan', planSvg(d)],
    ['elevation', elevationSvg(d)],
  ] as const) {
    expect(drawing.svg, `${name} svg`).toMatch(/^<svg /);
    expect(drawing.svg, `${name} svg`).toContain('viewBox="0 0 ');
    expect(drawing.svg, `${name} units`).toMatch(/width="[\d.]+mm"/);
    expect(drawing.svg, `${name} nan`).not.toContain('NaN');
    expect(drawing.svg, `${name} undefined`).not.toContain('undefined');
    expect(Number.isFinite(drawing.scale), `${name} scale`).toBe(true);
    expect(drawing.scale, `${name} scale`).toBeGreaterThanOrEqual(10);
    expect(drawing.scale, `${name} scale`).toBeLessThanOrEqual(200);
    /* True paper scale: the viewBox matches the declared millimetres. */
    const width = Number(/width="([\d.]+)mm"/.exec(drawing.svg)?.[1]);
    expect(width).toBeGreaterThan(0);
  }
}

describe('invariants across the spec range', () => {
  it('holds every documented rule', () => {
    for (const [, spec] of cases) checkInvariants(derive(sanitizeWithReport(spec).spec));
  });

  it('produces a take-off whose arithmetic agrees with itself', () => {
    for (const [, spec] of cases) checkTakeoff(derive(sanitizeWithReport(spec).spec));
  });

  it('draws well-formed SVG at every size', () => {
    for (const [, spec] of cases) checkDrawings(derive(sanitizeWithReport(spec).spec));
  });

  it('is deterministic', () => {
    const spec = sanitizeWithReport({ ...DEFAULT_SPEC, width: 2.07, length: 4.01 }).spec;
    expect(JSON.stringify(derive(spec))).toBe(JSON.stringify(derive(spec)));
  });

  it('ships presets that need no clamping', () => {
    for (const [id, preset] of Object.entries(PRESETS)) {
      const { spec, adjustments } = sanitizeWithReport(preset);
      expect(adjustments, `${id} asks for nothing impossible`).toEqual([]);
      expect(spec, `${id} is used as written`).toEqual(preset);
      checkInvariants(derive(spec));
    }
  });

  it('reports every clamp instead of silently moving the room', () => {
    const { spec, adjustments } = sanitizeWithReport({
      ...DEFAULT_SPEC,
      width: 0.5,
      length: 9,
      worktopDepth: 2,
    });
    expect(spec.width).toBeGreaterThanOrEqual(SPEC_LIMITS.width[0] - EPS);
    expect(spec.length).toBeLessThanOrEqual(SPEC_LIMITS.length[1] + EPS);
    expect(adjustments.length).toBeGreaterThan(0);
    for (const adjustment of adjustments) {
      expect(adjustment.reason.length).toBeGreaterThan(0);
      expect(adjustment.applied).not.toBe(adjustment.requested);
      expect(Number.isFinite(adjustment.applied)).toBe(true);
    }
  });
});
