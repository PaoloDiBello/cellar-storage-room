import { cm } from '../core/math';
import type { Check, Derived } from '../types';

/**
 * Where a number stops being comfortable. Each threshold is a physical claim,
 * not a preference — below it you would notice in the room. Kept in one place
 * so the panel, the docs and the tests cannot drift apart.
 */
export const CHECK_LIMITS = {
  /** 75 cm is the usual minimum for carrying something through a passage. */
  walkway: 0.75,
  /** Any overlap at all means the open leaf reaches the worktop. */
  swing: 0,
  /** A chair and a pair of legs need this much run under the top. */
  kneeSpace: 0.8,
  /** Clears the 30 cm crates the model puts on the shelves. */
  shelfHeadroom: 0.3,
  /** Enough to pass a ladder sideways. */
  ladderWalkway: 0.6,
} as const;

function check(id: string, label: string, value: string, passes: boolean, note: string): Check {
  return passes
    ? { id, label, value, state: 'ok' }
    : { id, label, value, state: 'attention', note };
}

/**
 * The verdict the panel shows above the controls: each row is a question the
 * room asks, answered with a number and a pass/attention state.
 */
export function buildChecks(d: Derived): Check[] {
  const checks: Check[] = [
    check(
      'walkway',
      'Clear walkway',
      `${cm(d.walkway)} cm`,
      d.walkway >= CHECK_LIMITS.walkway,
      `Under ${cm(CHECK_LIMITS.walkway)} cm is tight to carry things through.`,
    ),
    check(
      'swing',
      'Door swing',
      d.door.swingClearance >= 0
        ? `${cm(d.door.swingClearance)} cm clear`
        : `${cm(-d.door.swingClearance)} cm overlap`,
      d.door.swingClearance >= CHECK_LIMITS.swing,
      'The open leaf would reach the worktop.',
    ),
    check(
      'knee',
      'Knee space',
      `${cm(d.kneeSpaceLength)} cm long`,
      d.kneeSpaceLength >= CHECK_LIMITS.kneeSpace,
      `A chair needs about ${cm(CHECK_LIMITS.kneeSpace)} cm of run.`,
    ),
  ];

  const firstShelf = d.shelves.heights[0];
  if (firstShelf !== undefined) {
    const headroom = firstShelf - d.worktop.height;
    checks.push(
      check(
        'headroom',
        'Shelf headroom',
        `${cm(headroom)} cm`,
        headroom >= CHECK_LIMITS.shelfHeadroom,
        `Tight for the ${cm(CHECK_LIMITS.shelfHeadroom)} cm crates on the shelves.`,
      ),
    );
  }

  checks.push(
    check(
      'ladder',
      'Walkway at ladder',
      `${cm(d.ladderClearance)} cm`,
      d.ladderClearance >= CHECK_LIMITS.ladderWalkway,
      `The leaning ladder leaves less than ${cm(CHECK_LIMITS.ladderWalkway)} cm to pass.`,
    ),
  );

  return checks;
}
