import * as THREE from 'three';
import { makeRng } from '../core/rng';

export interface TextureSet {
  floor: THREE.CanvasTexture;
  socket: THREE.CanvasTexture;
  /** Oak grain running along the canvas (back run). */
  oakAlong: THREE.CanvasTexture;
  /** Oak grain rotated across the canvas (left run). */
  oakAcross: THREE.CanvasTexture;
  /** Soft contact shadow for a ceiling step: dark at one edge, clear at the other. */
  ceilingShade: THREE.CanvasTexture;
  /** Warm halo spilling out of a recessed downlight. */
  spotHalo: THREE.CanvasTexture;
  dispose(): void;
}

function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is unavailable');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/* Deterministic seeds: the floor and oak must look the same on every load. */
const SEED_FLOOR = 0x5eed01;
const SEED_OAK_ALONG = 0x0a4b01;
const SEED_OAK_ACROSS = 0x0a4b02;

function drawFloor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = makeRng(SEED_FLOOR);
  ctx.fillStyle = '#2b2f33';
  ctx.fillRect(0, 0, w, h);

  /* Eight studs per tile. The tile's physical size is set by the material, so
     the studs stay round however the room is proportioned. */
  const studs = 8;
  const step = w / studs;
  const radius = step * 0.3;

  const speckles = Math.round(5000 * ((w * h) / (256 * 256)));
  for (let i = 0; i < speckles; i++) {
    ctx.fillStyle = `rgba(255,255,255,${rng.next() * 0.05})`;
    ctx.fillRect(rng.next() * w, rng.next() * h, 1.6, 1.6);
  }

  for (let y = -step; y < h + step; y += step) {
    for (let x = -step; x < w + step; x += step) {
      const offsetX = Math.round(y / step) % 2 ? step / 2 : 0;
      const cx = x + offsetX;
      const cy = y;
      const g = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.35, 1, cx, cy, radius);
      g.addColorStop(0, '#3f4448');
      g.addColorStop(0.7, '#2f3337');
      g.addColorStop(1, '#25282b');
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
    }
  }
}

/** White UK double socket faceplate, used as the photo's scale reference. */
function drawSocket(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#c6c2b9';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e9e6e0';
  ctx.beginPath();
  ctx.roundRect(5, 5, w - 10, h - 10, 16);
  ctx.fill();

  for (const gx of [30, 270]) {
    ctx.fillStyle = '#f7f5f1';
    ctx.strokeStyle = '#9d9a92';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(gx, 40, 212, 220, 12);
    ctx.fill();
    ctx.stroke();

    /* earth pin on top, live + neutral below */
    ctx.fillStyle = '#14181c';
    ctx.beginPath();
    ctx.roundRect(gx + 80, 62, 52, 20, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(gx + 58, 106, 24, 68, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(gx + 130, 106, 24, 68, 6);
    ctx.fill();

    /* rocker switch */
    ctx.fillStyle = '#e3e1db';
    ctx.strokeStyle = '#a9a69e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(gx + 56, 188, 100, 56, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c6c3bb';
    ctx.beginPath();
    ctx.roundRect(gx + 56, 188, 100, 12, 6);
    ctx.fill();
  }
}

function drawOak(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = makeRng(seed);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c9a575');
  g.addColorStop(0.3, '#d8b789');
  g.addColorStop(0.55, '#c69f6f');
  g.addColorStop(0.8, '#d2ac7d');
  g.addColorStop(1, '#c19a6b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 120; i++) {
    const y = rng.next() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 24) {
      ctx.lineTo(x, y + Math.sin(x * 0.012 + i * 1.7) * 2.2 + (rng.next() - 0.5) * 1.6);
    }
    ctx.strokeStyle = `rgba(${95 + rng.next() * 45},${62 + rng.next() * 30},${28 + rng.next() * 22},${0.04 + rng.next() * 0.1})`;
    ctx.lineWidth = 0.5 + rng.next() * 2.4;
    ctx.stroke();
  }

  for (let k = 0; k < 4; k++) {
    const x = rng.next() * w;
    const y = rng.next() * h;
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + rng.next() * 10, 2.2 + rng.next() * 3, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(96,64,32,.20)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

/**
 * A step in the ceiling reads by the shadow it throws, not by a painted line:
 * a soft gradient that is darkest at the step and clears within ~15 cm.
 */
function drawCeilingShade(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.35, 'rgba(0,0,0,0.06)');
  g.addColorStop(0.7, 'rgba(0,0,0,0.2)');
  g.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Soft round glow, brightest at the centre — the halo round a downlight. */
function drawSpotHalo(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const r = w / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,244,220,0.85)');
  g.addColorStop(0.18, 'rgba(255,241,212,0.55)');
  g.addColorStop(0.45, 'rgba(255,238,206,0.18)');
  g.addColorStop(1, 'rgba(255,236,200,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function createTextures(): TextureSet {
  const floor = canvasTexture(512, 512, drawFloor);
  floor.anisotropy = 16;
  const socket = canvasTexture(512, 300, drawSocket);
  const oakAlong = canvasTexture(1024, 256, (ctx, w, h) => drawOak(ctx, w, h, SEED_OAK_ALONG));
  oakAlong.repeat.set(2, 1);

  const oakAcross = canvasTexture(1024, 256, (ctx, w, h) => drawOak(ctx, w, h, SEED_OAK_ACROSS));
  oakAcross.repeat.set(1, 3);
  oakAcross.rotation = Math.PI / 2;
  oakAcross.center.set(0.5, 0.5);

  const spotHalo = canvasTexture(128, 128, drawSpotHalo);
  spotHalo.wrapS = THREE.ClampToEdgeWrapping;
  spotHalo.wrapT = THREE.ClampToEdgeWrapping;

  const ceilingShade = canvasTexture(8, 64, drawCeilingShade);
  ceilingShade.wrapS = THREE.ClampToEdgeWrapping;
  ceilingShade.wrapT = THREE.ClampToEdgeWrapping;

  return {
    floor,
    socket,
    oakAlong,
    oakAcross,
    ceilingShade,
    spotHalo,
    dispose() {
      for (const texture of [floor, socket, oakAlong, oakAcross, ceilingShade, spotHalo]) {
        texture.dispose();
      }
    },
  };
}
