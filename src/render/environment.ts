import * as THREE from 'three';

/**
 * A tiny procedural "photo studio" of the room itself, prefiltered for image
 * based lighting. Standard materials need something to reflect: without it,
 * polished chrome goes flat grey and marble looks like printed paper.
 *
 * The strip is laid out like the room — warm white ceiling with downlight
 * pools, paper-white walls, a dark studded floor — so the reflections read as
 * this room rather than as a generic sky.
 */
export interface RoomEnvironment {
  texture: THREE.Texture;
  dispose(): void;
}

function drawEquirect(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  /* Ceiling, wall and floor bands, blended so nothing reflects as a hard line. */
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#ffffff');
  sky.addColorStop(0.18, '#fdfcf9');
  sky.addColorStop(0.32, '#f8f7f4');
  sky.addColorStop(0.5, '#f2f1ee');
  sky.addColorStop(0.58, '#e0dedb');
  sky.addColorStop(0.62, '#5e5c59');
  sky.addColorStop(0.7, '#363533');
  sky.addColorStop(1, '#222120');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  /* Downlight pools on the ceiling: bright warm ellipses near the top edge. */
  for (let i = 0; i < 3; i++) {
    const cx = w * (0.14 + i * 0.34);
    const cy = h * 0.07;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.13);
    glow.addColorStop(0, 'rgba(255, 253, 245, 1)');
    glow.addColorStop(0.25, 'rgba(255, 249, 236, 0.9)');
    glow.addColorStop(0.6, 'rgba(255, 245, 228, 0.35)');
    glow.addColorStop(1, 'rgba(255, 242, 222, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h * 0.35);
  }

  /* A soft warm bounce off the worktop, just above the floor line. */
  const bounce = ctx.createLinearGradient(0, h * 0.48, 0, h * 0.62);
  bounce.addColorStop(0, 'rgba(255, 250, 240, 0.55)');
  bounce.addColorStop(1, 'rgba(255, 250, 240, 0)');
  ctx.fillStyle = bounce;
  ctx.fillRect(0, h * 0.48, w, h * 0.16);
}

export function createRoomEnvironment(renderer: THREE.WebGLRenderer): RoomEnvironment {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is unavailable');
  drawEquirect(ctx, canvas.width, canvas.height);

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromEquirectangular(equirect);
  pmrem.dispose();
  equirect.dispose();

  return {
    texture: target.texture,
    dispose() {
      target.dispose();
    },
  };
}
