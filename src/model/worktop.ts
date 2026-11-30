import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put, shadowOn, slab } from './helpers';

/**
 * L-shaped worktop: a run along the worktop wall (x = W) plus a return across
 * the back wall (z = L). The finished room joins the two boards with a 45°
 * mitre over the corner square and covers the joint with a metal strip, so the
 * top is built from outlines rather than boxes.
 *
 * Underneath there is open knee space on chrome legs with black feet — no
 * aprons, which is what the photographs of the built room show.
 */
export function buildWorktop({ spec, d, mats }: BuildContext): THREE.Group {
  const { width: W, length: L } = spec;
  const { startZ, leftLength, backLength, thickness, height, depth, legs } = d.worktop;
  const group = new THREE.Group();

  const leftRun = slab(
    [
      [W - depth, startZ],
      [W, startZ],
      [W, startZ + leftLength],
      [W - depth, startZ + leftLength - depth],
    ] as const,
    thickness,
    mats.topLeft,
  );
  const backRun = slab(
    [
      [W - backLength, L],
      [W, L],
      [W - depth, L - depth],
      [W - backLength, L - depth],
    ] as const,
    thickness,
    mats.topBack,
  );
  for (const run of [leftRun, backRun]) {
    run.position.y = height - thickness;
    shadowOn(run);
    group.add(run);
  }

  /*
   * The jointing strip sits in the mitre, proud of the surface by a millimetre:
   * a 40 mm brushed bar from the inside corner to the room corner.
   */
  const seam = Math.hypot(depth, depth);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(seam, 0.003, 0.04), mats.chromeSatin);
  strip.position.set(W - depth / 2, height + 0.0005, L - depth / 2);
  strip.rotation.y = -Math.PI / 4;
  strip.castShadow = true;
  group.add(strip);

  /*
   * Chrome legs: a flat oval post 48 × 26 mm, the section the finished room's
   * table legs have, on a black adjustable foot. Each arrives with its paper
   * label wrapped near the top.
   */
  const footHeight = 0.02;
  const legHeight = height - thickness - footHeight;
  const ovalSection = 0.55;
  const leg = (x: number, z: number): void => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, legHeight, 24),
      mats.chromeSatin,
    );
    post.scale.z = ovalSection;
    put(post, x, footHeight + legHeight / 2, z, group);
    post.castShadow = true;

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.03, footHeight, 24), mats.dark);
    foot.scale.z = ovalSection;
    put(foot, x, footHeight / 2, z, group);

    const label = box(0.002, 0.07, 0.034, mats.tub);
    put(label, x - 0.024, height - 0.235, z, group);
  };

  /* Positions come from derive() so the cut list and the model agree. */
  for (const position of legs) leg(position.x, position.z);

  return group;
}
