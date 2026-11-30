import * as THREE from 'three';
import type { LabelSpec } from '../types';
import type { BuildContext } from './helpers';
import { buildShell } from './shell';
import { buildDoor, buildDoorSwing } from './door';
import { buildWorktop } from './worktop';
import { buildShelves } from './shelves';
import { buildSocket } from './socket';
import { buildLadder } from './ladder';
import { buildContents } from './contents';
import { buildDimensions, type DimensionParts } from './dimensions';

export interface SceneParts {
  root: THREE.Group;
  entranceWall: THREE.Group;
  /** Panels continuing the entrance wall outward; entrance view only. */
  corridor: THREE.Group;
  rightWall: THREE.Mesh;
  ceiling: THREE.Group;
  door: THREE.Group;
  /** Floor arc for the door swing; plan view only. */
  doorSwing: THREE.Group;
  socket: THREE.Group;
  ladder: THREE.Group;
  items: THREE.Group;
  rightWallItems: THREE.Group;
  dimensions: DimensionParts;
  labels: LabelSpec[];
}

/** Assemble the complete scene for a derived spec. */
export function buildScene(ctx: BuildContext): SceneParts {
  const root = new THREE.Group();

  const shell = buildShell(ctx);
  root.add(shell.group);

  const door = buildDoor(ctx);
  root.add(door);

  const doorSwing = buildDoorSwing(ctx);
  root.add(doorSwing);

  root.add(buildWorktop(ctx));
  root.add(buildShelves(ctx));

  const socket = buildSocket(ctx);
  root.add(socket);

  const ladderGroup = buildLadder(ctx);
  root.add(ladderGroup);

  const contents = buildContents(ctx);
  root.add(contents.group);

  const dimensions = buildDimensions(ctx);
  root.add(dimensions.group);

  return {
    root,
    entranceWall: shell.entranceWall,
    corridor: shell.corridor,
    rightWall: shell.rightWall,
    ceiling: shell.ceiling,
    door,
    doorSwing,
    socket,
    ladder: ladderGroup,
    items: contents.group,
    rightWallItems: contents.rightWallItems,
    dimensions,
    labels: dimensions.labels,
  };
}
