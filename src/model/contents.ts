import * as THREE from 'three';
import type { BuildContext } from './helpers';
import type { Materials } from '../render/materials';
import { box, put, shadowOn } from './helpers';

/** Lid colours the reference boxes show. */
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
  /** Height of the tub's base — stacked tubs sit on the one below. */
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

/** Lid and its moulded ribs. */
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
}

/**
 * The contents the finished room actually holds, and nothing else: the clear
 * Really Useful boxes under the bench, the orange trug and yellow crate on the
 * top, and the lawnmower carton on the back shelf. The clothes airer, mop and
 * buckets an earlier pass added are not in any photograph, so they are gone.
 */
export function buildContents({ spec, d, mats }: BuildContext): THREE.Group {
  const { width: W, length: L } = spec;
  const height = d.worktop.height;
  const depth = d.worktop.depth;
  const group = new THREE.Group();

  /* -- clear storage boxes under the left run ------------------------- */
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

  const startZ = d.worktop.startZ;
  const benchFront = L - depth;

  /* The three-high stack the photographs have just inside the door. */
  for (let level = 0; level < 3; level++) {
    storageBox({
      w: 0.5,
      h: 0.23,
      dep: 0.36,
      x: W - 0.29,
      z: startZ + 0.3,
      base: level * 0.262,
      tones:
        level === 1
          ? [0xc9bfa9, 0x8f9a86]
          : level === 0
            ? [0xd9d2c2, 0xa9a08c]
            : [0xded7c9, 0xb1a793],
      lid: level === 1 ? FROST_LID : WHITE_LID,
    });
  }

  /* The row of 80-litre boxes that runs on beside it, clear with white lids. */
  for (const z of [startZ + 0.85, startZ + 1.45, startZ + 2.05]) {
    if (z + 0.21 > benchFront - 0.05) continue;
    storageBox({
      w: 0.52,
      h: 0.4,
      dep: 0.42,
      x: W - 0.28,
      z,
      tones: [0xe0dacb, 0xb8ad98],
      lid: WHITE_LID,
    });
  }

  /* -- lawnmower carton on the top back shelf -------------------------- */
  const heights = d.shelves.heights;
  const topShelf = heights[heights.length - 1];
  if (topShelf !== undefined) {
    const cartonWidth = Math.min(0.52, W - depth - 0.3);
    const cartonDepth = Math.min(0.3, d.shelves.depth - 0.03);
    if (cartonWidth > 0.2 && cartonDepth > 0.14) {
      const carton = box(cartonWidth, 0.24, cartonDepth, mats.card);
      put(
        carton,
        Math.max(0.27, (W - depth) / 2),
        topShelf + 0.12,
        L - cartonDepth / 2 - 0.02,
        group,
      );
      shadowOn(carton);
    }
  }

  /* -- orange trug and yellow crate on the left run -------------------- */
  /* Both stand short of the mitre, as they do in the photographs. */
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

  /* The tub's lip is a rolled, flat band, not a thin wire. */
  const trugLip = new THREE.Mesh(
    new THREE.CylinderGeometry(trugTop + 0.007, trugTop + 0.005, 0.05, 28, 1, true),
    mats.orange,
  );
  trugLip.position.y = trugHeight - 0.025;
  trug.add(trugLip);

  const trugRim = new THREE.Mesh(
    new THREE.TorusGeometry(trugTop + 0.006, 0.014, 8, 28),
    mats.orange,
  );
  trugRim.rotation.x = Math.PI / 2;
  trugRim.position.y = trugHeight;
  trug.add(trugRim);

  /*
   * Two moulded handles arching over the lip, which is what makes it a trug.
   * Each is a fat moulded loop about 11 cm wide and 8 cm tall with a small oval
   * hole, its feet melted into the lip and the pair leaning out over the rim.
   */
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.025, 12, 28, Math.PI),
      mats.orange,
    );
    /* Narrow and tall like the real loop, its feet sunk into the lip. */
    handle.scale.set(0.8, 1.55, 0.6);
    /* Hung just outside the rolled rim, so the rim closes the bottom of the hole. */
    handle.position.set(0, trugHeight - 0.005, side * (trugTop + 0.012));
    handle.rotation.x = side * 0.18;
    handle.castShadow = true;
    handle.receiveShadow = true;
    trug.add(handle);
  }
  trug.position.set(W - 0.31, height, benchFront - 0.36);
  shadowOn(trug);
  group.add(trug);

  const crate = new THREE.Group();
  put(box(0.3, 0.2, 0.22, mats.yellow), 0, 0.1, 0, crate);
  put(box(0.31, 0.025, 0.23, mats.crate(0xe0a512)), 0, 0.213, 0, crate);
  put(box(0.06, 0.03, 0.006, mats.dark), 0, 0.18, 0.113, crate);
  crate.position.set(W - 0.3, height, benchFront - 0.94);
  shadowOn(crate);
  group.add(crate);

  /* -- the knee space: tarpaulin, hose and cable reel ------------------ */
  const kneeZ = L - depth / 2;

  /* A folded blue tarpaulin: crumpled sheets, not stacked blocks. */
  const tarp = new THREE.Group();
  const tarpSheet = (w: number, d: number, amp: number, phase: number): THREE.Mesh => {
    const geometry = new THREE.PlaneGeometry(w, d, 10, 8);
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z =
        0.03 +
        amp * Math.sin(x * 9 + phase) * Math.cos(y * 7 - phase) +
        amp * 0.6 * Math.sin(y * 13 + phase * 2);
      position.setZ(i, z);
    }
    geometry.computeVertexNormals();
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, mats.tarp);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const tarpBase = tarpSheet(0.55, 0.4, 0.055, 0.4);
  tarpBase.position.y = -0.03;
  tarp.add(tarpBase);
  const tarpTop = tarpSheet(0.42, 0.32, 0.06, 2.1);
  tarpTop.position.set(0.02, 0.035, -0.015);
  tarpTop.rotation.set(0.06, 0.5, 0.05);
  tarp.add(tarpTop);
  /* One corner left hanging over the front edge. */
  const flap = tarpSheet(0.3, 0.24, 0.04, 4.3);
  flap.position.set(-0.1, 0.025, 0.2);
  flap.rotation.set(-1.3, 0.3, 0);
  tarp.add(flap);
  /* A loose scrap thrown on top of the heap. */
  const scrap = tarpSheet(0.2, 0.16, 0.04, 5.7);
  scrap.position.set(0.04, 0.09, 0.01);
  scrap.rotation.set(0.12, -0.6, -0.08);
  tarp.add(scrap);
  tarp.position.set(0.53, 0, kneeZ + 0.03);
  shadowOn(tarp);
  group.add(tarp);

  /* The green hose, coiled on the floor beside it with the end run out. */
  const coilPoints: THREE.Vector3[] = [];
  const wraps = 2.8;
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const angle = t * wraps * Math.PI * 2;
    const radius = 0.07 + 0.055 * t;
    coilPoints.push(
      new THREE.Vector3(Math.cos(angle) * radius, 0.018 + 0.006 * t, Math.sin(angle) * radius),
    );
  }
  coilPoints.push(
    new THREE.Vector3(0.16, 0.016, 0.15),
    new THREE.Vector3(0.28, 0.016, 0.22),
    new THREE.Vector3(0.36, 0.016, 0.14),
  );
  const hose = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPoints), 260, 0.015, 7, false),
    mats.hose,
  );
  hose.position.set(0.16, 0, kneeZ - 0.12);
  hose.castShadow = true;
  hose.receiveShadow = true;
  group.add(hose);

  /* The orange cable reel, standing on its rim and leaning on the tarp. */
  const reel = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.07, 20), mats.dark);
  drum.rotation.x = Math.PI / 2;
  reel.add(drum);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 24), mats.orange);
    cheek.rotation.x = Math.PI / 2;
    cheek.position.z = side * 0.041;
    reel.add(cheek);
  }
  /* Two moulded grips on the cheeks. */
  for (const side of [-1, 1]) {
    put(box(0.05, 0.026, 0.012, mats.orange), 0.05, 0.06, side * 0.05, reel);
  }
  reel.position.set(0.72, 0.11, kneeZ - 0.15);
  reel.rotation.set(-0.24, 0.4, 0.05);
  shadowOn(reel);
  group.add(reel);

  /* Its cable, run out across the floor under the bench. */
  const leadPoints = [
    new THREE.Vector3(0.7, 0.09, kneeZ - 0.16),
    new THREE.Vector3(0.6, 0.04, kneeZ - 0.26),
    new THREE.Vector3(0.46, 0.012, kneeZ - 0.24),
    new THREE.Vector3(0.3, 0.012, kneeZ - 0.18),
  ];
  const lead = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leadPoints), 40, 0.009, 6, false),
    mats.dark,
  );
  lead.castShadow = true;
  group.add(lead);

  return group;
}
