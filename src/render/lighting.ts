import * as THREE from 'three';
import type { Derived } from '../types';

export interface Lighting {
  place(d: Derived): void;
  dispose(): void;
}

export function createLighting(scene: THREE.Scene): Lighting {
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x98a0a8, 1.15);
  scene.add(hemisphere);

  const key = new THREE.DirectionalLight(0xfff3e3, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 16;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.position.set(3.4, 5.2, -2.2);
  scene.add(key);

  const target = new THREE.Object3D();
  scene.add(target);
  key.target = target;

  const spots = [0, 1, 2].map(() => {
    const light = new THREE.PointLight(0xfff0d8, 4.2, 4.6, 2);
    scene.add(light);
    return light;
  });

  return {
    place(d) {
      const { width, length } = d.spec;
      /* One downlight per boxed-out band, just below its underside. */
      spots.forEach((light, index) => {
        const band = d.ceiling.bands[index];
        if (band) {
          /* Far enough below the board that the ceiling is lit, not blown out. */
          light.position.set(width / 2, band.underside - 0.18, band.centre);
          light.intensity = 3.6;
        } else {
          light.intensity = 0;
        }
      });
      target.position.set(width / 2, 0.5, length / 2);
    },
    dispose() {
      scene.remove(hemisphere, key, target, ...spots);
      key.dispose();
      spots.forEach((light) => light.dispose());
    },
  };
}
