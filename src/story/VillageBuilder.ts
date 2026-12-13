/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import grassTopUrl from '../assets/blocks/grass_top.png';
import dirtUrl from '../assets/blocks/dirt.png';
import logSideUrl from '../assets/blocks/log_side.png';
import planksUrl from '../assets/blocks/planks.png';
import coalOreUrl from '../assets/blocks/coal_ore.png';
import cobbleUrl from '../assets/blocks/cobblestone2.png';
import brickUrl from '../assets/blocks/cobblestone_bricks.png';

/** Real 16x16 tiles for some block kinds; the others (leaves, roof, wool) stay procedural. */
const TILE_URLS: Partial<Record<string, string>> = {
  grass: grassTopUrl,
  dirt: dirtUrl,
  bark: logSideUrl,
  plank: planksUrl,
  coal: coalOreUrl,
  cobble: cobbleUrl,
  stone: brickUrl,
};

/**
 * Multiplier colour for a tile. The procedural tiles are already coloured, so there is no tint any more
 * (the grey Minecraft oak-leaf PNG that needed a green tint was removed from the repo with src/assets/minecraft).
 */
export function tileTint(_kind: TexKind): number {
  return 0xffffff;
}

export interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /**
   * Height of the top surface in metres, for low obstacles (desks, benches, hedges) the hero can JUMP onto and stand on.
   * Without it the collider is a wall to the ceiling: nothing can jump over it.
   */
  top?: number;
  /** Only for things above the ground floor (an upstairs floor): the collider does not exist for a hero whose feet are below this height. */
  from?: number;
}

export interface TrafficCar {
  x: number;
  z: number;
  /** Heading as used by the scene (forward = (-sin h, -cos h)). */
  h: number;
  color: number;
  style: 'sedan' | 'sports' | 'suv' | 'pickup';
  live: boolean;
}

export interface Village {
  /** City: the scripted traffic cars (index = id for `jackCar`). */
  traffic?(): TrafficCar[];
  /** Carjack: the car with this index leaves traffic for a while (the caller drives its own copy). */
  jackCar?(i: number): void;
  /** City: the pedestrians (index = id for `hitPed`). */
  peds?(): { x: number; z: number; live: boolean }[];
  /** A pedestrian goes down (hidden) for a while. */
  hitPed?(i: number): void;
  group: THREE.Group;
  colliders: AabbCollider[];
  /** Half extent of the walkable square (metres). */
  bounds: number;
  /** Named objects an episode can show or hide (`prop` beat). */
  props: Record<string, THREE.Object3D>;
  /** Ground height at (x, z) for scenes with stairs / ledges (default 0). Actors and the camera follow it. */
  heightAt?(x: number, z: number): number;
  /** Terrain scenes: true when an actor standing at height `fromG` cannot step to (x, z) (border wall, lake, a step over 1 block). */
  blockedAt?(x: number, z: number, fromG: number): boolean;
  /** Terrain scenes: true when (x, y, z) is inside a tree trunk or canopy (the camera stays out of it). */
  solidAt?(x: number, y: number, z: number): boolean;
  /** City scenes: road and building rectangles [x0, z0, x1, z1] for the minimap. */
  map?: { roads: number[][]; buildings: number[][] };
  /** City scenes: named places marked on the minimap (School, Car Garage ...). `icon` is a single emoji. */
  landmarks?: { id: string; label: string; x: number; z: number; icon: string }[];
  /** City scenes: moving obstacles (traffic) as circles, used by the `drive` beat. */
  movers?(): { x: number; z: number; r: number }[];
  /** City: the hour of the day (0..24) the citizens' life script (npcLife.ts) follows; null = noon. */
  setHour?(hour: number | null): void;
  /** City: how hard it rains (0..1); the citizens go home in the rain. */
  setRain?(rain: number): void;
  /** City: street-lamp positions within `r` metres of (x, z) (for the night lights). */
  lamps?(x: number, z: number, r: number): [number, number][];
  /** Open-world scenes: called every frame with the hero's position so chunks near it can be built and far ones freed. */
  focus?(x: number, z: number): void;
  /** Set by the director: world sounds (door creak ...). */
  sfx?: (name: string, volume?: number) => void;
  update(time: number): void;
  dispose(): void;
}

