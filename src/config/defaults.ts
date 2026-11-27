import type { Spec, ViewId, ViewState } from '../types';

export const DEFAULT_SPEC: Spec = {
  width: 1.5,
  length: 3.3,
  height: 2.2,
  worktopHeight: 0.9,
  worktopDepth: 0.6,
  worktopStart: 0.3,
  shelfDepth: 0.3,
  doorWidth: 0.78,
  doorHeight: 2.02,
  wallThickness: 0.1,
};

/** Slider ranges, in metres. */
export const SPEC_LIMITS = {
  width: [1.2, 2.6],
  length: [2.0, 5.0],
  height: [1.9, 2.7],
  worktopHeight: [0.72, 1.05],
  worktopDepth: [0.4, 0.75],
} as const satisfies Record<string, readonly [number, number]>;

export const DEFAULT_VIEW: ViewState = {
  view: 'iso',
  dims: true,
  contents: true,
  cutaway: true,
  ceiling: false,
};

export const VIEW_IDS: readonly ViewId[] = ['iso', 'plan', 'entry', 'left'];

export const STORAGE_KEY = 'cellar-storage:v2';

/** Narrow an arbitrary string to a known view id. */
export function isViewId(value: string | null | undefined): value is ViewId {
  return value === 'iso' || value === 'plan' || value === 'entry' || value === 'left';
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/** Coerce untrusted UI state (URL, localStorage) into a valid `ViewState`. */
export function sanitizeUi(input: Partial<ViewState> = {}): ViewState {
  return {
    view: isViewId(input.view) ? input.view : DEFAULT_VIEW.view,
    dims: booleanOr(input.dims, DEFAULT_VIEW.dims),
    contents: booleanOr(input.contents, DEFAULT_VIEW.contents),
    cutaway: booleanOr(input.cutaway, DEFAULT_VIEW.cutaway),
    ceiling: booleanOr(input.ceiling, DEFAULT_VIEW.ceiling),
  };
}
