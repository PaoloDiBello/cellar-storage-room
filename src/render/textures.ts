import * as THREE from 'three';
import { makeRng } from '../core/rng';

export interface TextureSet {
  floor: THREE.CanvasTexture;
  /** Very faint roller texture so the painted walls are not flat CG white. */
  wall: THREE.CanvasTexture;
  socket: THREE.CanvasTexture;
  /** Worktop finish running along the canvas (back run). */
  worktopAlong: THREE.CanvasTexture;
  /** Worktop finish rotated across the canvas (left run). */
  worktopAcross: THREE.CanvasTexture;
  /** Wrapped paper label on a chrome worktop leg. */
  legLabel: THREE.CanvasTexture;
  /** Soft contact shadow for a ceiling step: dark at one edge, clear at the other. */
  ceilingShade: THREE.CanvasTexture;
  /** Contact shadow where a board meets a wall: dark at the top, clear below. */
  contactShade: THREE.CanvasTexture;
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
const SEED_WALL = 0x5eed02;
const SEED_TOP_ALONG = 0x570e01;
const SEED_TOP_ACROSS = 0x570e02;
const SEED_LABEL = 0x1abe01;

/**
 * Dark coin-pattern rubber, the floor in the photographs: warm charcoal with a
 * raised stud every 30 mm, each one catching a little light on its shoulder.
 */
function drawFloor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = makeRng(SEED_FLOOR);
  ctx.fillStyle = '#37393b';
  ctx.fillRect(0, 0, w, h);

  /* Broad tonal drift, so the rubber is not one dead flat colour. */
  for (let i = 0; i < 18; i++) {
    const x = rng.next() * w;
    const y = rng.next() * h;
    const r = w * (0.08 + rng.next() * 0.16);
    const drift = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rng.next() > 0.5;
    drift.addColorStop(0, dark ? 'rgba(16,17,18,0.07)' : 'rgba(94,96,98,0.05)');
    drift.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = drift;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* Twelve studs a tile; the material sizes a tile at 360 mm, so the pitch is
     the 30 mm of the reference floor. */
  const studs = 12;
  const step = w / studs;
  const radius = step * 0.36;

  const speckles = Math.round(9000 * ((w * h) / (512 * 512)));
  for (let i = 0; i < speckles; i++) {
    ctx.fillStyle = `rgba(255,255,255,${rng.next() * 0.035})`;
    ctx.fillRect(rng.next() * w, rng.next() * h, 1.4, 1.4);
  }

  for (let row = 0; row * step < h + step; row++) {
    const offsetX = row % 2 ? step / 2 : 0;
    for (let col = -1; col * step < w + step; col++) {
      const cx = col * step + offsetX;
      const cy = row * step;
      const g = ctx.createRadialGradient(
        cx - radius * 0.34,
        cy - radius * 0.38,
        radius * 0.08,
        cx,
        cy,
        radius,
      );
      g.addColorStop(0, '#4d5053');
      g.addColorStop(0.5, '#424548');
      g.addColorStop(0.82, '#373a3d');
      g.addColorStop(1, '#2e3134');
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();

      /* A faint shadow under the stud's far shoulder gives it height. */
      ctx.beginPath();
      ctx.arc(cx + radius * 0.1, cy + radius * 0.16, radius * 0.94, 0.2, Math.PI * 1.15);
      ctx.strokeStyle = 'rgba(14,13,12,0.22)';
      ctx.lineWidth = radius * 0.16;
      ctx.stroke();
    }
  }
}

/** A whisper of roller texture: large soft patches, no visible tile. */
function drawWall(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = makeRng(SEED_WALL);
  ctx.fillStyle = '#f9f8f5';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 60; i++) {
    const x = rng.next() * w;
    const y = rng.next() * h;
    const r = w * (0.05 + rng.next() * 0.22);
    const patch = ctx.createRadialGradient(x, y, 0, x, y, r);
    const light = rng.next() > 0.45;
    patch.addColorStop(0, light ? 'rgba(255,255,252,0.16)' : 'rgba(206,202,193,0.1)');
    patch.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = patch;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* Tiny stipple left by a roller, only visible close up. */
  for (let i = 0; i < 9000; i++) {
    const shade = rng.next() > 0.5 ? 255 : 196;
    ctx.fillStyle = `rgba(${shade},${shade},${shade - 6},${rng.next() * 0.05})`;
    ctx.fillRect(rng.next() * w, rng.next() * h, 1.2, 1.2);
  }
}

/** White paper label, printed in grey, wrapped round a leg. */
function drawLegLabel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = makeRng(SEED_LABEL);
  ctx.fillStyle = '#f5f2e9';
  ctx.fillRect(0, 0, w, h);

