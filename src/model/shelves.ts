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
  const armThickness = 0.009;
  const armWidth = 0.018;
  const strutDrop = 0.16;
  const strutReach = depth - 0.03;
  const screwRadius = 0.0042;
  const screwHead = 0.0045;

  const addStrut = (strut: THREE.Mesh): void => {
    strut.castShadow = true;
    group.add(strut);
  };

  /** A brass screw head, proud of a wall plate. */
  const screw = (x: number, y: number, z: number, axis: 'x' | 'z'): void => {
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(screwRadius, screwRadius * 0.92, screwHead, 12),
      mats.brass,
    );
    head.rotation[axis === 'x' ? 'z' : 'x'] = Math.PI / 2;
    put(head, x, y, z, group);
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
    const strut = box(run, 0.011, 0.014, mats.bracket);
    strut.position.set(W - strutReach / 2, shelfY - armThickness - (strutDrop - 0.02) / 2, z);
    strut.rotation.z = Math.atan2(strutDrop - 0.02, -strutReach);
    addStrut(strut);

    put(
      box(0.018, strutDrop, 0.026, mats.bracket),
      W - 0.009,
      shelfY - armThickness - strutDrop / 2,
      z,
      group,
    );
    screw(W - 0.02, shelfY - 0.035, z, 'x');
    screw(W - 0.02, shelfY - strutDrop + 0.018, z, 'x');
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
    const strut = box(0.011, run, 0.014, mats.bracket);
    strut.position.set(x, shelfY - armThickness - (strutDrop - 0.02) / 2, L - strutReach / 2);
    strut.rotation.x = Math.atan2(-strutReach, strutDrop - 0.02);
    addStrut(strut);

    put(
      box(0.026, strutDrop, 0.018, mats.bracket),
      x,
      shelfY - armThickness - strutDrop / 2,
      L - 0.009,
      group,
    );
    screw(x, shelfY - 0.035, L - 0.02, 'z');
    screw(x, shelfY - strutDrop + 0.018, L - 0.02, 'z');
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

    /* A soft shade on the wall under the board — the contact shadow the
       photographs show, and the cue that stops the shelf floating. */
    const shadeHeight = 0.07;
    const leftShade = new THREE.Mesh(
      new THREE.PlaneGeometry(length, shadeHeight),
      mats.contactShade,
    );
    leftShade.rotation.y = -Math.PI / 2;
    leftShade.position.set(W - 0.0015, shelfY - shadeHeight / 2 + 0.003, z0 + length / 2);
    leftShade.renderOrder = 2;
    group.add(leftShade);

    if (isTop) {
      const backShade = new THREE.Mesh(
        new THREE.PlaneGeometry(backLength, shadeHeight),
        mats.contactShade,
      );
      backShade.rotation.y = Math.PI;
      backShade.position.set(W - backLength / 2, shelfY - shadeHeight / 2 + 0.003, L - 0.0015);
      backShade.renderOrder = 2;
      group.add(backShade);
    }
  }

  return group;
}
