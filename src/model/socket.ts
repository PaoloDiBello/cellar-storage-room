import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put } from './helpers';

/**
 * The wall plate: a white UK double socket on the back wall at 1.18 m. The
 * 146 × 86 mm faceplate makes a useful scale reference for the room, and it is
 * the only plate on that wall in the finished room.
 */
export function buildSocket({ spec, mats }: BuildContext): THREE.Group {
  const group = new THREE.Group();
  const plate = box(0.146, 0.086, 0.012, mats.socket);
  const x = Math.min(Math.max(0.3, spec.width * 0.48), spec.width - 0.22);
  put(plate, x, 1.1, spec.length + 0.006, group);
  plate.receiveShadow = true;

  return group;
}