  /* Slight paper shading at the wraps. */
  const edge = ctx.createLinearGradient(0, 0, w, 0);
  edge.addColorStop(0, 'rgba(84,78,66,0.28)');
  edge.addColorStop(0.06, 'rgba(84,78,66,0)');
  edge.addColorStop(0.94, 'rgba(84,78,66,0)');
  edge.addColorStop(1, 'rgba(84,78,66,0.3)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);

  /* A brand line, then rows of small print. */
  ctx.fillStyle = '#3b3a36';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('TABLE LEG', 18, 32);

  ctx.fillStyle = '#6d6a62';
  for (let row = 0; row < 5; row++) {
    let x = 18;
    const y = 50 + row * 13;
    const lines = 2 + Math.floor(rng.next() * 4);
    for (let i = 0; i < lines; i++) {
      const len = 12 + rng.next() * 34;
      ctx.fillRect(x, y, len, 3);
      x += len + 6;
    }
  }

  /* A barcode-ish block, the kind of thing on the real wrapping. */
  ctx.fillStyle = '#4a4842';
  let bx = w - 88;
  for (let i = 0; i < 18; i++) {
    const bar = 1 + Math.floor(rng.next() * 3);
    ctx.fillRect(bx, 62, bar, 44);
    bx += bar + 2;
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

/** A wrapping value-noise lattice, sampled bilinearly with a smooth step. */
function noiseLattice(size: number, rng: ReturnType<typeof makeRng>): Float32Array {
  const lattice = new Float32Array(size * size);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rng.next();
  return lattice;
}

function sampleLattice(lattice: Float32Array, size: number, x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = x - xi;
  const ty = y - yi;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const x0 = ((xi % size) + size) % size;
  const y0 = ((yi % size) + size) % size;
  const x1 = (x0 + 1) % size;
  const y1 = (y0 + 1) % size;
  const a = lattice[y0 * size + x0] ?? 0;
  const b = lattice[y0 * size + x1] ?? 0;
  const c = lattice[y1 * size + x0] ?? 0;
  const d = lattice[y1 * size + x1] ?? 0;
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

/** Fractal value noise, five octaves, normalised to 0–1. */
function fbm(lattice: Float32Array, size: number, x: number, y: number): number {
  let sum = 0;
  let norm = 0;
  let amp = 0.5;
  let freq = 1;
  for (let octave = 0; octave < 5; octave++) {
    sum += sampleLattice(lattice, size, x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/**
 * The background of the stone: fractal grey cloud, and a ridged pass that
 * leaves fine organic veins all over the slab. It is drawn at half resolution
 * and scaled up, which keeps it soft and cheap.
 */
function drawMarbleMottle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rng: ReturnType<typeof makeRng>,
): void {
  const mottle = document.createElement('canvas');
  mottle.width = Math.max(1, Math.round(w / 4));
  mottle.height = Math.max(1, Math.round(h / 4));
  const mctx = mottle.getContext('2d');
  if (!mctx) return;

  const cloudLattice = noiseLattice(16, rng);
  const veinLattice = noiseLattice(16, rng);
  const poolLattice = noiseLattice(16, rng);
  const image = mctx.createImageData(mottle.width, mottle.height);
  const data = image.data;

  for (let y = 0; y < mottle.height; y++) {
    for (let x = 0; x < mottle.width; x++) {
      const u = (x / mottle.width) * 5;
      const v = (y / mottle.height) * 5;
      const cloud = fbm(cloudLattice, 16, u, v);
      const pool = fbm(poolLattice, 16, u * 0.55, v * 0.55);
      const ridge = 1 - Math.abs(2 * fbm(veinLattice, 16, u * 1.6, v * 1.6) - 1);
      const vein = Math.pow(ridge, 12);
      const field = Math.max(0, cloud - 0.44) * 0.62 + Math.max(0, pool - 0.5) * 0.55;
      const alpha = Math.min(0.62, field + vein * 0.55);
      const index = (y * mottle.width + x) * 4;
      data[index] = 130;
      data[index + 1] = 136;
      data[index + 2] = 139;
      data[index + 3] = Math.round(alpha * 255);
    }
  }
  mctx.putImageData(image, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mottle, 0, 0, w, h);
  ctx.restore();
}

function drawWorktop(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rng = makeRng(seed);

  const ground = ctx.createLinearGradient(0, 0, w, h);
  ground.addColorStop(0, '#faf9f5');
  ground.addColorStop(0.3, '#f7f6f1');
  ground.addColorStop(0.62, '#f9f8f4');
  ground.addColorStop(1, '#f3f2ed');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);

  drawMarbleMottle(ctx, w, h, rng);

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  /* Soft grey fields: the stone is cloudy, not a flat white. */
  for (let i = 0; i < 46; i++) {
    const x = rng.next() * w;
    const y = rng.next() * h;
    const r = 70 + rng.next() * 330;
    const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, `rgba(126,133,136,${0.05 + rng.next() * 0.12})`);
    cloud.addColorStop(0.55, `rgba(140,146,149,${0.03 + rng.next() * 0.06})`);
    cloud.addColorStop(1, 'rgba(150,155,157,0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tracePath = (points: ReadonlyArray<readonly [number, number]>): void => {
    ctx.beginPath();
    points.forEach(([px, py], index) => (index === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  };

  /* A crack is drawn three times: a wide pale halo, a grey body, a dark core.
     Each step kinks sharply, so the line reads as a broken mineral seam rather
     than a smooth stroke. */
  const strokeCrack = (points: ReadonlyArray<readonly [number, number]>, weight: number): void => {
    if (points.length < 2) return;
    tracePath(points);
    ctx.strokeStyle = `rgba(146,152,154,${0.08 + rng.next() * 0.07})`;
    ctx.lineWidth = weight * 6.5;
    ctx.stroke();
    tracePath(points);
    ctx.strokeStyle = `rgba(124,131,134,${0.2 + rng.next() * 0.14})`;
    ctx.lineWidth = Math.max(1.1, weight * 2.1);
    ctx.stroke();
    tracePath(points);
    ctx.strokeStyle = `rgba(70,77,81,${0.2 + rng.next() * 0.17})`;
    ctx.lineWidth = Math.max(0.8, weight * 0.75);
    ctx.stroke();
  };

  /* One seam wanders for `length` pixels, pinching out and resuming now and
     then, and throws off short branches. */
  const crack = (
    x0: number,
    y0: number,
    heading: number,
    length: number,
    weight: number,
    depth: number,
  ): void => {
    let angle = heading;
    let x = x0;
    let y = y0;
    let travelled = 0;
    let run = 22 + rng.next() * 48;
    let points: Array<[number, number]> = [[x, y]];
    const anchors: Array<[number, number]> = [];
    while (travelled < length) {
      angle += (rng.next() - 0.5) * 0.92;
      angle += (heading - angle) * 0.14;
      x += Math.cos(angle) * run;
      y += Math.sin(angle) * run;
      travelled += run;
      points.push([x, y]);
      if (points.length > 2 && rng.next() < 0.09) {
        strokeCrack(points, weight);
        anchors.push([x, y]);
        x += Math.cos(angle + (rng.next() - 0.5) * 1.4) * (8 + rng.next() * 26);
        y += Math.sin(angle + (rng.next() - 0.5) * 1.4) * (8 + rng.next() * 26);
        points = [[x, y]];
      }
      run = 18 + rng.next() * 44;
    }
    if (points.length > 1) strokeCrack(points, weight);
    anchors.push([x0, y0], [x, y]);

    if (depth > 0) {
      const branches = 1 + Math.floor(rng.next() * 2);
      for (let b = 0; b < branches; b++) {
        const anchor = anchors[Math.floor(rng.next() * anchors.length)];
        if (!anchor) continue;
        const side = rng.next() > 0.5 ? 1 : -1;
        crack(
          anchor[0],
          anchor[1],
          heading + side * (0.55 + rng.next() * 0.75),
          45 + rng.next() * 170,
          weight * 0.62,
          depth - 1,
        );
      }
    }
  };

  /* A jagged grey island with a cracked edge, doubled so the centre is denser
     than its halo — the cloudy "dirty" patches of the laminate close-ups. */
  const patch = (cx: number, cy: number, rx: number, ry: number, weight: number): void => {
    const verts = 11 + Math.floor(rng.next() * 5);
    const rot = (rng.next() - 0.5) * 1.1;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const ring = (scale: number): Array<[number, number]> => {
      const out: Array<[number, number]> = [];
      for (let i = 0; i < verts; i++) {
        const t = (i / verts) * Math.PI * 2 + (rng.next() - 0.5) * 0.22;
        const wobble = scale * (0.58 + rng.next() * 0.62);
        const px = Math.cos(t) * rx * wobble;
        const py = Math.sin(t) * ry * wobble;
        out.push([cx + px * cos - py * sin, cy + px * sin + py * cos]);
      }
      return out;
    };

    const outer = ring(1);
    const inner = ring(0.64);
    tracePath(outer);
    ctx.closePath();
    ctx.fillStyle = `rgba(148,154,157,${0.13 + rng.next() * 0.1})`;
    ctx.fill();
    tracePath(inner);
    ctx.closePath();
    ctx.fillStyle = `rgba(120,127,131,${0.12 + rng.next() * 0.11})`;
    ctx.fill();

    /* Broken contour: light the outline in runs so gaps read as more fracture. */
    for (let i = 0; i < outer.length; i++) {
      if (rng.next() < 0.22) continue;
      const a = outer[i];
      const b = outer[(i + 1) % outer.length];
      if (!a || !b) continue;
      strokeCrack([a, b], weight * (0.55 + rng.next() * 0.45));
    }

    /* Two or three inner wrinkles. */
    const wrinkles = 2 + Math.floor(rng.next() * 2);
    for (let i = 0; i < wrinkles; i++) {
      const t = rng.next() * Math.PI * 2;
      const r = 0.15 + rng.next() * 0.4;
      crack(
        cx + Math.cos(t) * rx * r,
        cy + Math.sin(t) * ry * r,
        rng.next() * Math.PI * 2,
        28 + rng.next() * 90,
        weight * 0.55,
        0,
      );
    }
  };

  /* Patches first, then the seams that cross them. */
  for (let i = 0; i < 20; i++) {
    const rx = 32 + rng.next() * 160;
    const ry = 16 + rng.next() * Math.min(84, rx * 0.7);
    patch(rng.next() * w, rng.next() * h, rx, ry, 0.7 + rng.next() * 0.9);
  }

  /* A few long fractures wander along the board and break often; a steeper
     set crosses them so the pattern never reads as parallel strokes. */
  for (let i = 0; i < 4; i++) {
    crack(
      -30 - rng.next() * 70,
      (i + 0.2 + rng.next() * 0.6) * (h / 4),
      (rng.next() - 0.5) * 0.58,
      420 + rng.next() * 720,
      0.9 + rng.next() * 1.5,
      1,
    );
  }
  for (let i = 0; i < 4; i++) {
    const steep = (rng.next() > 0.5 ? 1 : -1) * (0.68 + rng.next() * 0.72);
    crack(
      (0.08 + rng.next() * 0.84) * w,
      (0.1 + rng.next() * 0.8) * h,
      steep,
      200 + rng.next() * 420,
      0.8 + rng.next() * 1.1,
      1,
    );
  }
  /* Shorter stray seams fill the white fields between the islands. */
  for (let i = 0; i < 14; i++) {
    crack(
      rng.next() * w,
      rng.next() * h,
      rng.next() * Math.PI * 2,
      40 + rng.next() * 150,
      0.5 + rng.next() * 0.8,
      0,
    );
  }

  /* Hairline crackle keeps the surface from looking vector-clean up close. */
  for (let i = 0; i < 100; i++) {
    let x = rng.next() * w;
    let y = rng.next() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 3; step++) {
      x += (rng.next() - 0.5) * 30;
      y += (rng.next() - 0.5) * 14;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(126,132,136,${0.025 + rng.next() * 0.05})`;
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }

  /* Fine grey specks. */
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(118,124,128,${rng.next() * 0.05})`;
    ctx.fillRect(rng.next() * w, rng.next() * h, 1.2, 1.2);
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

/** A board's contact shadow on the wall behind it: darkest at the top. */
function drawContactShade(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0.5)');
  g.addColorStop(0.18, 'rgba(0,0,0,0.28)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function createTextures(): TextureSet {
  const floor = canvasTexture(1024, 1024, drawFloor);
  floor.anisotropy = 16;
  const wall = canvasTexture(512, 512, drawWall);
  wall.repeat.set(3, 2);
  const socket = canvasTexture(512, 300, drawSocket);
  const legLabel = canvasTexture(256, 128, drawLegLabel);
  legLabel.wrapS = THREE.ClampToEdgeWrapping;
  legLabel.wrapT = THREE.ClampToEdgeWrapping;

  const worktopAlong = canvasTexture(2048, 512, (ctx, w, h) =>
    drawWorktop(ctx, w, h, SEED_TOP_ALONG),
  );
  worktopAlong.repeat.set(1.4, 1);
  worktopAlong.anisotropy = 16;

  const worktopAcross = canvasTexture(2048, 512, (ctx, w, h) =>
    drawWorktop(ctx, w, h, SEED_TOP_ACROSS),
  );
  worktopAcross.repeat.set(1, 1.6);
  worktopAcross.rotation = Math.PI / 2;
  worktopAcross.center.set(0.5, 0.5);
  worktopAcross.anisotropy = 16;

  const spotHalo = canvasTexture(128, 128, drawSpotHalo);
  spotHalo.wrapS = THREE.ClampToEdgeWrapping;
  spotHalo.wrapT = THREE.ClampToEdgeWrapping;

  const ceilingShade = canvasTexture(8, 64, drawCeilingShade);
  ceilingShade.wrapS = THREE.ClampToEdgeWrapping;
  ceilingShade.wrapT = THREE.ClampToEdgeWrapping;

  const contactShade = canvasTexture(8, 64, drawContactShade);
  contactShade.wrapS = THREE.ClampToEdgeWrapping;
  contactShade.wrapT = THREE.ClampToEdgeWrapping;

  return {
    floor,
    wall,
    socket,
    worktopAlong,
    worktopAcross,
    legLabel,
    ceilingShade,
    contactShade,
    spotHalo,
    dispose() {
      for (const texture of [
        floor,
        wall,
        socket,
        worktopAlong,
        worktopAcross,
        legLabel,
        ceilingShade,
        contactShade,
        spotHalo,
      ]) {
        texture.dispose();
      }
    },
  };
}
