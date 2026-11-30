import { clamp, cm } from '../core/math';
import { DEFAULT_SPEC, SPEC_LIMITS } from '../config/defaults';
import type { Derived, Spec, SpecAdjustment } from '../types';

/* Fixed construction constants — not room dimensions. */
const TOP_THICKNESS = 0.038;
const SHELF_THICKNESS = 0.024;
const SHELF_HEIGHTS = [1.32, 1.68] as const;

/* Boxed-out ceiling bands: shallow drops that carry the recessed downlights. */
const CEILING_DROP = 0.1;
const CEILING_BAND_DEPTH = 0.6;
const CEILING_BAND_RATIO = 0.17;
/* The doorway shows two steps, not three. */
const CEILING_BAND_STOPS = [0.34, 0.66] as const;

/* Boxing along the walls. Its lower edge is the faint line the stills show. */
const CEILING_SOFFIT_PROJECTION = 0.26;
const CEILING_SOFFIT_DROP = 0.12;
const SHELF_Z0 = 0.35;
/* The back run stops this far short of the blank wall. */
const SHELF_BACK_GAP = 0.05;
const DOOR_HINGE_X = 0.06;
const DOOR_OPEN_ANGLE = Math.PI * 0.53;
/* The leaning ladder's base stands this far out from the blank wall. */
const LADDER_LEAN_DEPTH = 0.3;

/* Legs sit this far in from the board edge; intermediate legs keep spans short. */
export const LEG_INSET = 0.045;
const LEG_SPACING = 1.2;
/* Shelf brackets start and finish this far in from the shelf ends. */
const BRACKET_INSET = 0.15;
const BRACKET_SPACING = 1.0;

/* Invariants the builders rely on, named so the reasons can quote them. */
const MIN_WALKWAY = 0.45;
const MIN_WORKTOP_RUN = 0.8;
const WORKTOP_HEADROOM = 0.5;
const DOOR_WALL_MARGIN = 0.3;
const DOOR_CEILING_MARGIN = 0.12;

