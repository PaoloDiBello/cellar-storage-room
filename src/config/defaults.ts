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

/**
 * Named starting points, for a link or a demo. Each one is a whole spec rather
 * than a patch, so a preset keeps meaning what it meant even if the defaults
 * move. `?preset=workshop` and dimension parameters can be combined; the
 * dimensions win.
 */
export const PRESETS = {
  standard: DEFAULT_SPEC,
  workshop: {
    ...DEFAULT_SPEC,
    width: 1.8,
    length: 4.0,
    worktopHeight: 0.95,
    worktopDepth: 0.7,
  },
  pantry: { ...DEFAULT_SPEC, width: 1.4, length: 3.0, worktopDepth: 0.45 },
  bike: { ...DEFAULT_SPEC, width: 1.2, length: 5.0, worktopDepth: 0.4, worktopStart: 0.6 },
} as const satisfies Record<string, Spec>;

export type PresetId = keyof typeof PRESETS;

/** Human labels for the presets, shared by the panel and the palette. */
export const PRESET_LABELS: Record<PresetId, string> = {
  standard: 'Standard',
  workshop: 'Workshop',
  pantry: 'Pantry',
  bike: 'Bike store',
};

/** Narrow an arbitrary string to a known preset. */
export function isPresetId(value: string | null | undefined): value is PresetId {
  return typeof value === 'string' && Object.hasOwn(PRESETS, value);
}

/** True when a spec is exactly one of the named starting points. */
export function matchesPreset(spec: Spec, preset: Spec): boolean {
  return (Object.keys(preset) as (keyof Spec)[]).every(
    (key) => Math.abs(spec[key] - preset[key]) < 1e-9,
  );
}

/** The preset the spec currently equals, if any. */
export function presetFor(spec: Spec): PresetId | null {
  for (const id of Object.keys(PRESETS) as PresetId[]) {
    if (matchesPreset(spec, PRESETS[id])) return id;
  }
  return null;
}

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
