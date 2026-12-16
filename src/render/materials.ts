import * as THREE from 'three';
import type { TextureSet } from './textures';

export interface Materials {
  wall: THREE.MeshStandardMaterial;
  ceil: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  topLeft: THREE.MeshStandardMaterial;
  topBack: THREE.MeshStandardMaterial;
  shelf: THREE.MeshStandardMaterial;
  /** White-painted steel shelf bracket. */
  bracket: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  socket: THREE.MeshStandardMaterial;
  ladder: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  doorPanel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  /** Satin chrome for the legs and joint strip: mostly diffuse, so it stays
   *  light in a scene with no environment map to reflect. */
  chromeSatin: THREE.MeshStandardMaterial;
  /** Brass screw heads on the shelf brackets. */
  brass: THREE.MeshStandardMaterial;
  /** Printed paper wrapper round a worktop leg. */
  legLabel: THREE.MeshStandardMaterial;
  yellow: THREE.MeshStandardMaterial;
  orange: THREE.MeshStandardMaterial;
  /** Clear plastic body of a lidded storage box. */
  clearBox: THREE.MeshStandardMaterial;
  /** Solid white plastic body — the room has opaque tubs too. */
  tub: THREE.MeshStandardMaterial;
  /** Woven blue tarpaulin: matte, so it reads as cloth and not as plastic. */
  tarp: THREE.MeshStandardMaterial;
  /** Green garden hose. */
  hose: THREE.MeshStandardMaterial;
  /** Soft contact shadow under a ceiling step — a gradient decal, not a dark strip. */
  ceilShade: THREE.MeshBasicMaterial;
  /** Soft contact shadow where a shelf or worktop meets the wall. */
  contactShade: THREE.MeshBasicMaterial;
  card: THREE.MeshStandardMaterial;
  wallGhost: THREE.MeshStandardMaterial;
  /** White inside of the downlight recess, lifted so it reads as lit. */
  spotCup: THREE.MeshStandardMaterial;
  spotGlow: THREE.MeshBasicMaterial;
  /** Additive halo round each downlight. */
  spotHalo: THREE.MeshBasicMaterial;
  /** Satin chrome around a downlight's mouth — brighter than `chrome`, which
   *  goes dark in a scene with no environment map to reflect. */
  spotBezel: THREE.MeshStandardMaterial;
  /** Flat arc on the floor showing how far the door leaf sweeps. */
  swingArc: THREE.MeshBasicMaterial;
  /**
   * Size the floor's stud pattern to the room footprint. Without this the map's
   * 0–1 UVs stretch across the slab and the round studs become long ovals.
   */
  fitFloor(width: number, length: number): void;
  crate(color: number, opacity?: number): THREE.MeshStandardMaterial;
  dispose(): void;
}

/**
 * One floor-texture tile is twelve studs, and the reference floor's studs sit
 * on a 30 mm pitch, so a tile covers 360 mm.
 */
const FLOOR_TILE = 0.36;

