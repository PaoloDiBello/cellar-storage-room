import * as THREE from 'three';
import type { BuildContext } from './helpers';
import { box, put, shadowOn } from './helpers';

/**
 * Door: hinged on the right (next to the blank wall), opening inward ~95° so
 * the leaf stands inside the room along the blank right wall. One satin-chrome
 * lever on the room-facing side; the corridor face is plain.
 */
export function buildDoor({ d, mats }: BuildContext): THREE.Group {
  const { width: doorW, height: doorH, hingeX, latchX, centerX, openingAngle } = d.door;
  const group = new THREE.Group();

  /*
   * The doorway in the photos has a wide architrave — a flat board standing
   * proud of the wall with a raised bead on its inner edge — over a reveal
   * lined through the wall thickness. There is no threshold: the studded
   * vinyl runs straight out of the room, which is why the floor extends under
   * the opening.
   */
  const frameZ = 0.016;
  /* ~10% of the opening in the stills, i.e. a 75 mm board, not a 90 mm one. */
  const archW = 0.075;
  const archD = 0.024;
  const archH = doorH + 0.075;

  for (const x of [hingeX, latchX]) {
    put(box(0.018, doorH, d.wallThickness, mats.trim), x, doorH / 2, -d.wallThickness / 2, group);
  }
  put(
    box(doorW, 0.018, d.wallThickness, mats.trim),
    centerX,
    doorH - 0.009,
    -d.wallThickness / 2,
    group,
  );

  for (const [x, inward] of [
    [hingeX - archW / 2 + 0.01, 1],
    [latchX + archW / 2 - 0.01, -1],
  ] as const) {
    put(box(archW, archH, archD, mats.trim), x, archH / 2, frameZ, group);
    put(
      box(0.016, archH - 0.04, 0.012, mats.doorPanel),
      x + inward * (archW / 2 - 0.01),
      archH / 2,
      frameZ + archD / 2 + 0.006,
      group,
    );
  }

  put(
    box(doorW + 2 * archW - 0.02, archW, archD, mats.trim),
    centerX,
    doorH + archW / 2 - 0.01,
    frameZ,
    group,
  );
  put(
    box(doorW + 2 * archW - 0.06, 0.016, 0.012, mats.doorPanel),
    centerX,
    doorH + 0.02,
    frameZ + archD / 2 + 0.006,
    group,
  );

  const hinge = new THREE.Group();
  hinge.position.set(hingeX, 0, 0.04);
  hinge.rotation.y = openingAngle;
  group.add(hinge);

  const leaf = box(doorW - 0.02, doorH - 0.02, 0.042, mats.door);
  leaf.position.set(-(doorW - 0.02) / 2, (doorH - 0.02) / 2, 0);
  hinge.add(leaf);

  /* six raised panels per face — two columns of three — as the photos show */
  const leafCentre = -(doorW - 0.02) / 2;
  const columnOffset = doorW * 0.22;
  for (const row of [
    { y: 0.43, h: 0.5 },
    { y: 1.05, h: 0.42 },
    { y: 1.65, h: 0.4 },
  ]) {
    for (const dx of [-columnOffset, columnOffset]) {
      for (const side of [-1, 1]) {
        const panel = box(doorW * 0.36, row.h, 0.012, mats.doorPanel);
        panel.position.set(leafCentre + dx, row.y, side * 0.024);
        hinge.add(panel);
      }
    }
  }

  /* lever on a 52 mm rose, 1.02 m up, set back 75 mm from the latch edge */
  const lever = new THREE.Group();
  const face = 1;
  const zFace = face * 0.021;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.011, 28), mats.chrome);
  rose.rotation.x = Math.PI / 2;
  rose.position.z = zFace + face * 0.0055;
  lever.add(rose);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.032, 18), mats.chrome);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = zFace + face * 0.027;
  lever.add(neck);

  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.105, 4, 14), mats.chrome);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0.064, 0, zFace + face * 0.041);
  lever.add(bar);

  lever.position.set(-(doorW - 0.075), 1.02, 0);
  hinge.add(lever);

  /* three butt hinges on the hinge jamb */
  for (const y of [0.19, 1.02, 1.84]) {
    if (y >= doorH - 0.12) continue;
    const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.09, 14), mats.chrome);
    knuckle.position.set(0.005, y, 0);
    hinge.add(knuckle);
  }

  return shadowOn(group);
}

/**
 * The leaf's swing, drawn as a thin arc on the floor. It is a drawing
 * annotation rather than a physical part, so only the plan view shows it — it
 * is what makes the plan answer "would the door hit anything?" at a glance.
 */
export function buildDoorSwing({ d, mats }: BuildContext): THREE.Group {
  const group = new THREE.Group();
  const { width: doorW, hingeX, openingAngle } = d.door;

  const arc = new THREE.Mesh(
    new THREE.RingGeometry(doorW - 0.01, doorW, 64, 1, 0, openingAngle),
    mats.swingArc,
  );
  /* RingGeometry lies in XY; +π/2 about X lays it flat and sweeps it toward +z. */
  arc.rotation.x = Math.PI / 2;
  arc.position.set(hingeX, 0.006, 0.04);
  arc.renderOrder = 4;
  group.add(arc);

  return group;
}
