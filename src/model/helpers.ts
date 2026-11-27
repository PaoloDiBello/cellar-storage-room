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
