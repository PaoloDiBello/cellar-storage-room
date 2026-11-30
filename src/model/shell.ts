import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put } from './helpers';

/** How far a ceiling step's shadow reaches across the band's underside. */
const STEP_SHADE = 0.15;

/* Downlight sizes, in metres: a 68 mm aperture inside a 100 mm bezel. */
const SPOT_HOLE = 0.034;
const SPOT_BEZEL = 0.05;
const SPOT_DEPTH = 0.05;
const SPOT_HALO = 0.12;

/** Underside of a boxed-out band, with the downlight's aperture cut out of it. */
function bandUnderside(width: number, depth: number): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -depth / 2);
  shape.lineTo(width / 2, -depth / 2);
  shape.lineTo(width / 2, depth / 2);
  shape.lineTo(-width / 2, depth / 2);
  shape.closePath();

  const aperture = new THREE.Path();
  aperture.absarc(0, 0, SPOT_HOLE, 0, Math.PI * 2, true);
  shape.holes.push(aperture);

  return new THREE.ShapeGeometry(shape, 24);
}

export interface ShellParts {
  group: THREE.Group;
  rightWall: THREE.Mesh;
  entranceWall: THREE.Group;
  corridor: THREE.Group;
  ceiling: THREE.Group;
}

export function buildShell({ spec, d, mats }: BuildContext): ShellParts {
  const { width: W, length: L, height: H } = spec;
  const T = d.wallThickness;
  const group = new THREE.Group();

  /* The studded floor must keep its studs round, whatever the room's aspect. */
  mats.fitFloor(W, L + T);

  const floor = put(box(W, 0.06, L + T, mats.floor), W / 2, -0.03, (L - T) / 2, group);
  floor.receiveShadow = true;

  const leftWall = put(box(T, H, L, mats.wall), W + T / 2, H / 2, L / 2, group);
  const rightWall = put(box(T, H, L, mats.wall), -T / 2, H / 2, L / 2, group);
  const backWall = put(box(W + 2 * T, H, T, mats.wall), W / 2, H / 2, L + T / 2, group);
  for (const wall of [leftWall, rightWall, backWall]) wall.receiveShadow = true;

  /*
   * 100 mm painted skirting along the three walls the camera sees. The stills
   * show it clearly against the black floor, and without it the walls read as
   * bare boxes meeting the rubber.
   */
  const SKIRTING_HEIGHT = 0.1;
  const SKIRTING_THICKNESS = 0.012;
  const skirting = [
    put(
      box(SKIRTING_THICKNESS, SKIRTING_HEIGHT, L, mats.trim),
      W - SKIRTING_THICKNESS / 2,
      SKIRTING_HEIGHT / 2,
      L / 2,
      group,
    ),
    put(
      box(SKIRTING_THICKNESS, SKIRTING_HEIGHT, L, mats.trim),
      SKIRTING_THICKNESS / 2,
      SKIRTING_HEIGHT / 2,
      L / 2,
      group,
    ),
    put(
      box(W, SKIRTING_HEIGHT, SKIRTING_THICKNESS, mats.trim),
      W / 2,
      SKIRTING_HEIGHT / 2,
      L - SKIRTING_THICKNESS / 2,
      group,
    ),
  ];
  for (const board of skirting) board.receiveShadow = true;

  /* entrance wall with the door opening */
  const entranceWall = new THREE.Group();
  group.add(entranceWall);
  const pierLeft = put(
    box(d.door.hingeX + T, H, T, mats.wall),
    (d.door.hingeX - T) / 2,
    H / 2,
    -T / 2,
    entranceWall,
  );
  const pierRight = put(
    box(W + T - d.door.latchX, H, T, mats.wall),
    (d.door.latchX + W + T) / 2,
    H / 2,
    -T / 2,
    entranceWall,
  );
  const headerHeight = H - d.door.height;
  const header = put(
    box(d.door.width, headerHeight, T, mats.wall),
    d.door.centerX,
    d.door.height + headerHeight / 2,
    -T / 2,
    entranceWall,
  );
  for (const wall of [pierLeft, pierRight, header]) wall.receiveShadow = true;

  /*
   * The corridor the door opens onto. Only the entrance view stands outside the
   * room; without this the frame shows the empty page past the blank-wall
   * corner. Two panels continue the entrance wall's plane outward, and the view
   * layer shows them for that view alone.
   */
  const corridor = new THREE.Group();
  const CORRIDOR = 1.2;
  const corridorPanels = [
    put(box(CORRIDOR, H, T, mats.wall), -CORRIDOR / 2, H / 2, -T / 2, corridor),
    put(box(CORRIDOR, H, T, mats.wall), W + CORRIDOR / 2, H / 2, -T / 2, corridor),
  ];
  for (const panel of corridorPanels) panel.receiveShadow = true;
  group.add(corridor);

  /*
   * Ceiling: a flat plane broken by shallow boxed-out bands, each recessed
   * light sitting in the band's underside — a stepped ceiling rather than a
   * single decorative beam.
   */
  const ceiling = new THREE.Group();
  group.add(ceiling);
  put(box(W, 0.04, L, mats.ceil), W / 2, H + 0.02, L / 2, ceiling);

  /*
   * Boxing along the walls. The stills show its lower edge as a faint line
   * running around the room, which is easy to mistake for a wall joint.
   */
  const { projection, drop } = d.ceiling.soffit;
  put(box(projection, drop, L, mats.ceil), W - projection / 2, H - drop / 2, L / 2, ceiling);
  put(box(projection, drop, L, mats.ceil), projection / 2, H - drop / 2, L / 2, ceiling);
  put(box(W, drop, projection, mats.ceil), W / 2, H - drop / 2, L - projection / 2, ceiling);

  for (const band of d.ceiling.bands) {
    /*
     * The band's two sides, with its underside left open and closed instead by
     * a plate that has the downlight aperture cut through it — so the light
     * sits in a real recess rather than being drawn onto a solid face.
     */
    for (const side of [-1, 1]) {
      put(
        box(W, d.ceiling.drop, 0.02, mats.ceil),
        W / 2,
        H - d.ceiling.drop / 2,
        band.centre + side * (band.depth / 2 - 0.01),
        ceiling,
      );
    }

    const underside = new THREE.Mesh(bandUnderside(W, band.depth), mats.ceil);
    underside.rotation.x = Math.PI / 2;
    underside.position.set(W / 2, band.underside, band.centre);
    ceiling.add(underside);

    /*
     * The step is read by the shadow it throws. The footage shows a soft smear
     * that clears within about 15 cm — never a painted line — so each edge gets
     * a gradient decal on the band's underside rather than a dark strip.
     */
    for (const side of [-1, 1]) {
      const edge = band.centre + side * (band.depth / 2);
      const shade = new THREE.Mesh(new THREE.PlaneGeometry(W, STEP_SHADE), mats.ceilShade);
      shade.rotation.x = Math.PI / 2;
      shade.position.set(W / 2, band.underside - 0.0015, edge - side * (STEP_SHADE / 2));
      if (side > 0) shade.scale.y = -1;
      ceiling.add(shade);
    }

    /*
     * Downlight: a shallow recess with a chrome bezel round its mouth, a warm
     * lens up inside it and a soft halo on the ceiling below — the small spots
     * in the stills, not flat discs painted on the board.
     */
    const lightX = W / 2;
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(SPOT_HOLE, SPOT_HOLE, SPOT_DEPTH, 24, 1, true),
      mats.spotCup,
    );
    cup.position.set(lightX, band.underside + SPOT_DEPTH / 2, band.centre);
    ceiling.add(cup);

    const bezel = new THREE.Mesh(new THREE.RingGeometry(SPOT_HOLE, SPOT_BEZEL, 32), mats.spotBezel);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(lightX, band.underside - 0.001, band.centre);
    ceiling.add(bezel);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(SPOT_HOLE - 0.006, 28), mats.spotGlow);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lightX, band.underside + SPOT_DEPTH - 0.006, band.centre);
    ceiling.add(lens);

    const halo = new THREE.Mesh(new THREE.CircleGeometry(SPOT_HALO, 32), mats.spotHalo);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(lightX, band.underside - 0.003, band.centre);
    ceiling.add(halo);
  }

  return { group, rightWall, entranceWall, corridor, ceiling };
}
