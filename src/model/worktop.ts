import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { put, shadowOn, slab } from './helpers';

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

  /* Contact shading on the wall under the top, as soft as in the photographs. */
  const shadeHeight = 0.1;
  const leftShade = new THREE.Mesh(
    new THREE.PlaneGeometry(leftLength, shadeHeight),
    mats.contactShade,
  );
  leftShade.rotation.y = -Math.PI / 2;
  leftShade.position.set(
    W - 0.0015,
    height - thickness - shadeHeight / 2 + 0.002,
    startZ + leftLength / 2,
  );
  leftShade.renderOrder = 2;
  group.add(leftShade);

  const backShade = new THREE.Mesh(
    new THREE.PlaneGeometry(backLength, shadeHeight),
    mats.contactShade,
  );
  backShade.rotation.y = Math.PI;
  backShade.position.set(
    W - backLength / 2,
    height - thickness - shadeHeight / 2 + 0.002,
    L - 0.0015,
  );
  backShade.renderOrder = 2;
  group.add(backShade);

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

  /* Countersunk screws along the joint bar, as on the real trim. */
  for (const along of [-0.11, 0, 0.11]) {
    const screwHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0034, 0.0034, 0.0016, 12),
      mats.chrome,
    );
    put(
      screwHead,
      W - depth / 2 + along * Math.cos(Math.PI / 4),
      height + 0.0026,
      L - depth / 2 + along * Math.sin(Math.PI / 4),
      group,
    );
  }

  /*
   * Chrome legs: a flat oval post 48 × 26 mm, the section the finished room's
   * table legs have, on a black adjustable foot with a chrome collar. Each
   * arrives with its paper label wrapped near the top.
   */
  const footHeight = 0.03;
  const collarHeight = 0.012;
  const legHeight = height - thickness - footHeight - collarHeight;
  const ovalSection = 0.55;
  const leg = (x: number, z: number): void => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, legHeight, 24),
      mats.chromeSatin,
    );
    post.scale.z = ovalSection;
    put(post, x, footHeight + collarHeight + legHeight / 2, z, group);
    post.castShadow = true;

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0265, 0.0265, collarHeight, 24),
      mats.chrome,
    );
    collar.scale.z = ovalSection;
    put(collar, x, footHeight + collarHeight / 2, z, group);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, footHeight, 24), mats.dark);
    foot.scale.z = ovalSection;
    put(foot, x, footHeight / 2, z, group);

    /* Paper wrapper, open-ended so it sits on the metal rather than hiding it. */
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0252, 0.0252, 0.09, 24, 1, true),
      mats.legLabel,
    );
    label.scale.z = ovalSection;
    put(label, x, height - 0.17, z, group);
    label.castShadow = true;
  };

  /* Positions come from derive() so the cut list and the model agree. */
  for (const position of legs) leg(position.x, position.z);

  return group;
}
