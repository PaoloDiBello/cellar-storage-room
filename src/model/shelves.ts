import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put } from './helpers';

/** Two open shelves above the left-hand worktop run, with simple brackets. */
export function buildShelves({ spec, d, mats }: BuildContext): THREE.Group {
  const { width: W } = spec;
  const { heights, z0, z1, length, thickness, depth } = d.shelves;
  const group = new THREE.Group();

  for (const height of heights) {
    const shelf = put(
      box(depth, thickness, length, mats.shelf),
      W - depth / 2,
      height,
      z0 + length / 2,
      group,
    );
    shelf.castShadow = true;
    shelf.receiveShadow = true;

    for (let z = z0 + 0.25; z < z1 - 0.1; z += 1.0) {
      put(
        box(depth - 0.04, 0.016, 0.016, mats.dark),
        W - (depth - 0.04) / 2 - 0.02,
        height - thickness / 2 - 0.014,
        z,
        group,
      );
      put(box(0.016, 0.12, 0.016, mats.dark), W - 0.022, height - thickness / 2 - 0.072, z, group);
    }
  }

  return group;
}
