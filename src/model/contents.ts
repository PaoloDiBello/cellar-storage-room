import * as THREE from 'three';
import type { BuildContext } from './helpers';
import type { Materials } from '../render/materials';
import { box, put, shadowOn } from './helpers';

export interface ContentsParts {
  group: THREE.Group;
  /** Items that would occlude the left-wall elevation. */
  rightWallItems: THREE.Group;
}

/** Lid colours the reference shelves show: mostly frosted, one dark grey. */
const BOX_LID = 0x4a4f55;
const FROST_LID = 0xe8e6e0;
const WHITE_LID = 0xe6e4df;

interface TubSize {
  w: number;
  h: number;
  dep: number;
}

/** Everything a lidded storage tub needs; see `storageBox`. */
interface TubOptions extends TubSize {
  x: number;
  z: number;
  /** Height of the tub's base — tubs on shelves sit on the shelf, not the floor. */
  base?: number;
  /** Bundles that show through a clear tub. Omit for a solid tub. */
  tones?: readonly number[];
  lid: number;
}

/** The stuff visible through a clear tub, stacked as two opaque bundles. */
function addBundles(
  item: THREE.Group,
  { w, h, dep }: TubSize,
  tones: readonly number[],
  mats: Materials,
): void {
  let y = 0.03;
  tones.forEach((tone, index) => {
    const bundleHeight = h * (index === 0 ? 0.4 : 0.26);
    const bundle = box(w * 0.58, bundleHeight, dep * 0.5, mats.crate(tone));
    bundle.position.set(index % 2 ? w * 0.09 : -w * 0.09, y + bundleHeight / 2, 0);
    item.add(bundle);
    y += bundleHeight + 0.02;
  });
}

/** Lid, its moulded ribs, and the red sticker the dark one wears. */
function addLid(
  item: THREE.Group,
  { w, h, dep }: TubSize,
  lidColor: number,
  mats: Materials,
): void {
  const lid = box(w + 0.014, 0.028, dep + 0.014, mats.crate(lidColor));
  lid.position.y = h + 0.014;
  item.add(lid);

  const ribColor = new THREE.Color(lidColor).multiplyScalar(0.92).getHex();
  for (let i = 0; i < 4; i++) {
    const rib = box(w * 0.84, 0.005, 0.014, mats.crate(ribColor));
    rib.position.set(0, h + 0.031, (i - 1.5) * dep * 0.2);
    item.add(rib);
  }

  if (lidColor === BOX_LID) {
    const sticker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.002, 20),
      mats.crate(0xb02a22),
    );
    sticker.position.set(w * 0.2, h + 0.029, 0);
    item.add(sticker);
  }
}

