import * as THREE from 'three';
import { makeRng } from '../core/rng';

export interface TextureSet {
  floor: THREE.CanvasTexture;
  socket: THREE.CanvasTexture;
  /** Worktop finish running along the canvas (back run). */
  worktopAlong: THREE.CanvasTexture;
  /** Worktop finish rotated across the canvas (left run). */
  worktopAcross: THREE.CanvasTexture;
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

/* Deterministic seeds: the floor and the worktop must look the same on every load. */
const SEED_FLOOR = 0x5eed01;
const SEED_TOP_ALONG = 0x570e01;
const SEED_TOP_ACROSS = 0x570e02;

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

/** White UK double socket faceplate. */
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

/**
 * The worktop: white marble-effect laminate, which is the finish the built top
 * has. A warm white ground, soft grey clouds, then branching grey veins with a
 * darker core and a thin halo — stone rather than a painted pattern. One
 * function, one seed per run, so the two boards differ and neither changes
 * between loads.
 */
function drawWorktop(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = makeRng(seed);

  const ground = ctx.createLinearGradient(0, 0, 0, h);
  ground.addColorStop(0, '#f3f1eb');
  ground.addColorStop(0.42, '#faf8f3');
  ground.addColorStop(0.72, '#f4f2ec');
  ground.addColorStop(1, '#eeece5');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  /* Soft grey fields: the stone is cloudy, not a flat white. */
  for (let i = 0; i < 26; i++) {
    const x = rng.next() * w;
    const y = rng.next() * h;
    const r = 30 + rng.next() * 130;
    const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, `rgba(150,155,158,${0.04 + rng.next() * 0.08})`);
    cloud.addColorStop(1, 'rgba(150,155,158,0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /* Broad drifts, then the veins themselves. */
  for (let d = 0; d < 4; d++) {
    ctx.beginPath();
    let dx = -20;
    let dy = (0.15 + d * 0.23) * h;
    ctx.moveTo(dx, dy);
    while (dx < w + 20) {
      dx += 40 + rng.next() * 70;
      dy += (rng.next() - 0.5) * 30;
      ctx.lineTo(dx, dy);
    }
    ctx.strokeStyle = `rgba(142,148,152,${0.08 + rng.next() * 0.07})`;
    ctx.lineWidth = 20 + rng.next() * 24;
    ctx.stroke();
  }

  /* The real laminate is a busy Carrara: many fine veins, not a few broad
     ones. Twenty veins over the 1.5 m run puts them about 75 mm apart. */
  for (let v = 0; v < 22; v++) {
    const points: Array<[number, number]> = [];
    let x = -24;
    let y = (v + 0.5 + (rng.next() - 0.5) * 0.75) * (h / 22);
    points.push([x, y]);
    while (x < w + 24) {
      x += 16 + rng.next() * 30;
      y += (rng.next() - 0.5) * 22 + Math.sin(x * 0.011 + v * 1.9) * 5;
      points.push([x, y]);
    }
    const trace = (weight: number): void => {
      ctx.beginPath();
      points.forEach(([px, py], index) => (index === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.lineWidth = weight;
      ctx.stroke();
    };
    const width = 0.7 + rng.next() * 2.2;

    /* A soft grey halo, a grey body, then a thin darker core. */
    ctx.strokeStyle = `rgba(146,151,154,${0.1 + rng.next() * 0.1})`;
    trace(width * 4.2);
    ctx.strokeStyle = `rgba(124,130,134,${0.2 + rng.next() * 0.18})`;
    trace(width);
    ctx.strokeStyle = `rgba(74,80,84,${0.16 + rng.next() * 0.16})`;
    trace(Math.max(0.6, width * 0.34));

    /* Offshoots, so the veins branch the way the pattern does. */
    for (let b = 0; b < 3; b++) {
      const start = points[Math.floor(rng.next() * points.length)] ?? [0, 0];
      let bx = start[0];
      let by = start[1];
      ctx.beginPath();
      ctx.moveTo(bx, by);
      for (let step = 0; step < 4; step++) {
        bx += 8 + rng.next() * 22;
        by += (rng.next() - 0.5) * 30;
        ctx.lineTo(bx, by);
      }
      ctx.strokeStyle = `rgba(118,124,128,${0.12 + rng.next() * 0.12})`;
      ctx.lineWidth = Math.max(0.7, width * 0.4);
      ctx.stroke();
    }
  }

  /* Fine grey specks and hairline crackle keep the surface from looking
     vector-clean up close, the way the printed pattern does. */
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(118,124,128,${rng.next() * 0.06})`;
    ctx.fillRect(rng.next() * w, rng.next() * h, 1.1, 1.1);
  }
  for (let i = 0; i < 26; i++) {
    let x = rng.next() * w;
    let y = rng.next() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 3; step++) {
      x += (rng.next() - 0.5) * 22;
      y += (rng.next() - 0.5) * 10;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(126,132,136,${0.05 + rng.next() * 0.07})`;
    ctx.lineWidth = 0.5;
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
  const worktopAlong = canvasTexture(1024, 256, (ctx, w, h) =>
    drawWorktop(ctx, w, h, SEED_TOP_ALONG),
  );
  worktopAlong.repeat.set(2, 1);

  const worktopAcross = canvasTexture(1024, 256, (ctx, w, h) =>
    drawWorktop(ctx, w, h, SEED_TOP_ACROSS),
  );
  worktopAcross.repeat.set(1, 3);
  worktopAcross.rotation = Math.PI / 2;
  worktopAcross.center.set(0.5, 0.5);

  const spotHalo = canvasTexture(128, 128, drawSpotHalo);
  spotHalo.wrapS = THREE.ClampToEdgeWrapping;
  spotHalo.wrapT = THREE.ClampToEdgeWrapping;

  const ceilingShade = canvasTexture(8, 64, drawCeilingShade);
  ceilingShade.wrapS = THREE.ClampToEdgeWrapping;
  ceilingShade.wrapT = THREE.ClampToEdgeWrapping;

  return {
    floor,
    socket,
    worktopAlong,
    worktopAcross,
    ceilingShade,
    spotHalo,
    dispose() {
      for (const texture of [floor, socket, worktopAlong, worktopAcross, ceilingShade, spotHalo]) {
        texture.dispose();
      }
    },
  };
}
