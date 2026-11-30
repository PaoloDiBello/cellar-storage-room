import * as THREE from 'three';
import type { Derived, Spec } from '../types';
import type { Materials } from '../render/materials';

export interface BuildContext {
  spec: Spec;
  d: Derived;
  mats: Materials;
}

export function box(
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
}

export function put<T extends THREE.Object3D>(
  mesh: T,
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D,
): T {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function shadowOn<T extends THREE.Object3D>(object: T): T {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  return object;
}

/**
 * A flat board cut to an outline, extruded to `thickness`. Outline points are
 * `[x, z]` in plan, which is how the worktop and shelves are set out: the
 * finished room mitres both boards over the corner, so they cannot be boxes.
 *
 * The extruded caps carry world-space UVs, so they are normalised here to 0–1
 * over the piece; a texture then sits on it the way it sat on a box face.
 */
export function slab(
  outline: ReadonlyArray<readonly [number, number]>,
  thickness: number,
  material: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  outline.forEach(([x, z], index) => {
    /* The shape is drawn in x/-z, then laid flat, so +z stays +z in the room. */
    if (index === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();

  const bounds = geometry.boundingBox;
  if (bounds) {
    const position = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    const spanX = Math.max(1e-6, bounds.max.x - bounds.min.x);
    const spanZ = Math.max(1e-6, bounds.max.z - bounds.min.z);
    for (let i = 0; i < position.count; i++) {
      uv.setXY(
        i,
        (position.getX(i) - bounds.min.x) / spanX,
        (position.getZ(i) - bounds.min.z) / spanZ,
      );
    }
    uv.needsUpdate = true;
  }

  return new THREE.Mesh(geometry, material);
}
