import * as THREE from 'three';
import type { LabelSpec, ViewId } from '../types';
import type { BuildContext } from './helpers';
import { cm } from '../core/math';

const material = new THREE.LineBasicMaterial({
  color: 0x0f172a,
  transparent: true,
  opacity: 0.85,
  depthTest: false,
});

interface DimOptions {
  vertical?: boolean;
  planOnly?: boolean;
  hideIn?: ViewId;
}

export interface DimensionParts {
  group: THREE.Group;
  /** Dimension lines shown in every view except the plan. */
  elevation: THREE.Group;
  /** Dimension lines shown only in the plan. */
  plan: THREE.Group;
  labels: LabelSpec[];
}

/** Dimension lines and the label descriptors that float on them. */
export function buildDimensions({ spec, d }: BuildContext): DimensionParts {
  const { width: W, length: L } = spec;
  const { height: topH, depth: topD } = d.worktop;
  const group = new THREE.Group();
  const elevation = new THREE.Group();
  const plan = new THREE.Group();
  group.add(elevation, plan);
  const labels: LabelSpec[] = [];

  const dim = (
    from: [number, number, number],
    to: [number, number, number],
    text: string,
    options: DimOptions = {},
  ): void => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const direction = b.clone().sub(a);
    if (direction.length() < 1e-4) return;
    direction.normalize();

    const tick =
      Math.abs(direction.y) > 0.7 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const half = tick.multiplyScalar(0.035);
    const points = [
      a.clone(),
      b.clone(),
      a.clone().sub(half),
      a.clone().add(half),
      b.clone().sub(half),
      b.clone().add(half),
    ];
    const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), material);
    line.renderOrder = 20;
    (options.planOnly ? plan : elevation).add(line);

    labels.push({
      text,
      position: a.clone().add(b).multiplyScalar(0.5).toArray(),
      vertical: options.vertical,
      planOnly: options.planOnly,
      hideIn: options.hideIn,
    });
  };

  dim([W - 0.7, 0, 1.02], [W - 0.7, topH, 1.02], `${cm(topH)} cm`, { vertical: true });
  /*
   * Depth is called out at the bench's front edge rather than with a dimension
   * line across the top. Drawn 2 cm above the surface with depth testing off,
   * that line reads as a black bar slicing straight through the worktop.
   */
  labels.push({
    text: `${cm(topD)} cm deep`,
    position: [W - topD - 0.05, topH + 0.03, 2.3],
    hideIn: 'left',
  });
  dim([0, 0.012, 1.62], [W - topD, 0.012, 1.62], `${cm(W - topD)} cm clear`, { hideIn: 'left' });
  dim([0, 0.012, -0.34], [W, 0.012, -0.34], `${W.toFixed(2)} m`, { planOnly: true });
  dim([-0.32, 0.012, 0], [-0.32, 0.012, L], `${L.toFixed(2)} m`, { planOnly: true });

  /* The seat sits in the back return, so the note follows it there. */
  labels.push({
    text: 'space to sit',
    position: [0.45, 0.44, L - topD / 2],
    className: 'note',
  });
  labels.push({
    text: 'door opens inward · hinged right',
    position: [d.door.hingeX + d.door.width * 0.42, d.door.height + 0.14, 0.52],
    className: 'note',
    hideIn: 'left',
  });

  return { group, elevation, plan, labels };
}
