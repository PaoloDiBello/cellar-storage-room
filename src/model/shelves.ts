import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put, slab } from './helpers';

/**
 * Two open shelves above the worktop. Both run along the left wall; only the
 * top one turns the corner and runs along the back wall, which is what the
 * finished room shows — the lower board stops square at the corner so the wall
 * above the socket stays clear. They hang on white steel brackets with a
 * diagonal strut.
 */
export function buildShelves({ spec, d, mats }: BuildContext): THREE.Group {
  const { width: W, length: L } = spec;
  const { heights, z0, length, backLength, thickness, depth, bracketZs, bracketXs } = d.shelves;
  const group = new THREE.Group();

  /* The top board mitres into the back run; the lower one is cut square. */
  const mitredLeft = [
    [W - depth, z0],
    [W, z0],
    [W, z0 + length],
    [W - depth, z0 + length - depth],
  ] as const;
  const squareLeft = [
    [W - depth, z0],
    [W, z0],
    [W, L - 0.002],
    [W - depth, L - 0.002],
  ] as const;
  const backOutline = [
    [W - backLength, L],
    [W, L],
    [W - depth, L - depth],
    [W - backLength, L - depth],
  ] as const;
  const topHeight = heights[heights.length - 1];

  /* A bracket is a thin arm under the board and a strut back down to the wall
     with a short plate, painted white like the ones in the room. */
  const armThickness = 0.012;
  const armWidth = 0.02;
  const strutDrop = 0.16;
  const strutReach = depth - 0.03;

  const addStrut = (strut: THREE.Mesh): void => {
    strut.castShadow = true;
    group.add(strut);
  };

  const leftBracket = (z: number, shelfY: number): void => {
    put(
      box(strutReach, armThickness, armWidth, mats.bracket),
      W - strutReach / 2,
      shelfY - armThickness / 2 - 0.002,
      z,
      group,
    );

    const run = Math.hypot(strutReach, strutDrop - 0.02);
    const strut = box(run, 0.014, 0.016, mats.bracket);
    strut.position.set(W - strutReach / 2, shelfY - armThickness - (strutDrop - 0.02) / 2, z);
    strut.rotation.z = Math.atan2(strutDrop - 0.02, -strutReach);
    addStrut(strut);

    put(
      box(0.02, strutDrop, 0.03, mats.bracket),
      W - 0.01,
      shelfY - armThickness - strutDrop / 2,
      z,
      group,
    );
  };

  const backBracket = (x: number, shelfY: number): void => {
    put(
      box(armWidth, armThickness, strutReach, mats.bracket),
      x,
      shelfY - armThickness / 2 - 0.002,
      L - strutReach / 2,
      group,
    );

    const run = Math.hypot(strutReach, strutDrop - 0.02);
    const strut = box(0.014, run, 0.016, mats.bracket);
    strut.position.set(x, shelfY - armThickness - (strutDrop - 0.02) / 2, L - strutReach / 2);
    strut.rotation.x = Math.atan2(-strutReach, strutDrop - 0.02);
    addStrut(strut);

    put(
      box(0.03, strutDrop, 0.02, mats.bracket),
      x,
      shelfY - armThickness - strutDrop / 2,
      L - 0.01,
      group,
    );
  };

  for (const height of heights) {
    const shelfY = height - thickness;
    const isTop = height === topHeight;

    for (const outline of isTop ? [mitredLeft, backOutline] : [squareLeft]) {
      const shelf = slab(outline, thickness, mats.shelf);
      shelf.position.y = shelfY;
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      group.add(shelf);
    }
    for (const z of bracketZs) leftBracket(z, shelfY);
    if (isTop) for (const x of bracketXs) backBracket(x, shelfY);
  }

  return group;
}
