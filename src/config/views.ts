import * as THREE from 'three';
import { fitDistance } from '../core/math';
import type { Derived, RightWallMode, ViewId } from '../types';

export interface ViewDef {
  cutaway: boolean;
  rightWall: RightWallMode;
  ceiling: boolean;
  rotate: boolean;
}

export const VIEW_DEFS: Record<ViewId, ViewDef> = {
  iso: { cutaway: true, rightWall: 'ghost', ceiling: false, rotate: true },
  plan: { cutaway: false, rightWall: 'solid', ceiling: false, rotate: false },
  entry: { cutaway: false, rightWall: 'solid', ceiling: true, rotate: true },
  left: { cutaway: true, rightWall: 'hidden', ceiling: false, rotate: true },
};

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  up: [number, number, number];
}

interface FrameOptions {
  dir: [number, number, number];
  fov: number;
  shift: number;
  distance: number;
  center?: [number, number, number];
  up?: [number, number, number];
}

/** Orbit a target from a direction, sliding the subject right for the panel. */
export function frameFrom({
  dir,
  fov,
  shift,
  distance,
  center,
  up = [0, 1, 0],
}: FrameOptions): CameraPose {
  const d = new THREE.Vector3(...dir).normalize();
  const u = new THREE.Vector3(...up);
  const c = new THREE.Vector3(...(center ?? [0, 0, 0]));
  const right = new THREE.Vector3().crossVectors(d.clone().negate(), u).normalize();
  const offset = right.clone().multiplyScalar(-shift);
  const position = c.clone().addScaledVector(d, distance).add(offset);
  const target = c.clone().add(offset);
  return {
    position: [position.x, position.y, position.z],
    target: [target.x, target.y, target.z],
    fov,
    up: [u.x, u.y, u.z],
  };
}

/** Camera pose for a named view, at a given viewport aspect. */
export function cameraFor(view: ViewId, d: Derived, aspect: number): CameraPose {
  const { width: W, length: L, height: H } = d.spec;
  const center: [number, number, number] = [W / 2, H / 2, L / 2];

  switch (view) {
    case 'iso': {
      /* Keep the same apparent scale as the default room, so a 5 m room still fits. */
      const reference = Math.hypot(1.5, 2.2, 3.3);
      const scale = Math.max(1, Math.hypot(W, H, L) / reference);
      return frameFrom({
        dir: [-0.38, 0.52, -1.0],
        fov: 40,
        shift: 0.26,
        distance: 5.6 * scale,
        center,
      });
    }
    case 'plan': {
      const zc = L / 2;
      const distance = fitDistance(W + 0.8, L + 0.55, 40, aspect, 1.1);
      return {
        position: [W / 2, H / 2 + distance, zc],
        target: [W / 2, H / 2, zc],
        fov: 40,
        up: [0, 0, 1],
      };
    }
    case 'entry':
      /*
       * Eye level just outside the doorway. The corridor panels fill the edges
       * of the frame, so the view reads as standing at the door rather than
       * floating outside the building.
       */
      return {
        position: [0.42, 1.55, -0.55],
        target: [0.55, 1.05, 2.1],
        fov: 60,
        up: [0, 1, 0],
      };
    case 'left':
      return frameFrom({
        dir: [-1, 0, 0],
        fov: 22,
        shift: 0.3,
        distance: fitDistance(L + 0.5, H + 0.35, 22, aspect, 1.06),
        center,
      });
  }
}
