/** User-editable dimensions, in metres. This is the only input to the model. */
export interface Spec {
  /** Clear internal width (x). */
  width: number;
  /** Clear internal length (z). */
  length: number;
  /** Floor to ceiling (y). */
  height: number;
  /** Finished top surface height. */
  worktopHeight: number;
  /** Worktop depth from the wall. */
  worktopDepth: number;
  /** Gap between the entrance wall and the start of the worktop. */
  worktopStart: number;
  shelfDepth: number;
  doorWidth: number;
  doorHeight: number;
  wallThickness: number;
}

export type ViewId = 'iso' | 'plan' | 'entry' | 'left';
export type RightWallMode = 'ghost' | 'solid' | 'hidden';

export interface ViewState {
  view: ViewId;
  dims: boolean;
  contents: boolean;
  cutaway: boolean;
  ceiling: boolean;
}

/**
 * A value the model had to change to keep the room buildable. Reported back to
 * the panel so a clamp is explained instead of silently overriding the user.
 */
export interface SpecAdjustment {
  field: keyof Spec;
  /** What was asked for, in metres. */
  requested: number;
  /** What the model used instead, in metres. */
  applied: number;
  /** Why, in the user's language. */
  reason: string;
}

export type CheckState = 'ok' | 'attention';

/** One answer to "does this fit?" — the panel's verdict row. */
export interface Check {
  id: string;
  label: string;
  /** Formatted value, e.g. "90 cm" or "6 cm clear". */
  value: string;
  state: CheckState;
  /** Why it is flagged, when it is. */
  note?: string;
}

export interface DoorModel {
  width: number;
  height: number;
  hingeX: number;
  latchX: number;
  centerX: number;
  /** Inward opening angle, radians. */
  openingAngle: number;
  /** Wall left between the opening and the worktop wall. */
  pierToWorktop: number;
  /** Gap between the open leaf tip and the worktop face; negative means overlap. */
  swingClearance: number;
}

export interface WorktopLeg {
  /** Position across the room, from the blank wall. */
  x: number;
  /** Position along the room, from the entrance. */
  z: number;
}

export interface WorktopModel {
  startZ: number;
  /** Length of the long run along the left wall, to the corner mitre. */
  leftLength: number;
  /** Length of the back return along the back wall, to the corner mitre. */
  backLength: number;
  thickness: number;
  height: number;
  depth: number;
  /** Steel leg positions, shared by the builder and the cut list. */
  legs: WorktopLeg[];
}

export interface ShelfModel {
  heights: number[];
  z0: number;
  z1: number;
  /** Wall-edge length of the run along the left wall. */
  length: number;
  /** The back run starts this far from the blank wall. */
  backStart: number;
  /** Wall-edge length of the run along the back wall, to the corner mitre. */
  backLength: number;
  thickness: number;
  depth: number;
  /** Bracket positions along the left run. */
  bracketZs: number[];
  /** Bracket positions along the back run. */
  bracketXs: number[];
}

export interface CeilingBand {
  /** Centre along the room length. */
  centre: number;
  /** Extent along the room length. */
  depth: number;
  /** Height of the band's underside, where the downlight sits. */
  underside: number;
}

export interface CeilingSoffit {
  /** How far the boxing projects from the wall. */
  projection: number;
  /** How far the boxing hangs below the main ceiling. */
  drop: number;
}

export interface CeilingModel {
  /** How far each boxed-out band hangs below the main ceiling. */
  drop: number;
  bands: CeilingBand[];
  /** Boxing running along the walls; its lower edge is the step the design calls for. */
  soffit: CeilingSoffit;
}

export interface Derived {
  spec: Spec;
  wallThickness: number;
  door: DoorModel;
  worktop: WorktopModel;
  shelves: ShelfModel;
  ceiling: CeilingModel;
  walkway: number;
  kneeSpaceLength: number;
  /** Walkway left beside the leaning ladder. */
  ladderClearance: number;
}

export interface LabelSpec {
  text: string;
  position: [number, number, number];
  className?: string;
  planOnly?: boolean;
  hideIn?: ViewId;
  vertical?: boolean;
}
