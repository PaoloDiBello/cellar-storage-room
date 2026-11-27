import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put, shadowOn } from './helpers';

/**
 * L-shaped worktop: a run along the worktop wall (x = W) plus a return across
 * the back wall (z = L). Open knee space underneath, steel legs and aprons.
 */
export function buildWorktop({ spec, d, mats }: BuildContext): THREE.Group {
  const { width: W, length: L } = spec;
  const { startZ, leftLength, backLength, thickness, height, depth } = d.worktop;
  const group = new THREE.Group();

  const leftRun = put(
    box(depth, thickness, leftLength, mats.topLeft),
    W - depth / 2,
    height - thickness / 2,
    startZ + leftLength / 2,
    group,
  );
  const backRun = put(
    box(backLength, thickness, depth, mats.topBack),
    backLength / 2,
    height - thickness / 2,
    L - depth / 2,
    group,
  );
  shadowOn(leftRun);
  shadowOn(backRun);

  /* aprons give the top some visual weight */
  const apron = 0.07;
  put(
    box(0.018, apron, leftLength, mats.topLeft),
    W - depth + 0.009,
    height - thickness - apron / 2,
    startZ + leftLength / 2,
    group,
  );
  put(
    box(depth, apron, 0.018, mats.topLeft),
    W - depth / 2,
    height - thickness - apron / 2,
    startZ + 0.009,
    group,
  );
  put(
    box(backLength, apron, 0.018, mats.topBack),
    backLength / 2,
    height - thickness - apron / 2,
    L - depth + 0.009,
    group,
  );

  const legHeight = height - thickness;
  const leg = (x: number, z: number): void => {
    const post = box(0.032, legHeight, 0.032, mats.steel);
    put(post, x, legHeight / 2, z, group);
    post.castShadow = true;
  };

  for (const z of [0.55, 1.55, 2.55]) {
    if (z > startZ + 0.1 && z < L - 0.05) leg(W - depth + 0.035, z);
  }
  for (const x of [0.25, 0.62]) {
    if (x < W - depth - 0.1) leg(x, L - depth + 0.035);
  }
  leg(W - depth + 0.035, L - depth + 0.035);

  return group;
}
