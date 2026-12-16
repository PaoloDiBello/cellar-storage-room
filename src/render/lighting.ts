import * as THREE from 'three';
import type { Derived } from '../types';

export interface Lighting {
  place(d: Derived): void;
  dispose(): void;
}

export function createLighting(scene: THREE.Scene): Lighting {
  /* The environment supplies most of the fill; the hemisphere just keeps the
     shadowed faces from going cold. */
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x8a8782, 0.5);
  scene.add(hemisphere);

  const key = new THREE.DirectionalLight(0xfffcf6, 1.25);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3;
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 16;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  key.position.set(3.4, 5.2, -2.2);
  scene.add(key);

  const target = new THREE.Object3D();
  scene.add(target);
  key.target = target;

  const spots = [0, 1, 2].map(() => {
    const light = new THREE.PointLight(0xfff7ea, 2.5, 4.4, 2);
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
          /* Hung below the board like the cone of a real recessed downlight, far
             enough down that it washes the room rather than burning the ceiling. */
          light.position.set(width / 2, band.underside - 0.42, band.centre);
          light.intensity = 2.5;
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