function numberOr(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export interface SanitizeResult {
  spec: Spec;
  /** Every value the model had to change, with the reason. Empty when clean. */
  adjustments: SpecAdjustment[];
}

/**
 * Clamp and reconcile a spec from any source (number fields, sliders, URL,
 * localStorage), recording what had to change.
 *
 * The record is what lets the panel say "300 → 260 cm · widest room in the
 * study is 260 cm" instead of silently disagreeing with the tape measure.
 * Invariants guaranteed for the builders:
 *   - walkway >= 0.45 m
 *   - door fits the entrance wall with a 0.30 m margin to the worktop
 *   - worktop starts inside the room and leaves at least 0.80 m of run
 */
export function sanitizeWithReport(input: Partial<Spec> = {}): SanitizeResult {
  const adjustments: SpecAdjustment[] = [];

  function fit(
    field: keyof Spec,
    min: number,
    max: number,
    lowReason: string,
    highReason: string,
  ): number {
    const requested = numberOr(input[field], DEFAULT_SPEC[field]);
    const applied = clamp(requested, min, max);
    if (Math.abs(applied - requested) > 1e-9) {
      adjustments.push({
        field,
        requested,
        applied,
        reason: requested > max ? highReason : lowReason,
      });
    }
    return applied;
  }

  const width = fit(
    'width',
    SPEC_LIMITS.width[0],
    SPEC_LIMITS.width[1],
    `narrowest room in the study is ${cm(SPEC_LIMITS.width[0])} cm`,
    `widest room in the study is ${cm(SPEC_LIMITS.width[1])} cm`,
  );
  const length = fit(
    'length',
    SPEC_LIMITS.length[0],
    SPEC_LIMITS.length[1],
    `shortest room in the study is ${cm(SPEC_LIMITS.length[0])} cm`,
    `longest room in the study is ${cm(SPEC_LIMITS.length[1])} cm`,
  );
  const height = fit(
    'height',
    SPEC_LIMITS.height[0],
    SPEC_LIMITS.height[1],
    `lowest room in the study is ${cm(SPEC_LIMITS.height[0])} cm`,
    `tallest room in the study is ${cm(SPEC_LIMITS.height[1])} cm`,
  );
  const worktopDepth = fit(
    'worktopDepth',
    SPEC_LIMITS.worktopDepth[0],
    Math.min(SPEC_LIMITS.worktopDepth[1], width - MIN_WALKWAY),
    `shallowest worktop is ${cm(SPEC_LIMITS.worktopDepth[0])} cm`,
    `keeps a ${cm(MIN_WALKWAY)} cm walkway`,
  );
  const worktopHeight = fit(
    'worktopHeight',
    SPEC_LIMITS.worktopHeight[0],
    Math.min(SPEC_LIMITS.worktopHeight[1], height - WORKTOP_HEADROOM),
    `lowest worktop is ${cm(SPEC_LIMITS.worktopHeight[0])} cm`,
    `leaves ${cm(WORKTOP_HEADROOM)} cm between worktop and ceiling`,
  );
  const worktopStart = fit(
    'worktopStart',
    0.05,
    Math.max(0.05, length - MIN_WORKTOP_RUN),
    'worktop starts inside the room',
    `keeps ${cm(MIN_WORKTOP_RUN)} cm of worktop`,
  );
  const shelfDepth = fit(
    'shelfDepth',
    0.2,
    worktopDepth,
    'shallowest shelf is 20 cm',
    'a shelf cannot be deeper than the worktop',
  );
  const doorWidth = fit(
    'doorWidth',
    0.6,
    Math.min(0.95, width - DOOR_WALL_MARGIN),
    'narrowest door is 60 cm',
    `leaves ${cm(DOOR_WALL_MARGIN)} cm between the opening and the worktop`,
  );
  const doorHeight = fit(
    'doorHeight',
    1.8,
    height - DOOR_CEILING_MARGIN,
    'lowest door is 180 cm',
    `leaves ${cm(DOOR_CEILING_MARGIN)} cm under the ceiling`,
  );

  /* Not user-editable, so it is clamped without a report. */
  const wallThickness = clamp(numberOr(input.wallThickness, DEFAULT_SPEC.wallThickness), 0.06, 0.2);

  return {
    spec: {
      width,
      length,
      height,
      worktopHeight,
      worktopDepth,
      worktopStart,
      shelfDepth,
      doorWidth,
      doorHeight,
      wallThickness,
    },
    adjustments,
  };
}

/** `sanitizeWithReport` without the report — for callers that only need a spec. */
export function sanitizeSpec(input: Partial<Spec> = {}): Spec {
  return sanitizeWithReport(input).spec;
}

/**
 * Even support positions from `from + inset` to `to - inset`, with no gap
 * longer than `maxSpacing`. Returns the midpoint if the span is too small for
 * two insets.
 */
function spread(from: number, to: number, inset: number, maxSpacing: number): number[] {
  const a = from + inset;
  const b = to - inset;
  if (b <= a) return [(from + to) / 2];
  const gaps = Math.max(1, Math.ceil((b - a) / maxSpacing));
  return Array.from({ length: gaps + 1 }, (_, i) => a + ((b - a) * i) / gaps);
}

/** Pure projection of a spec into every number the scene builders need. */
export function derive(input: Spec): Derived {
  const spec = sanitizeSpec(input);
  const { width, length, height, worktopDepth, worktopStart } = spec;

  const doorWidth = spec.doorWidth;
  const hingeX = DOOR_HINGE_X;
  const latchX = hingeX + doorWidth;

  /*
   * Both run to the back wall and meet in a 45° mitre over the corner square,
   * which is how the finished room is built: the pieces' wall edges reach the
   * room corner, their front edges stop one worktop depth short of it.
   */
  const shelfZ1 = length;
  const shelfBackStart = SHELF_BACK_GAP;
  const backLength = width;

  const bandDepth = Math.min(CEILING_BAND_DEPTH, length * CEILING_BAND_RATIO);
  const bandUnderside = height - CEILING_DROP;

  const walkway = width - worktopDepth;

  /* One row of legs under each run. The rows cross at the inside corner, so
     the L is supported on both sides rather than at a single shared post. */
  const leftLegX = width - worktopDepth + LEG_INSET;
  const backLegZ = length - worktopDepth + LEG_INSET;
  const legs = [
    ...spread(worktopStart, length - worktopDepth, LEG_INSET, LEG_SPACING).map((z) => ({
      x: leftLegX,
      z,
    })),
    ...spread(0, width - worktopDepth, LEG_INSET, LEG_SPACING).map((x) => ({ x, z: backLegZ })),
  ];

  const bracketZs = spread(SHELF_Z0, shelfZ1 - worktopDepth, BRACKET_INSET, BRACKET_SPACING);
  const bracketXs = spread(shelfBackStart, width - worktopDepth, BRACKET_INSET, BRACKET_SPACING);

  return {
    spec,
    wallThickness: spec.wallThickness,
    door: {
      width: doorWidth,
      height: spec.doorHeight,
      hingeX,
      latchX,
      centerX: hingeX + doorWidth / 2,
      openingAngle: DOOR_OPEN_ANGLE,
      pierToWorktop: width - latchX,
      /*
       * At 90° the leaf points straight into the room, so its tip reaches
       * `hingeX + doorWidth` across the room — the closest it ever comes to the
       * worktop's inner face at `width - worktopDepth`.
       */
      swingClearance: width - worktopDepth - (hingeX + doorWidth),
    },
    worktop: {
      startZ: worktopStart,
      leftLength: length - worktopStart,
      backLength,
      thickness: TOP_THICKNESS,
      height: spec.worktopHeight,
      depth: worktopDepth,
      legs,
    },
    shelves: {
      heights: SHELF_HEIGHTS.filter((h) => h < height - 0.25),
      z0: SHELF_Z0,
      z1: shelfZ1,
      length: Math.max(0.4, shelfZ1 - SHELF_Z0),
      backStart: shelfBackStart,
      backLength: width - shelfBackStart,
      thickness: SHELF_THICKNESS,
      depth: spec.shelfDepth,
      bracketZs,
      bracketXs,
    },
    ceiling: {
      drop: CEILING_DROP,
      bands: CEILING_BAND_STOPS.map((stop) => ({
        centre: length * stop,
        depth: bandDepth,
        underside: bandUnderside,
      })),
      soffit: {
        projection: CEILING_SOFFIT_PROJECTION,
        drop: CEILING_SOFFIT_DROP,
      },
    },
    walkway,
    kneeSpaceLength: length - worktopStart,
    ladderClearance: walkway - LADDER_LEAN_DEPTH,
  };
}