export function createMaterials(textures: TextureSet): Materials {
  const base = {
    wall: new THREE.MeshStandardMaterial({
      map: textures.wall,
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0,
    }),
    /* Ceilings read white in the footage even on the faces turned away from
       the key light: a touch of self-illumination keeps the steps white
       without clipping them flat. */
    ceil: new THREE.MeshStandardMaterial({
      color: 0xf7f5f1,
      roughness: 0.9,
      emissive: 0xfffdf8,
      emissiveIntensity: 0.06,
    }),
    floor: new THREE.MeshStandardMaterial({
      map: textures.floor,
      roughness: 0.46,
      metalness: 0.02,
    }),
    /* White marble-effect laminate, the finish the built top has. Polished,
       so the roughness stays low. */
    topLeft: new THREE.MeshStandardMaterial({
      map: textures.worktopAcross,
      roughness: 0.2,
      metalness: 0,
    }),
    topBack: new THREE.MeshStandardMaterial({
      map: textures.worktopAlong,
      roughness: 0.2,
      metalness: 0,
    }),
    shelf: new THREE.MeshStandardMaterial({
      color: 0xf6f4ef,
      roughness: 0.68,
      emissive: 0xf7f5f0,
      emissiveIntensity: 0.04,
    }),
    /* Painted steel in shadow still reads white in the photographs, so it
       carries a touch of its own colour. */
    bracket: new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.5,
      metalness: 0.05,
      emissive: 0xf7f5ef,
      emissiveIntensity: 0.08,
    }),
    dark: new THREE.MeshStandardMaterial({ color: 0x33383d, roughness: 0.55, metalness: 0.35 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xf8f6f1, roughness: 0.5 }),
    socket: new THREE.MeshStandardMaterial({ map: textures.socket, roughness: 0.5 }),
    ladder: new THREE.MeshStandardMaterial({ color: 0xc4c8cb, roughness: 0.32, metalness: 0.72 }),
    door: new THREE.MeshStandardMaterial({ color: 0xf2f1ec, roughness: 0.3, metalness: 0.02 }),
    doorPanel: new THREE.MeshStandardMaterial({
      color: 0xf7f6f2,
      roughness: 0.34,
      metalness: 0.02,
    }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd2d6d9, roughness: 0.12, metalness: 1 }),
    /** Satin chrome for the legs and joint strip: softer than the lever but
     *  still reflective, so it reads as metal in the photographs. */
    chromeSatin: new THREE.MeshStandardMaterial({
      color: 0xdadde0,
      roughness: 0.19,
      metalness: 0.72,
    }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb5964e, roughness: 0.3, metalness: 0.9 }),
    /** The paper label wrapped round a leg, printed with grey text. */
    legLabel: new THREE.MeshStandardMaterial({
      map: textures.legLabel,
      roughness: 0.92,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf2b418, roughness: 0.55 }),
    orange: new THREE.MeshStandardMaterial({
      color: 0xe8621f,
      roughness: 0.55,
      side: THREE.DoubleSide,
    }),
    tub: new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.42, metalness: 0.02 }),
    tarp: new THREE.MeshStandardMaterial({
      color: 0x1f4aa8,
      roughness: 0.94,
      side: THREE.DoubleSide,
    }),
    hose: new THREE.MeshStandardMaterial({ color: 0x1c7a4b, roughness: 0.48 }),
    clearBox: new THREE.MeshStandardMaterial({
      color: 0xdde8ef,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      depthWrite: false,
    }),
    ceilShade: new THREE.MeshBasicMaterial({
      map: textures.ceilingShade,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    contactShade: new THREE.MeshBasicMaterial({
      map: textures.contactShade,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    card: new THREE.MeshStandardMaterial({ color: 0xb58a5b, roughness: 0.95 }),
    wallGhost: new THREE.MeshStandardMaterial({
      color: 0xdfe4ea,
      transparent: true,
      opacity: 0.14,
      roughness: 1,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    spotCup: new THREE.MeshStandardMaterial({
      color: 0x8a8f93,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
    spotGlow: new THREE.MeshBasicMaterial({ color: 0xfff4df }),
    spotBezel: new THREE.MeshStandardMaterial({
      color: 0x9aa1a7,
      roughness: 0.35,
      metalness: 0.35,
    }),
    spotHalo: new THREE.MeshBasicMaterial({
      map: textures.spotHalo,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.3,
    }),
    swingArc: new THREE.MeshBasicMaterial({
      color: 0xb5813c,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  } satisfies Omit<Materials, 'crate' | 'dispose' | 'fitFloor'>;

  const crateCache = new Map<string, THREE.MeshStandardMaterial>();

  return {
    ...base,
    fitFloor(width, length) {
      textures.floor.repeat.set(width / FLOOR_TILE, length / FLOOR_TILE);
    },
    crate(color, opacity = 1) {
      const key = `${color}|${opacity}`;
      let material = crateCache.get(key);
      if (!material) {
        material = new THREE.MeshStandardMaterial({
          color,
          transparent: opacity < 1,
          opacity,
          roughness: 0.22,
          metalness: 0.04,
        });
        crateCache.set(key, material);
      }
      return material;
    },
    dispose() {
      for (const material of Object.values(base)) material.dispose();
      for (const material of crateCache.values()) material.dispose();
      crateCache.clear();
    },
  };
}
