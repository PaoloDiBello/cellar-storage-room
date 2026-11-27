import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put } from './helpers';

/**
 * The wall plates the photos show: a white UK double socket and, beside it, a
 * single white switch, both on the back wall at 1.18 m. The 146 × 86 mm
 * faceplate is also the photo's scale reference.
 */
export function buildSocket({ spec, mats }: BuildContext): THREE.Group {
  const group = new THREE.Group();
  const plate = box(0.146, 0.086, 0.012, mats.socket);
  put(plate, Math.min(0.3, spec.width - 0.22), 1.18, spec.length + 0.006, group);
  plate.receiveShadow = true;

  /* single switch on its own 86 mm plate, left of the socket */
  const switchPlate = box(0.086, 0.086, 0.012, mats.trim);
  put(switchPlate, Math.min(0.3, spec.width - 0.22) - 0.16, 1.15, spec.length + 0.006, group);
  switchPlate.receiveShadow = true;
  put(
    box(0.016, 0.028, 0.006, mats.trim),
    switchPlate.position.x,
    1.15,
    spec.length + 0.014,
    group,
  );

  return group;
}