export function buildContents({ spec, d, mats }: BuildContext): ContentsParts {
  const { width: W, length: L } = spec;
  const height = d.worktop.height;
  const depth = d.worktop.depth;
  const group = new THREE.Group();
  const rightWallItems = new THREE.Group();
  group.add(rightWallItems);

  /* -- clear storage boxes -------------------------------------------- */
  /* A lidded tub: clear with contents showing, or solid white. */
  const storageBox = (options: TubOptions): void => {
    const { w, h, dep, x, z, base = 0, tones } = options;
    const item = new THREE.Group();

    const shell = box(w, h, dep, tones ? mats.clearBox : mats.tub);
    shell.position.y = h / 2;
    item.add(shell);

    /* The reference tubs are read by their white rim as much as their sides. */
    const rim = box(w + 0.01, 0.02, dep + 0.01, mats.tub);
    rim.position.y = h - 0.01;
    item.add(rim);

    if (tones) addBundles(item, options, tones, mats);
    addLid(item, options, options.lid, mats);

    item.position.set(x, base, z);
    item.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && mesh !== shell) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    group.add(item);
  };

  const { heights, z0: lz0, z1: lz1 } = d.shelves;
  /* A shelf's top surface is exactly its nominal height. */
  const shelfTop = (h: number): number => h;

  const lower = heights[0];
  if (lower !== undefined) {
    const base = shelfTop(lower);
    storageBox({
      w: 0.3,
      h: 0.3,
      dep: 0.46,
      x: W - 0.16,
      z: Math.min(lz0 + 0.55, lz1 - 0.4),
      base,
      tones: [0x2f6fa8, 0xd8b24a],
      lid: FROST_LID,
    });
    storageBox({
      w: 0.3,
      h: 0.28,
      dep: 0.4,
      x: W - 0.16,
      z: Math.min(lz0 + 1.45, lz1 - 0.34),
      base,
      lid: WHITE_LID,
    });
    if (lz1 - lz0 > 2.2) {
      storageBox({
        w: 0.3,
        h: 0.3,
        dep: 0.44,
        x: W - 0.16,
        z: lz1 - 0.55,
        base,
        tones: [0x9a4a3f, 0x6f8f5a],
        lid: BOX_LID,
      });
    }
  }

  const upper = heights[1];
  if (upper !== undefined) {
    const base = shelfTop(upper);
    storageBox({ w: 0.28, h: 0.22, dep: 0.36, x: W - 0.15, z: lz0 + 0.9, base, lid: WHITE_LID });
    storageBox({
      w: 0.26,
      h: 0.2,
      dep: 0.32,
      x: W - 0.15,
      z: lz0 + 1.5,
      base,
      tones: [0x3f6b9a, 0x8a7a5f],
      lid: FROST_LID,
    });

    /* A carton on the back shelf, where the finished room keeps one. */
    const cartonWidth = Math.min(0.52, W - depth - 0.3);
    const cartonDepth = Math.min(0.3, d.shelves.depth - 0.03);
    if (cartonWidth > 0.2 && cartonDepth > 0.14) {
      const carton = box(cartonWidth, 0.24, cartonDepth, mats.card);
      put(carton, Math.max(0.27, (W - depth) / 2), base + 0.12, L - cartonDepth / 2 - 0.02, group);
      shadowOn(carton);
    }
  }

  /* 80-litre clear boxes under the worktop, one at each end */
  storageBox({
    w: 0.52,
    h: 0.4,
    dep: 0.42,
    x: W - 0.28,
    z: d.worktop.startZ + 0.3,
    tones: [0x2f6fa8, 0xd8b24a],
    lid: FROST_LID,
  });
  if (L - depth > d.worktop.startZ + 1.0) {
    /* A stack of Really Useful boxes at the far end, three high with lids. */
    for (let level = 0; level < 3; level++) {
      storageBox({
        w: 0.5,
        h: 0.23,
        dep: 0.36,
        x: W - 0.29,
        z: L - depth - 0.24,
        base: level * 0.262,
        /* Clear boxes: the contents show through at every level. */
        tones:
          level === 1
            ? [0x2f6fa8, 0xd8b24a]
            : level === 0
              ? [0x7a8b4a, 0x9a4a3f]
              : [0x3f6b9a, 0x8a7a5f],
        lid: level === 1 ? FROST_LID : WHITE_LID,
      });
    }
  }

  /* stool in the knee space */
  const stool = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.032, 32), mats.wood);
  seat.position.y = 0.45;
  stool.add(seat);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.45, 8), mats.dark);
    leg.position.set(Math.cos(angle) * 0.11, 0.225, Math.sin(angle) * 0.11);
    leg.rotation.z = Math.cos(angle) * 0.09;
    leg.rotation.x = -Math.sin(angle) * 0.09;
    stool.add(leg);
  }
  /* the back return's knee space keeps the seat out of the bucket row */
  stool.position.set(0.45, 0, L - depth / 2);
  shadowOn(stool);
  group.add(stool);

  /* toolbox on the worktop */
  const toolboxZ = Math.min(1.15, L - 0.9);
  const toolbox = box(0.36, 0.15, 0.2, mats.dark);
  put(toolbox, W - 0.3, height + 0.075, toolboxZ, group);
  put(box(0.16, 0.022, 0.03, mats.steel), W - 0.3, height + 0.16, toolboxZ, group);
  shadowOn(toolbox);

  /* -- orange trug and yellow crate on the back return ---------------- */
  const trug = new THREE.Group();
  const trugTop = 0.235;
  const trugBottom = 0.17;
  const trugHeight = 0.3;
  const trugShell = new THREE.Mesh(
    new THREE.CylinderGeometry(trugTop, trugBottom, trugHeight, 28, 1, true),
    mats.orange,
  );
  trugShell.position.y = trugHeight / 2;
  trug.add(trugShell);

  const trugFloor = new THREE.Mesh(new THREE.CircleGeometry(trugBottom, 28), mats.orange);
  trugFloor.rotation.x = -Math.PI / 2;
  trugFloor.position.y = 0.004;
  trug.add(trugFloor);

  const trugRim = new THREE.Mesh(new THREE.TorusGeometry(trugTop, 0.012, 8, 28), mats.orange);
  trugRim.rotation.x = Math.PI / 2;
  trugRim.position.y = trugHeight;
  trug.add(trugRim);

  /* Two loop handles over the rim, which is what makes it a trug. */
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.058, 0.012, 8, 16, Math.PI),
      mats.orange,
    );
    handle.position.set(side * (trugTop - 0.012), trugHeight, 0);
    trug.add(handle);
  }
  trug.position.set(0.55, height, L - 0.35);
  shadowOn(trug);
  group.add(trug);

  const crate = new THREE.Group();
  put(box(0.3, 0.2, 0.22, mats.yellow), 0, 0.1, 0, crate);
  put(box(0.31, 0.025, 0.23, mats.crate(0xe0a512)), 0, 0.213, 0, crate);
  put(box(0.06, 0.03, 0.006, mats.dark), 0, 0.18, 0.113, crate);
  crate.position.set(1.12, height, L - 0.32);
  shadowOn(crate);
  group.add(crate);

  /* -- buckets stowed under the worktop ------------------------------- */
  /* Open-topped builders' buckets: you see the inside. */
  const openBucket = (
    topR: number,
    bottomR: number,
    h: number,
    mat: THREE.Material,
    x: number,
    z: number,
  ): void => {
    const item = new THREE.Group();

    const wall = new THREE.Mesh(new THREE.CylinderGeometry(topR, bottomR, h, 28, 1, true), mat);
    wall.position.y = h / 2;
    item.add(wall);

    const base = new THREE.Mesh(new THREE.CircleGeometry(bottomR, 28), mat);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.006;
    item.add(base);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(topR, 0.008, 8, 28), mat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = h;
    item.add(rim);

    item.position.set(x, 0, z);
    shadowOn(item);
    group.add(item);
  };

  const buckets = [
    { topR: 0.155, bottomR: 0.12, h: 0.3, mat: mats.orange },
    { topR: 0.15, bottomR: 0.115, h: 0.28, mat: mats.blue },
    { topR: 0.16, bottomR: 0.13, h: 0.3, mat: mats.green },
  ];

  /*
   * The row fills the gap between the two 80-litre tubs: equal gaps, every
   * bucket back against the wall, so the space under the top reads as storage
   * instead of things parked in the walkway.
   */
  const bucketX = W - 0.18;
  const benchFront = L - depth;
  const secondTub = benchFront > d.worktop.startZ + 1.0;
  const rowStart = d.worktop.startZ + 0.59;
  const rowEnd = (secondTub ? benchFront - 0.51 : benchFront) - 0.08;
  const rowWidth = buckets.reduce((sum, b) => sum + b.topR * 2, 0);
  const gap = Math.max(0.02, (rowEnd - rowStart - rowWidth) / (buckets.length + 1));

  let rowZ = rowStart;
  for (const bucket of buckets) {
    const width = bucket.topR * 2;
    const centre = rowZ + gap + width / 2;
    if (centre + width / 2 > rowEnd + 1e-6) break;
    openBucket(bucket.topR, bucket.bottomR, bucket.h, bucket.mat, bucketX, centre);
    /* red spin-wringer basket on the green bucket's rim */
    if (bucket.mat === mats.green) {
      put(box(0.2, 0.07, 0.12, mats.red), bucketX, bucket.h + 0.03, centre - 0.08, group);
    }
    rowZ = centre + width / 2;
  }

  /* mop leaning on the blank wall, between the ladder and the back run */
  const mopX = 0.22;
  const mopZ = 2.42;
  const mop = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.25, 10), mats.green);
  mop.position.set(mopX, 0.63, mopZ);
  mop.rotation.z = 0.14;
  mop.castShadow = true;
  rightWallItems.add(mop);

  const mopHead = box(0.1, 0.06, 0.16, mats.trim);
  put(mopHead, mopX, 0.03, mopZ, rightWallItems);

  /* -- folding airer with washing, flat against the blank wall --------- */
  /*
   * It stands in the run between the open door and the ladder, hugging the
   * blank wall. Any further back and its legs pass through the worktop's
   * return along the back wall, which reads as a black frame cutting the bench.
   */
  const airerZ = 1.34;
  const airerHalf = 0.26;
  const railX = 0.085;
  const railHeight = 1.4;

  if (airerZ + airerHalf < L - depth - 0.05) {
    const footLow = 0.02;
    const footHigh = 0.15;
    const lean = Math.atan((railX - footLow) / railHeight);
    const legLength = Math.hypot(railX - footLow, railHeight);

    for (const side of [-1, 1]) {
      const z = airerZ + side * airerHalf;
      for (const foot of [
        { x: footLow, angle: -lean },
        { x: footHigh, angle: lean },
      ]) {
        const post = box(0.024, legLength, 0.024, mats.dark);
        post.position.set((foot.x + railX) / 2, railHeight / 2, z);
        post.rotation.z = foot.angle;
        rightWallItems.add(post);
      }
    }

    /* the reference airer is a black frame with brown wooden bars */
    for (const y of [0.42, 0.78, railHeight]) {
      const rail = box(0.022, 0.022, airerHalf * 2 + 0.04, mats.wood);
      rail.position.set(railX, y, airerZ);
      rightWallItems.add(rail);
    }

    /* brass ball finials on the ends of the top bar */
    for (const side of [-1, 1]) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), mats.brass);
      ball.position.set(railX, railHeight, airerZ + side * (airerHalf + 0.02));
      ball.castShadow = true;
      rightWallItems.add(ball);
    }

    /*
     * Two things hanging over the top rail. They sit in front of the rail
     * face and between the legs, so no sheet shares a plane with the frame —
     * coplanar thin boxes are what made the cloth flicker.
     */
    for (const piece of [
      { z: airerZ - 0.13, w: 0.22, h: 0.55, mat: mats.cloth },
      { z: airerZ + 0.12, w: 0.18, h: 0.42, mat: mats.trim },
    ]) {
      const sheet = box(0.016, piece.h, piece.w, piece.mat);
      sheet.position.set(railX + 0.026, railHeight - piece.h / 2 - 0.02, piece.z);
      rightWallItems.add(sheet);
    }
  }

  shadowOn(rightWallItems);

  return { group, rightWallItems };
}
