import type * as THREE from 'three';

/** Dispose every geometry under `root`; leaves shared materials/textures alone. */
export function disposeGeometries(root: THREE.Object3D): void {
  root.traverse((object) => {
    const owner = object as THREE.Object3D & { geometry?: THREE.BufferGeometry };
    owner.geometry?.dispose();
  });
}

export function disposeMaterials(materials: Iterable<THREE.Material>): void {
  for (const material of materials) material.dispose();
}

export function disposeTextures(textures: Iterable<THREE.Texture>): void {
  for (const texture of textures) texture.dispose();
}