export type TexKind = 'grass' | 'dirt' | 'plank' | 'bark' | 'leaves' | 'stone' | 'roof' | 'coal' | 'wool' | 'cobble';

const PALETTES: Record<TexKind, string[]> = {
  grass: ['#5aa13a', '#4f9033', '#63ad43', '#468a2e'],
  dirt: ['#8a6a45', '#7d5f3c', '#94724b', '#6f5236'],
  plank: ['#b58a4f', '#a97f46', '#c09559', '#9f7640'],
  bark: ['#5b3f22', '#4e351b', '#684a2a', '#44301a'],
  leaves: ['#3f8f2f', '#357a27', '#4aa036', '#2c6a20'],
  stone: ['#8b8b8b', '#7e7e7e', '#999999', '#6f6f6f'],
  roof: ['#7a4b2a', '#6c4124', '#85542f', '#613a20'],
  coal: ['#8b8b8b', '#7e7e7e', '#999999', '#222222'],
  wool: ['#f2f2f2', '#e6e6e6', '#fafafa', '#dcdcdc'],
  cobble: ['#8b8b8b', '#7e7e7e', '#999999', '#6f6f6f'],
};
const FALLBACK: Record<TexKind, number> = {
  grass: 0x55a038, dirt: 0x846440, plank: 0xb08548, bark: 0x58401f, leaves: 0x3a8a2c, stone: 0x888888, roof: 0x754828, coal: 0x6a6a6a, wool: 0xf0f0f0, cobble: 0x808080,
};

/**
 * Oak canopy made of real 1x1x1 leaf blocks (like Minecraft): two 5x5 layers with random corners missing,
 * a 3x3 layer and a plus-shaped cap. `cube(cx, cy, cz)` receives the centre of every block; the trunk
 * (top at `hgt`) passes through the lowest layer. Place the canopy at trunk position (x, z).
 */
export function leafCanopy(cube: (cx: number, cy: number, cz: number) => void, x: number, z: number, hgt: number, seed = 1) {
  const r = rng(Math.floor(Math.abs(x) * 131 + Math.abs(z) * 17 + hgt * 7 + seed * 1009));
  for (let k = 0; k < 4; k++) {
    const cy = hgt - 0.5 + k;
    const reach = k < 2 ? 2 : k === 2 ? 1 : 1;
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dz = -reach; dz <= reach; dz++) {
        if (k === 0 && dx === 0 && dz === 0) continue; // trunk
        const corner = Math.abs(dx) === reach && Math.abs(dz) === reach;
        if (k < 2 && corner && r() < 0.5) continue; // ragged corners
        if (k === 3 && corner) continue; // plus-shaped top
        if (k === 2 && corner && r() < 0.25) continue;
        cube(x + dx, cy, z + dz);
      }
    }
  }
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 16x16 pixel-art tile painted at runtime (no image files needed). Returns null when no canvas is available. */
export function paintTile(kind: TexKind, seed: number): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    if (!g) return null;
    const r = rng(seed);
    const pal = PALETTES[kind];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        let col = pal[Math.floor(r() * pal.length)];
        if (kind === 'plank' && y % 4 === 3) col = '#76562c';
        if (kind === 'roof' && y % 4 === 0) col = '#4c2e18';
        if ((kind === 'stone' || kind === 'cobble') && (x % 8 === 0 || y % 8 === 0)) col = '#5e5e5e';
        if (kind === 'bark') col = pal[(x * 3 + Math.floor(r() * 2)) % pal.length];
        // darker rim so every 1x1 leaf block reads as its own cube
        if (kind === 'leaves' && (x === 0 || y === 0)) col = '#245a1a';
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    const url = TILE_URLS[kind];
    if (url && typeof Image !== 'undefined') {
      // the procedural pixels show until the real tile has loaded
      const img = new Image();
      img.onload = () => {
        g.clearRect(0, 0, 16, 16);
        g.drawImage(img, 0, 0, 16, 16);
        tex.needsUpdate = true;
      };
      img.src = url;
    }
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  } catch {
    return null;
  }
}

/** A single 16x16 pixel tile loaded from an image (blank until it has loaded). Null without a canvas. */
export function imageTile(url: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    if (!g) return null;
    const tex = new THREE.CanvasTexture(c);
    const img = new Image();
    img.onload = () => {
      g.drawImage(img, 0, 0, 16, 16);
      tex.needsUpdate = true;
    };
    img.src = url;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  } catch {
    return null;
  }
}

