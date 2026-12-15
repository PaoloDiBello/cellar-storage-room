import { describe, expect, it } from 'vitest';
import { rankActions, type PaletteAction } from '../../src/ui/palette';

function action(id: string, label: string, group: string, keywords?: string): PaletteAction {
  return { id, label, group, keywords, run: () => undefined };
}

const ACTIONS: PaletteAction[] = [
  action('view-iso', '3D view', 'Views', 'iso dollhouse'),
  action('view-plan', 'Plan view', 'Views', 'plan'),
  action('dims', 'Hide the dimensions', 'Display', 'labels'),
  action('sheet', 'Open the build sheet', 'Deliverables', 'a3 print pdf cut list'),
  action('save', 'Save a PNG', 'Deliverables', 'download image'),
  action('camera', 'Camera settings', 'Camera', 'orbit'),
  action('reset', 'Reset the camera', 'Camera', 'frame fit'),
];

describe('rankActions', () => {
  it('returns every action, in order, for an empty query', () => {
    expect(rankActions(ACTIONS, '')).toEqual(ACTIONS);
    expect(rankActions(ACTIONS, '   ')).toEqual(ACTIONS);
  });

  it('matches the label case-insensitively', () => {
    expect(rankActions(ACTIONS, 'SHEET').map((entry) => entry.id)).toEqual(['sheet']);
  });

  it('matches keywords a user is more likely to type', () => {
    expect(rankActions(ACTIONS, 'pdf').map((entry) => entry.id)).toEqual(['sheet']);
    expect(rankActions(ACTIONS, 'download').map((entry) => entry.id)).toEqual(['save']);
  });

  it('requires every token to match', () => {
    expect(rankActions(ACTIONS, 'sheet pdf').map((entry) => entry.id)).toEqual(['sheet']);
    expect(rankActions(ACTIONS, 'sheet orbit')).toEqual([]);
  });

  it('puts a label that starts with the query above one that merely contains it', () => {
    const ranked = rankActions(ACTIONS, 'camera');
    expect(ranked.map((entry) => entry.id)).toEqual(['camera', 'reset']);
  });

  it('keeps the group order while ranking inside each group', () => {
    const ranked = rankActions(ACTIONS, 'view');
    expect(ranked.map((entry) => entry.id)).toEqual(['view-iso', 'view-plan']);
  });

  it('returns nothing rather than a partial match', () => {
    expect(rankActions(ACTIONS, 'zzz')).toEqual([]);
  });
});
