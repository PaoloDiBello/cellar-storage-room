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
  steel: THREE.MeshStandardMaterial;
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
  yellow: THREE.MeshStandardMaterial;
  blue: THREE.MeshStandardMaterial;
  orange: THREE.MeshStandardMaterial;
  green: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  /** Clear plastic body of a lidded storage box. */
  clearBox: THREE.MeshStandardMaterial;
  /** Solid white plastic body — the room has opaque tubs too. */
  tub: THREE.MeshStandardMaterial;
  cloth: THREE.MeshStandardMaterial;
  /** Polished brass — the ball finials on the clothes rail. */
  brass: THREE.MeshStandardMaterial;
  /** Soft contact shadow under a ceiling step — a gradient decal, not a dark strip. */
  ceilShade: THREE.MeshBasicMaterial;
  card: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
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
 * One floor-texture tile is eight studs, and the reference floor's studs sit on
 * a 40 mm pitch, so a tile covers 320 mm.
 */
const FLOOR_TILE = 0.32;

export function createMaterials(textures: TextureSet): Materials {
  const base = {
    wall: new THREE.MeshStandardMaterial({ color: 0xefede8, roughness: 0.68, metalness: 0.02 }),
    /* Ceilings read white in the footage even on the faces turned away from
       the key light: a touch of self-illumination keeps the steps white
       without clipping them flat. */
    ceil: new THREE.MeshStandardMaterial({
      color: 0xf7f5f1,
      roughness: 0.86,
      emissive: 0xfffdf8,
      emissiveIntensity: 0.1,
    }),
    floor: new THREE.MeshStandardMaterial({
      map: textures.floor,
      roughness: 0.52,
      metalness: 0.04,
    }),
    /* White marble-effect laminate, the finish the built top has. Polished,
       so the roughness stays low. */
    topLeft: new THREE.MeshStandardMaterial({ map: textures.worktopAcross, roughness: 0.28 }),
    topBack: new THREE.MeshStandardMaterial({ map: textures.worktopAlong, roughness: 0.28 }),
    shelf: new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.72 }),
    /* Painted steel in shadow still reads white in the photographs, so it
       carries a touch of its own colour. */
    bracket: new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.55,
      metalness: 0.02,
      emissive: 0xf7f5ef,
      emissiveIntensity: 0.12,
    }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa1a8, roughness: 0.34, metalness: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a4047, roughness: 0.45, metalness: 0.55 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.55 }),
    socket: new THREE.MeshStandardMaterial({ map: textures.socket, roughness: 0.55 }),
    ladder: new THREE.MeshStandardMaterial({ color: 0xc4c8cb, roughness: 0.38, metalness: 0.65 }),
    door: new THREE.MeshStandardMaterial({ color: 0xecebe7, roughness: 0.34, metalness: 0.02 }),
    doorPanel: new THREE.MeshStandardMaterial({
      color: 0xf3f2ee,
      roughness: 0.38,
      metalness: 0.02,
    }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.22, metalness: 0.92 }),
    chromeSatin: new THREE.MeshStandardMaterial({
      color: 0xd8dcdf,
      roughness: 0.24,
      metalness: 0.35,
    }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf2b418, roughness: 0.55 }),
    blue: new THREE.MeshStandardMaterial({
      color: 0x1f63b8,
      roughness: 0.5,
      side: THREE.DoubleSide,
    }),
    orange: new THREE.MeshStandardMaterial({
      color: 0xe8621f,
      roughness: 0.55,
      side: THREE.DoubleSide,
    }),
    green: new THREE.MeshStandardMaterial({
      color: 0x3f8f4f,
      roughness: 0.5,
      side: THREE.DoubleSide,
    }),
    red: new THREE.MeshStandardMaterial({ color: 0xb0362b, roughness: 0.5 }),
    tub: new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.42, metalness: 0.02 }),
    clearBox: new THREE.MeshStandardMaterial({
      color: 0xdde8ef,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      depthWrite: false,
    }),
    cloth: new THREE.MeshStandardMaterial({ color: 0x35604a, roughness: 0.95 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb08d3a, roughness: 0.3, metalness: 0.9 }),
    ceilShade: new THREE.MeshBasicMaterial({
      map: textures.ceilingShade,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    card: new THREE.MeshStandardMaterial({ color: 0xb58a5b, roughness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6f5137, roughness: 0.7 }),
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