/** Box whose UVs tile one texture repeat per metre, so the pixel size stays constant on every block. */
export function tiledBox(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute('uv');
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
    }
  }
  uv.needsUpdate = true;
  g.translate(x, y, z);
  return g;
}

/**
 * Builds the blocky daylight village of Lanternvale. Layout: dirt path along x = 0 from the south
 * entrance (z = +34) to the Labyrinth gate (z = -34), campfire at the centre, houses on both sides.
 */
/** Where the Village Bell stands when the Raid episode shows it (x, z). */
export const BELL: [number, number] = [-5, 7];

export function buildVillage(): Village {
  const group = new THREE.Group();
  group.name = 'LanternvaleVillage';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const buckets = new Map<string, THREE.BufferGeometry[]>();

  const matFor = (kind: TexKind, seed: number) => {
    const tex = paintTile(kind, seed);
    if (tex) textures.push(tex);
    const m = new THREE.MeshStandardMaterial({ map: tex ?? undefined, color: tex ? tileTint(kind) : FALLBACK[kind], roughness: 1, metalness: 0 });
    materials.push(m);
    return m;
  };
  const mats: Record<TexKind, THREE.MeshStandardMaterial> = {
    grass: matFor('grass', 1), dirt: matFor('dirt', 2), plank: matFor('plank', 3), bark: matFor('bark', 4),
    leaves: matFor('leaves', 5), stone: matFor('stone', 6), roof: matFor('roof', 7),
    coal: matFor('coal', 8), wool: matFor('wool', 9), cobble: matFor('cobble', 10),
  };
  const flat = (color: number, emissive = 0, intensity = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: intensity });
    materials.push(m);
    return m;
  };
  const glass = flat(0xffd98a, 0xffb347, 0.9); // lit windows
  const door = flat(0x4a2f17);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  materials.push(white);
  const lantern = flat(0xffe29a, 0xffb347, 1.4);
  const rune = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  materials.push(rune);

  const matByKey = new Map<string, THREE.Material>();
  const add = (key: string, m: THREE.Material, g: THREE.BufferGeometry) => {
    matByKey.set(key, m);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(g);
  };
  const block = (kind: TexKind, w: number, h: number, d: number, x: number, y: number, z: number) =>
    add(kind, mats[kind], tiledBox(w, h, d, x, y, z));
  const solid = (key: string, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) =>
    add(key, m, new THREE.BoxGeometry(w, h, d).translate(x, y, z));

  // --- ground: grass everywhere, a dirt path with stone patches down the middle ---
  const ground = new THREE.PlaneGeometry(220, 220);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 220, gu.getY(i) * 220);
  add('grass', mats.grass, ground);
  const path = new THREE.PlaneGeometry(4, 80);
  path.rotateX(-Math.PI / 2);
  const pu = path.getAttribute('uv');
  for (let i = 0; i < pu.count; i++) pu.setXY(i, pu.getX(i) * 4, pu.getY(i) * 80);
  path.translate(0, 0.02, 0);
  add('dirt', mats.dirt, path);
  const plaza = new THREE.CircleGeometry(7, 24);
  plaza.rotateX(-Math.PI / 2);
  const zu = plaza.getAttribute('uv');
  for (let i = 0; i < zu.count; i++) zu.setXY(i, zu.getX(i) * 14, zu.getY(i) * 14);
  plaza.translate(0, 0.03, 0);
  add('dirt', mats.dirt, plaza);
  for (let z = -30; z <= 30; z += 4) {
    if (Math.abs(z) < 7) continue;
    block('stone', 1.6, 0.05, 1.2, ((z * 7) % 3) - 1, 0.05, z);
  }
  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    block('stone', 1.3, 0.06, 1.3, Math.cos(ang) * 4.6, 0.06, Math.sin(ang) * 4.6);
  }

  // --- houses ---
  const house = (cx: number, cz: number, w: number, d: number, h: number, doorSide: 1 | -1) => {
    block('plank', w, h, d, cx, h / 2, cz);
    // timber frame: corner posts + a band
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) block('bark', 0.5, h + 0.1, 0.5, cx + sx * (w / 2), h / 2, cz + sz * (d / 2));
    block('bark', w + 0.2, 0.35, d + 0.2, cx, h * 0.62, cz);
    // stepped roof, ridge along z
    const layers = 4;
    for (let i = 0; i < layers; i++) {
      block('roof', w + 1.6 - i * (w / (layers + 0.5)), 0.95, d + 1.6, cx, h + 0.45 + i * 0.95, cz);
    }
    // door and windows on the side facing the path
    const fx = cx + doorSide * (w / 2 + 0.03);
    solid('door', door, 0.12, 2.2, 1.3, fx, 1.1, cz);
    solid('glass', glass, 0.1, 1.0, 1.0, fx, 2.2, cz + d / 3);
    solid('glass', glass, 0.1, 1.0, 1.0, fx, 2.2, cz - d / 3);
    colliders.push({ minX: cx - w / 2 - 0.3, maxX: cx + w / 2 + 0.3, minZ: cz - d / 2 - 0.3, maxZ: cz + d / 2 + 0.3 });
  };
  house(-14, -8, 8, 7, 4.2, 1);
  house(15, -6, 8, 8, 4.4, -1);
  house(-14, 14, 7, 7, 4, 1);
  house(14, 18, 9, 7, 4.6, -1);

  // --- trees ---
  const tree = (x: number, z: number, hgt: number) => {
    block('bark', 0.9, hgt, 0.9, x, hgt / 2, z);
    leafCanopy((cx, cy, cz) => block('leaves', 1, 1, 1, cx, cy, cz), x, z, hgt);
    colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
  };
  const treeSpots: [number, number, number][] = [
    [-24, -20, 5], [-30, -6, 6], [-26, 8, 5], [-32, 24, 6], [22, -22, 5.5], [28, -4, 6], [26, 28, 5],
    [-8, 26, 4.5], [9, 28, 5], [-20, 32, 5], [32, 14, 6], [-34, -28, 6.5], [30, -30, 6], [8, -24, 4.8],
  ];
  treeSpots.forEach(([x, z, h]) => tree(x, z, h));

  // --- lamp posts ---
  const lamp = (x: number, z: number) => {
    block('bark', 0.3, 3.4, 0.3, x, 1.7, z);
    block('bark', 1.1, 0.25, 0.25, x + 0.45, 3.35, z);
    solid('lantern', lantern, 0.5, 0.7, 0.5, x + 0.9, 3.0, z);
    colliders.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25 });
  };
  lamp(-3.2, 12);
  lamp(3.2, -12);
  lamp(-3.2, -20);
  lamp(3.2, 22);

  // --- campfire ---
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const g = new THREE.BoxGeometry(1.4, 0.25, 0.28);
    g.rotateY(a);
    g.translate(Math.cos(a) * 0.35, 0.16, Math.sin(a) * 0.35);
    add('bark', mats.bark, g);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    block('stone', 0.5, 0.35, 0.5, Math.cos(a) * 1.1, 0.18, Math.sin(a) * 1.1);
  }
  colliders.push({ minX: -1.4, maxX: 1.4, minZ: -1.4, maxZ: 1.4 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa733 });
  materials.push(flameMat);
  const flameA = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.55), flameMat);
  flameA.position.set(0, 0.7, 0);
  const flameB = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe28a }));
  flameB.position.set(0.1, 0.95, -0.05);
  const fireLight = new THREE.PointLight(0xffa24a, 6, 22, 1.6);
  fireLight.position.set(0, 1.4, 0);

  // --- the Labyrinth gate at the far north end ---
  for (const sx of [-1, 1]) {
    block('stone', 2, 7, 2, sx * 4.2, 3.5, -34);
    block('stone', 2.6, 0.6, 2.6, sx * 4.2, 7.2, -34);
  }
  block('stone', 11, 1.5, 2, 0, 7.4, -34);
  const veil = new THREE.PlaneGeometry(6.4, 6.6);
  veil.translate(0, 3.3, -34);
  add('rune', rune, veil);
  for (let i = 0; i < 5; i++) solid('glass2', lantern, 0.3, 0.3, 0.12, -4.2 + (i % 2) * 8.4, 1.2 + i * 1.2, -32.95);
  colliders.push({ minX: -5.4, maxX: -3.0, minZ: -35, maxZ: -33 }, { minX: 3.0, maxX: 5.4, minZ: -35, maxZ: -33 });

  // --- distant voxel hills so the horizon is not empty ---
  const hr = rng(99);
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2;
    const dist = 78 + hr() * 14;
    const w = 14 + hr() * 14;
    const h = 8 + hr() * 14;
    block('grass', w, h, w, Math.cos(ang) * dist, h / 2 - 1, Math.sin(ang) * dist);
  }

  // --- clouds (flat white blocks drifting slowly) ---
  const clouds = new THREE.Group();
  const cr = rng(7);
  for (let i = 0; i < 9; i++) {
    const cg: THREE.BufferGeometry[] = [];
    const cx = (cr() - 0.5) * 160;
    const cz = (cr() - 0.5) * 160;
    for (let k = 0; k < 4; k++) {
      cg.push(new THREE.BoxGeometry(7 + cr() * 7, 1.6, 4 + cr() * 4).translate(cx + k * 5, 38 + cr() * 8, cz + (cr() - 0.5) * 5));
    }
    const merged = mergeGeometries(cg, false);
    cg.forEach((g) => g.dispose());
    if (merged) clouds.add(new THREE.Mesh(merged, white));
  }
  group.add(clouds);

  // --- merge each material bucket into one mesh ---
  const allGeos: THREE.BufferGeometry[] = [];
  buckets.forEach((geos, key) => {
    const normalized = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    const merged = mergeGeometries(normalized, false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    allGeos.push(merged);
    const mesh = new THREE.Mesh(merged, matByKey.get(key)!);
    mesh.receiveShadow = key === 'grass' || key === 'dirt' || key === 'stone';
    mesh.castShadow = !['grass', 'dirt', 'rune', 'lantern', 'glass', 'glass2'].includes(key);
    group.add(mesh);
  });
  group.add(flameA, flameB, fireLight);
  allGeos.push(flameA.geometry, flameB.geometry);
  materials.push(flameB.material as THREE.Material);

  // --- Village Bell (hidden until a story beat shows it; its collider only exists while visible) ---
  const bellProp = new THREE.Group();
  bellProp.position.set(BELL[0], 0, BELL[1]);
  bellProp.visible = false;
  const bellStone = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 1 });
  const bellGold = new THREE.MeshStandardMaterial({ color: 0xf4c542, emissive: 0xc08a10, emissiveIntensity: 0.5, roughness: 0.5 });
  materials.push(bellStone, bellGold);
  const bellGeos: THREE.BufferGeometry[] = [];
  const bellPart = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    bellGeos.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    bellProp.add(mesh);
  };
  bellPart(bellStone, 0.5, 2.6, 0.5, -0.9, 1.3, 0);
  bellPart(bellStone, 0.5, 2.6, 0.5, 0.9, 1.3, 0);
  bellPart(bellStone, 2.3, 0.4, 0.5, 0, 2.8, 0);
  bellPart(bellGold, 0.9, 1.0, 0.9, 0, 2.0, 0);
  bellPart(bellGold, 0.5, 0.3, 0.5, 0, 2.65, 0);
  group.add(bellProp);
  const bellCollider = { minX: BELL[0] - 1.3, maxX: BELL[0] + 1.3, minZ: BELL[1] - 0.5, maxZ: BELL[1] + 0.5 };

  return {
    group,
    colliders,
    bounds: 42,
    props: { bell: bellProp },
    update(time: number) {
      const i = colliders.indexOf(bellCollider);
      if (bellProp.visible && i < 0) colliders.push(bellCollider);
      else if (!bellProp.visible && i >= 0) colliders.splice(i, 1);
      bellProp.rotation.z = bellProp.visible ? Math.sin(time * 3) * 0.015 : 0;
      flameA.scale.y = 1 + Math.sin(time * 9) * 0.12;
      flameB.scale.y = 1 + Math.sin(time * 13 + 1) * 0.18;
      fireLight.intensity = 6 + Math.sin(time * 11) * 0.8 + Math.sin(time * 5.3) * 0.5;
      clouds.position.x = (time * 0.6) % 40;
    },
    dispose() {
      allGeos.forEach((g) => g.dispose());
      bellGeos.forEach((g) => g.dispose());
      clouds.children.forEach((c) => (c as THREE.Mesh).geometry.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
