import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPEC,
  PRESETS,
  PRESET_LABELS,
  matchesPreset,
  presetFor,
} from '../../src/config/defaults';

describe('presets', () => {
  it('recognises the default plan as the standard preset', () => {
    expect(presetFor(DEFAULT_SPEC)).toBe('standard');
    expect(matchesPreset(DEFAULT_SPEC, PRESETS.standard)).toBe(true);
  });

  it('identifies each named starting point by its whole spec', () => {
    for (const id of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      expect(presetFor(PRESETS[id])).toBe(id);
    }
  });

  it('reports a hand-edited spec as custom', () => {
    expect(presetFor({ ...DEFAULT_SPEC, width: 1.51 })).toBeNull();
  });

  it('compares every field, not just the headline dimensions', () => {
    expect(matchesPreset({ ...PRESETS.pantry, shelfDepth: 0.31 }, PRESETS.pantry)).toBe(false);
    expect(matchesPreset({ ...PRESETS.pantry }, PRESETS.pantry)).toBe(true);
  });

  it('labels every preset', () => {
    for (const id of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
      expect(PRESET_LABELS[id].length).toBeGreaterThan(0);
    }
  });
});
