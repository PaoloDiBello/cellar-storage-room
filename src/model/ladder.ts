import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put, shadowOn } from './helpers';

/**
 * Aluminium combination ladder, 2.00 m long × 0.43 m wide folded. It lives in
 * one place — leaning on the blank right wall — and shows or hides with the
 * room's other contents.
 */
export function buildLadder({ mats }: BuildContext): THREE.Group {
  const group = new THREE.Group();

  const height = 2.0;
  const width = 0.43;
  const ladder = new THREE.Group();

  for (const z of [-width / 2 + 0.03, width / 2 - 0.03]) {
    put(box(0.032, height, 0.055, mats.ladder), 0, height / 2, z, ladder);
  }

  for (let i = 0; i < 8; i++) {
    const rung = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, width - 0.08, 12),
      mats.ladder,
    );
    rung.rotation.x = Math.PI / 2;
    rung.position.set(0, 0.19 + i * 0.255, 0);
    ladder.add(rung);
  }

  /* The reference ladder is a combination one: a chunky yellow plastic head
     and black hinged plates on both stiles, not a bare aluminium frame. */
  put(box(0.05, 0.09, width, mats.yellow), 0, 0.045, 0, ladder);
  put(box(0.052, 0.13, width + 0.012, mats.yellow), 0, height - 0.065, 0, ladder);
  put(box(0.058, 0.05, width * 0.86, mats.dark), 0, height - 0.155, 0, ladder);

  for (const y of [0.62, 1.18]) {
    for (const z of [-width / 2 + 0.03, width / 2 - 0.03]) {
      put(box(0.062, 0.1, 0.075, mats.dark), 0, y, z, ladder);
    }
  }

  /* the yellow locking lever that projects from one stile */
  put(box(0.055, 0.05, 0.05, mats.yellow), 0.034, 1.02, width / 2 - 0.03, ladder);
  group.add(ladder);

  /* leaning on the blank right wall, base 300 mm out (≈8.6°) */
  ladder.rotation.z = 0.15;
  ladder.position.set(0.3, 0.004, 1.95);

  return shadowOn(group);
}
