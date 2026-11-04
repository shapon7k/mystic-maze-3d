/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTile, tiledBox, rng, AabbCollider, Village } from './VillageBuilder';
import { makeTile } from './DarkCastleBuilder';
import { MANSION as M } from './mansionLayout';
import type { Vec2 } from './types';

import cobbleUrl from '../assets/minecraft/block/cobblestone.png';
import darkUrl from '../assets/minecraft/block/dark_oak_planks.png';
import logUrl from '../assets/minecraft/block/dark_oak_log.png';
import birchUrl from '../assets/minecraft/block/birch_planks.png';
import carpetUrl from '../assets/minecraft/block/red_wool.png';
import shelfUrl from '../assets/minecraft/block/bookshelf.png';
import leavesUrl from '../assets/minecraft/block/dark_oak_leaves.png';
import goldUrl from '../assets/minecraft/block/gold_block.png';
import furnaceUrl from '../assets/minecraft/block/furnace_front.png';

type K = 'cobble' | 'dark' | 'log' | 'birch' | 'carpet' | 'shelf' | 'leaves' | 'gold' | 'furnace' | 'grass' | 'dirt';

/**
 * Woodland Mansion for "Raid on Woodland Mansion!" (Minecraft Basics, scene `mansion`, night). Coordinates: mansionLayout.ts.
 * Real Minecraft tiles: cobblestone base, dark oak outside, birch inside, red carpet, bookshelves, dark oak leaves.
 * One storey with a stepped dark-oak roof; the hall, four side rooms, two back rooms and the Evoker's chamber have doorways;
 * the front door and the Evoker's iron door are props whose colliders exist only while they are visible.
 * Props: frontDoor / frontDoorOpen, evokerDoor / evokerDoorOpen, chest1-3 / chest1Open-3Open (items come out of chests).
 * Torches (stick + flame, one merged mesh) and 8 warm point lights.
 */
export function buildMansion(): Village {
  const group = new THREE.Group();
  group.name = 'WoodlandMansion';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<K, THREE.BufferGeometry[]>();
  const solidBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Object3D> = {};
  const gated: { c: AabbCollider; prop: string }[] = [];

  const mats = {} as Record<K, THREE.MeshStandardMaterial>;
  const defs: Record<Exclude<K, 'grass' | 'dirt'>, { url: string; color: number; tint?: number }> = {
    cobble: { url: cobbleUrl, color: 0x7a7a7a },
    dark: { url: darkUrl, color: 0x3e2a18, tint: 0xd0c8c0 },
    log: { url: logUrl, color: 0x2e2012, tint: 0xd8d0c8 },
    birch: { url: birchUrl, color: 0xc8b878 },
    carpet: { url: carpetUrl, color: 0x9a1c1c },
    shelf: { url: shelfUrl, color: 0x6a4a2a },
    leaves: { url: leavesUrl, color: 0x3f7a2a, tint: 0x4f8f35 },
    gold: { url: goldUrl, color: 0xf4c542 },
    furnace: { url: furnaceUrl, color: 0x6a6a6a },
  };
  (Object.keys(defs) as Exclude<K, 'grass' | 'dirt'>[]).forEach((k) => {
    const d = defs[k];
    const t = makeTile(d.url);
    if (t.tex) textures.push(t.tex);
    const m = new THREE.MeshStandardMaterial({ map: t.tex ?? undefined, color: t.tex ? d.tint ?? 0xffffff : d.color, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    if (k === 'leaves') m.alphaTest = 0.45; // the real leaf PNG has holes
    materials.push(m);
    mats[k] = m;
  });
  (['grass', 'dirt'] as const).forEach((k, i) => {
    const t = paintTile(k, i + 1);
    if (t) textures.push(t);
    const m = new THREE.MeshStandardMaterial({ map: t ?? undefined, color: t ? 0xffffff : k === 'grass' ? 0x55a038 : 0x846440, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    materials.push(m);
    mats[k] = m;
  });
  mats.grass.color.setHex(0x6f9a4a); // dark forest grass
  mats.dirt.color.setHex(0x9a8a78);
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    materials.push(m);
    return m;
  };
  const torchFlame = plain(0xffb347, 0xff8a1f, 2.4);
  const lanternGlow = plain(0xffd27a, 0xffa23a, 1.8);
  const iron = plain(0x8a8e98);
  const gold = plain(0xf4c542, 0xf4c542, 0.5);
  const chestGlow = plain(0xfff2b0, 0xffd86a, 1.6, 0.75);
  const windowGlow = plain(0x6a7ab0, 0x4a5a9a, 0.9);
  const purple = plain(0x5a2a7a);
  const totemMat = plain(0xf4c542, 0xffd84a, 1.2);
  const bedRed = plain(0xa02a2a);
  const bedWhite = plain(0xe8e8e8);

  const block = (k: K, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  const solid = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!solidBuckets.has(m)) solidBuckets.set(m, []);
    solidBuckets.get(m)!.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  const pbox = (g: THREE.Group, k: K | THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const geo = typeof k === 'string' ? tiledBox(w, h, d, 0, 0, 0) : new THREE.BoxGeometry(w, h, d);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, typeof k === 'string' ? mats[k] : k);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const newProp = (name: string, visible: boolean, x = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.visible = visible;
    props[name] = g;
    group.add(g);
    return g;
  };
  const collide = (x0: number, x1: number, z0: number, z1: number) => colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  const collideAt = (x: number, z: number, w: number, d = w) => collide(x - w / 2, x + w / 2, z - d / 2, z + d / 2);

  // ---- torches ----
  const flameBits: THREE.BufferGeometry[] = [];
  const torch = (x: number, y: number, z: number) => {
    block('log', 0.16, 0.7, 0.16, x, y + 0.35, z);
    flameBits.push(new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(x, y + 0.85, z));
    flameBits.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(x, y + 1.12, z));
  };
  const wallTorch = (x: number, z: number, nx: number, nz: number, y = 3.2) => {
    block('log', nx ? 0.16 : 0.4, 0.4, nz ? 0.16 : 0.4, x + nx * 0.08, y, z + nz * 0.08);
    torch(x + nx * 0.3, y - 0.2, z + nz * 0.3);
  };
  const lampPost = (x: number, z: number, h = 3) => {
    block('log', 0.35, h, 0.35, x, h / 2, z);
    block('dark', 0.9, 0.2, 0.9, x, h + 0.1, z);
    solid(lanternGlow, 0.5, 0.6, 0.5, x, h + 0.55, z);
    collideAt(x, z, 0.55);
  };

  // ---- walls: two courses (low / high), doorways with lintels ----
  const H = 6;
  const wall = (x0: number, x1: number, z0: number, z1: number, gapList: [number, number][], low: K, high: K, lowH: number, h = H) => {
    const gaps = [...gapList].sort((p, q) => p[0] - q[0]);
    const alongX = x1 - x0 >= z1 - z0;
    const a0 = alongX ? x0 : z0;
    const a1 = alongX ? x1 : z1;
    const cuts = [a0, ...gaps.flatMap(([a, b]) => [a, b]), a1];
    const put = (k: K, s0: number, s1: number, y0: number, y1: number) => {
      if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
      if (alongX) block(k, s1 - s0, y1 - y0, z1 - z0, (s0 + s1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      else block(k, x1 - x0, y1 - y0, s1 - s0, (x0 + x1) / 2, (y0 + y1) / 2, (s0 + s1) / 2);
    };
    for (let i = 0; i < cuts.length; i += 2) {
      const s0 = cuts[i];
      const s1 = cuts[i + 1];
      if (s1 - s0 < 0.05) continue;
      put(low, s0, s1, 0, lowH);
      put(high, s0, s1, lowH, h);
      if (alongX) collide(s0, s1, z0, z1);
      else collide(x0, x1, s0, s1);
    }
    for (const [a, b] of gaps) put(high, a, b, 4.2, h); // lintel
  };

  const S = M.shell;
  // ---- ground, trail ----
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  buckets.set('grass', [ground]);
  const pr = rng(33);
  let ti = 0;
  for (let i = 1; i < M.trail.length; i++) {
    const [ax, az] = M.trail[i - 1];
    const [bx, bz] = M.trail[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.1));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      block('dirt', 2.8 + (pr() - 0.5) * 0.5, 0.07, 2.8 + (pr() - 0.5) * 0.5, ax + (bx - ax) * t + (pr() - 0.5) * 0.4, 0.03 + (ti++ % 6) * 0.007, az + (bz - az) * t + (pr() - 0.5) * 0.4);
    }
  }

  // ---- porch, steps, lantern posts ----
  block('cobble', 9, 0.5, 3.4, 0, 0.25, 14.8);
  block('cobble', 7, 0.3, 1.2, 0, 0.15, 16.9);
  for (const sx of [-3.8, 3.8]) lampPost(sx, 15.6);
  for (const sx of [-1, 1]) {
    block('log', 0.9, 6.4, 0.9, sx * 2.9, 3.2, 13.4); // door-frame pillars
    collideAt(sx * 2.9, 13.4, 1.0);
  }
  block('dark', 6.8, 0.8, 0.9, 0, 6.0, 13.4); // lintel
  solid(lanternGlow, 0.5, 0.6, 0.5, 0, 5.2, 13.5);

  // ---- outer walls: cobblestone base, dark oak above, log corner posts and ribs, glowing windows ----
  wall(S.x0 - 1, S.x1 + 1, S.z1, S.z1 + 1, [[-M.frontDoor.half, M.frontDoor.half]], 'cobble', 'dark', 1.6);
  wall(S.x0 - 1, S.x1 + 1, S.z0 - 1, S.z0, [], 'cobble', 'dark', 1.6);
  wall(S.x0 - 1, S.x0, S.z0, S.z1, [], 'cobble', 'dark', 1.6);
  wall(S.x1, S.x1 + 1, S.z0, S.z1, [], 'cobble', 'dark', 1.6);
  for (const [x, z] of [[S.x0 - 1, S.z0 - 1], [S.x1 + 1, S.z0 - 1], [S.x0 - 1, S.z1 + 1], [S.x1 + 1, S.z1 + 1]] as [number, number][]) block('log', 1.5, H + 0.5, 1.5, x, (H + 0.5) / 2, z);
  for (let x = -18; x <= 18; x += 6) {
    if (Math.abs(x) < 3) continue;
    block('log', 0.8, H, 0.5, x, H / 2, S.z1 + 1.2); // ribs on the front
    block('log', 0.8, H, 0.5, x, H / 2, S.z0 - 1.2);
    solid(windowGlow, 1.6, 1.8, 0.2, x + 3, 3.4, S.z1 + 1.05);
    solid(windowGlow, 1.6, 1.8, 0.2, x + 3, 3.4, S.z0 - 1.05);
  }
  for (const side of [-1, 1]) for (let z = 8; z >= -22; z -= 6) {
    block('log', 0.5, H, 0.8, side * (S.x1 + 1.2), H / 2, z);
    solid(windowGlow, 0.2, 1.8, 1.6, side * (S.x1 + 1.05), 3.4, z - 3);
  }
  // front door (double leaf, closed) and open leaves
  const fd = M.frontDoor;
  const frontDoor = newProp('frontDoor', true);
  pbox(frontDoor, 'dark', fd.half * 2, 4.2, 0.4, 0, 2.1, fd.z);
  pbox(frontDoor, iron, fd.half * 2, 0.2, 0.5, 0, 1.2, fd.z);
  pbox(frontDoor, iron, fd.half * 2, 0.2, 0.5, 0, 3.1, fd.z);
  pbox(frontDoor, gold, 0.2, 0.3, 0.1, -0.35, 2.0, fd.z + 0.25);
  pbox(frontDoor, gold, 0.2, 0.3, 0.1, 0.35, 2.0, fd.z + 0.25);
  gated.push({ c: { minX: -fd.half, maxX: fd.half, minZ: fd.z - 0.5, maxZ: fd.z + 0.5 }, prop: 'frontDoor' });
  const frontOpen = newProp('frontDoorOpen', false);
  pbox(frontOpen, 'dark', 0.4, 4.2, 2.0, -fd.half - 0.2, 2.1, fd.z + 1.1);
  pbox(frontOpen, 'dark', 0.4, 4.2, 2.0, fd.half + 0.2, 2.1, fd.z + 1.1);

  // ---- floors, ceiling, carpet ----
  block('birch', 42, 0.1, 37, 0, 0.03, -6.5);
  block('dark', 12.4, 0.12, 36.8, 0, 0.05, -6.5);
  block('carpet', 2.6, 0.06, 36, 0, 0.12, -6.5);
  block('dark', 44, 0.3, 39, 0, H + 0.15, -6.5); // ceiling

  // ---- interior walls (birch below, dark oak above) ----
  const IW = 0.3;
  const hd = M.hallDoors;
  for (const sgn of [-1, 1]) {
    const x0 = sgn < 0 ? -6.5 - IW : 6.5 - IW;
    wall(x0, x0 + IW * 2, S.z0, S.z1, [hd.front, hd.middle], 'birch', 'dark', 3.2); // hall side walls, z -25..12
    const a = sgn < 0 ? -21 : 6.8;
    const b = sgn < 0 ? -6.8 : 21;
    wall(a, b, -0.3, 0.3, [], 'birch', 'dark', 3.2); // library / armory, dining / kitchen
    const back = sgn < 0 ? M.backDoors.west : M.backDoors.east;
    wall(a, b, -12.8, -12.2, [back as [number, number]], 'birch', 'dark', 3.2); // armory / barracks, kitchen / treasure room
  }
  const ev = M.evokerDoor;
  wall(-6.2, 6.2, ev.z - 0.3, ev.z + 0.3, [[-ev.half, ev.half]], 'cobble', 'dark', 3.2); // the chamber's wall, iron door gap
  const evokerDoor = newProp('evokerDoor', true);
  for (let i = -2; i <= 2; i++) pbox(evokerDoor, iron, 0.14, 3.8, 0.14, i * 0.5, 1.9, ev.z);
  pbox(evokerDoor, iron, ev.half * 2, 0.14, 0.14, 0, 1.0, ev.z);
  pbox(evokerDoor, iron, ev.half * 2, 0.14, 0.14, 0, 3.0, ev.z);
  pbox(evokerDoor, purple, 0.4, 0.4, 0.2, 0, 2.0, ev.z + 0.1);
  gated.push({ c: { minX: -ev.half, maxX: ev.half, minZ: ev.z - 0.5, maxZ: ev.z + 0.5 }, prop: 'evokerDoor' });
  newProp('evokerDoorOpen', false);

  // ---- great hall: pillars with torches, hanging lanterns, banners ----
  for (const z of [8, 0, -8]) for (const sx of [-4.5, 4.5]) {
    block('log', 1.0, H, 1.0, sx, H / 2, z);
    collideAt(sx, z, 1.2);
    wallTorch(sx - Math.sign(sx) * 0.5, z, -Math.sign(sx), 0, 2.8);
  }
  for (const z of [10, 2, -6]) solid(lanternGlow, 0.5, 0.6, 0.5, 0, 5.4, z);
  for (const x of [-3.2, 3.2]) wallTorch(x, S.z1 - 0.1, 0, -1, 2.8); // by the front door (inside)

  // ---- library (west front): shelves, a reading table, the Iron Key chest ----
  block('shelf', 0.8, 3.6, 8.2, -20.6, 1.8, 5.2); // west wall, z 1.1..9.3
  collide(-21, -20.2, 1.1, 9.3);
  block('shelf', 12, 3.6, 0.8, -13.6, 1.8, 0.8); // north wall (the cross wall)
  collide(-19.6, -7.6, 0.4, 1.2);
  block('shelf', 0.8, 3.6, 5, -7.6, 1.8, 2.6); // beside the hall door
  collide(-8, -7.2, 0.1, 3.1);
  block('dark', 3.2, 0.9, 1.4, -13, 0.45, 6);
  collideAt(-13, 6, 3.3, 1.5);
  
  wallTorch(-21, 4, 1, 0, 2.8);
  wallTorch(-21, 9.6, 1, 0, 2.8);
  // ---- dining room (east front): long table, chairs, the Golden Apple chest ----
  block('dark', 6.4, 0.9, 1.4, 13, 0.45, 6);
  collideAt(13, 6, 6.5, 1.5);
  for (const x of [10.6, 13, 15.4]) for (const z of [4.4, 7.6]) block('birch', 0.6, 0.5, 0.6, x, 0.25, z);
  block('shelf', 12, 3.6, 0.8, 13.6, 1.8, 0.8);
  collide(7.6, 19.6, 0.4, 1.2);
  wallTorch(21, 4, -1, 0, 2.8);
  wallTorch(21, 9.6, -1, 0, 2.8);
  // ---- armory (west middle): weapon racks, anvil, barrels ----
  block('log', 0.6, 2.4, 8, -20.7, 1.2, -6);
  collide(-21, -20.4, -10, -2);
  for (let i = 0; i < 5; i++) solid(iron, 0.1, 1.6, 0.14, -20.3, 1.5, -2.6 - i * 1.5);
  block('cobble', 1.4, 0.9, 1.0, -13, 0.45, -3.4);
  collideAt(-13, -3.4, 1.5, 1.1);
  for (const [x, z] of [[-8.2, -2], [-8.2, -3.2], [-8.2, -10.8]] as [number, number][]) {
    block('dark', 0.9, 1.1, 0.9, x, 0.55, z);
    collideAt(x, z, 1.0);
  }
  wallTorch(-21, -6, 1, 0, 2.8);
  // ---- kitchen (east middle): furnaces, counter, barrels ----
  for (let i = 0; i < 4; i++) {
    block('furnace', 1, 1, 1, 20.5, 0.5, -2.6 - i * 1.6);
    collide(20, 21, -3.1 - i * 1.6, -2.1 - i * 1.6);
  }
  block('dark', 5, 0.9, 1.2, 12, 0.45, -3.6);
  collideAt(12, -3.6, 5.1, 1.3);
  for (const [x, z] of [[8.2, -2], [8.2, -3.2], [8.2, -10.8]] as [number, number][]) {
    block('dark', 0.9, 1.1, 0.9, x, 0.55, z);
    collideAt(x, z, 1.0);
  }
  wallTorch(21, -6, -1, 0, 2.8);
  // ---- barracks (west back): beds ----
  for (const x of [-18, -14, -10]) {
    solid(bedWhite, 1.2, 0.5, 2, x, 0.5, -23);
    solid(bedRed, 1.2, 0.2, 1.1, x, 0.85, -23.5);
    collideAt(x, -23, 1.4, 2.1);
  }
  wallTorch(-21, -19, 1, 0, 2.8);
  // ---- treasure room (east back): gold, decoration chests ----
  for (const [x, z] of [[18, -23], [19.2, -23], [18.6, -21.8]] as [number, number][]) {
    block('gold', 1, 1, 1, x, 0.5, z);
    collideAt(x, z, 1.1);
  }
  for (const [x, z] of [[9, -23.8], [11, -23.8]] as [number, number][]) {
    block('dark', 1.3, 0.8, 0.9, x, 0.4, z);
    solid(gold, 0.2, 0.2, 0.1, x, 0.65, z + 0.5);
    collideAt(x, z, 1.4, 1.0);
  }
  wallTorch(21, -19, -1, 0, 2.8);
  // ---- Evoker's chamber: pillars, dais, banners ----
  for (const z of [-15, -21]) for (const sx of [-4.6, 4.6]) {
    block('log', 1.0, H, 1.0, sx, H / 2, z);
    collideAt(sx, z, 1.2);
    wallTorch(sx - Math.sign(sx) * 0.5, z, -Math.sign(sx), 0, 2.8);
  }
  block('dark', 8, 0.3, 5, 0, 0.2, -21.5); // dais
  block('carpet', 2.2, 0.06, 12, 0, 0.42 - 0.15, -19);
  for (const x of [-3, 3]) solid(purple, 1.4, 2.6, 0.1, x, 3.8, S.z0 - 0.1 + 0.2);
  // the Totem of Undying shrine in the middle of the dais (decoration; the real totem is in the chest)
  solid(totemMat, 0.3, 0.9, 0.3, 0, 0.9, -23.4);

  // ---- chests (closed / open pairs) ----
  const chestRunes: Record<number, THREE.Material> = { 1: plain(0xc0c4d0, 0xc0c4d0, 0.4), 2: plain(0xffd84a, 0xffb800, 0.6), 3: totemMat };
  ([1, 2, 3] as const).forEach((i) => {
    const [x, z] = M.chests[i].chest;
    const mk = (g: THREE.Group, open: boolean) => {
      pbox(g, 'dark', 1.3, 0.75, 0.9, 0, 0.38, 0);
      pbox(g, iron, 1.36, 0.14, 0.96, 0, 0.62, 0);
      pbox(g, iron, 0.14, 0.76, 0.96, -0.45, 0.38, 0);
      pbox(g, iron, 0.14, 0.76, 0.96, 0.45, 0.38, 0);
      const lid = pbox(g, 'dark', 1.3, 0.3, 0.9, 0, 0.9, 0);
      if (open) {
        lid.position.set(0, 1.22, -0.55);
        lid.rotation.x = -1.7;
        pbox(g, chestGlow, 1.0, 0.1, 0.6, 0, 0.78, 0);
        pbox(g, chestRunes[i], 0.3, 0.4, 0.2, 0, 1.15, 0.05); // the item inside
      } else {
        pbox(g, gold, 0.2, 0.22, 0.08, 0, 0.8, 0.47);
      }
    };
    mk(newProp('chest' + i, true, x, z), false);
    mk(newProp('chest' + i + 'Open', false, x, z), true);
    collideAt(x, z, 1.5, 1.1);
  });

  // ---- stepped dark oak roof, chimneys ----
  for (let i = 0; i < 11; i++) {
    const hx = 23.5 - i * 1.9;
    const hz = 20.75 - i * 1.9;
    if (hx < 1 || hz < 1) break;
    block('dark', hx * 2, 0.9, hz * 2, 0, H + 0.3 + 0.45 + i * 0.9, -6.25);
  }
  for (const [x, z] of [[-14, -16], [15, -4]] as [number, number][]) {
    block('cobble', 1.8, 12, 1.8, x, 6, z);
    block('cobble', 2.2, 0.4, 2.2, x, 12.2, z);
  }

  // ---- the dark forest: trees (dark oak with a wide flat crown) never on the trail, porch or mansion ----
  const spots: { x: number; z: number }[] = [];
  const spaced = (x: number, z: number, d: number) => spots.every((t) => Math.hypot(t.x - x, t.z - z) >= d);
  const segDist = (px: number, pz: number, a: Vec2, b: Vec2) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
    return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
  };
  const nearTrail = (x: number, z: number, m: number) => M.trail.some((p, i) => i > 0 && segDist(x, z, M.trail[i - 1], p) < m);
  const blocked = (x: number, z: number, pad = 0) =>
    nearTrail(x, z, 3.6 + pad) || (x > -27 - pad && x < 27 + pad && z > -31 - pad && z < 19 + pad) || Math.hypot(x - M.spawn[0], z - 38) < 6 + pad;
  const tree = (x: number, z: number, h: number) => {
    block('log', 1.8, h, 1.8, x, h / 2, z);
    block('leaves', 7, 1, 7, x, h + 0.5, z);
    block('leaves', 5, 1, 5, x, h + 1.5, z);
    block('leaves', 3, 1, 3, x, h + 2.5, z);
    block('leaves', 9, 1, 9, x, h - 0.5, z);
    collideAt(x, z, 2.0);
    spots.push({ x, z });
  };
  const tr = rng(20261103);
  for (let gx = -38; gx <= 38; gx += 7) for (let gz = -38; gz <= 38; gz += 7) {
    const x = gx + (tr() - 0.5) * 4.5;
    const z = gz + (tr() - 0.5) * 4.5;
    const h = 4.6 + tr() * 2;
    if (tr() < 0.18 || blocked(x, z, 1.5) || !spaced(x, z, 5)) continue;
    tree(x, z, h);
  }
  // a few small plants and rocks, ferns by the trail (no collision, decoration only)
  const fr = rng(77);
  const fern = plain(0x2f6a22);
  for (let i = 0; i < 40; i++) {
    const x = (fr() - 0.5) * 78;
    const z = 14 + fr() * 26;
    if (nearTrail(x, z, 1.6) || Math.abs(x) > 40) continue;
    solid(fern, 0.5, 0.45, 0.5, x, 0.22, z);
  }

  // ---- lights: 8 warm points (they shine through walls, so every room is lit by the hall and its neighbours) ----
  const warm = (x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(0xffa24a, i, d, 1.3);
    l.position.set(x, y, z);
    return l;
  };
  const lights = [warm(0, 4.5, 18, 9, 22), warm(0, 4.5, 5, 9, 24), warm(0, 4.5, -8, 9, 24), warm(0, 4.5, -20, 9, 22), warm(-14, 4.5, 2, 8, 22), warm(14, 4.5, 2, 8, 22), warm(-13, 4.5, -18, 7, 18), warm(13, 4.5, -18, 7, 18)];
  const base = [9, 9, 9, 9, 8, 8, 7, 7];
  group.add(...lights);

  // ---- merge ----
  if (flameBits.length) {
    const fm = mergeGeometries(flameBits, false);
    flameBits.forEach((g) => g.dispose());
    if (fm) {
      geometries.push(fm);
      group.add(new THREE.Mesh(fm, torchFlame));
    }
  }
  const mergeInto = (geos: THREE.BufferGeometry[], mat: THREE.Material, receive: boolean, cast: boolean) => {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.receiveShadow = receive;
    mesh.castShadow = cast;
    group.add(mesh);
  };
  buckets.forEach((geos, k) => mergeInto(geos, mats[k], k === 'grass' || k === 'dirt' || k === 'cobble' || k === 'birch' || k === 'dark', k !== 'grass' && k !== 'dirt'));
  solidBuckets.forEach((geos, m) => mergeInto(geos, m, false, true));

  const live = colliders;
  for (const g of gated) if (props[g.prop].visible) live.push(g.c);

  return {
    group,
    colliders: live,
    bounds: M.bounds,
    props,
    update(t: number) {
      lights.forEach((l, i) => (l.intensity = base[i] + Math.sin(t * (6 + i) + i) * 0.7 + Math.sin(t * 2.7 + i * 2) * 0.4));
      torchFlame.emissiveIntensity = 2.4 + Math.sin(t * 9) * 0.3;
      for (const g of gated) {
        const on = props[g.prop].visible;
        const idx = live.indexOf(g.c);
        if (on && idx < 0) live.push(g.c);
        if (!on && idx >= 0) live.splice(idx, 1);
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
    },
  };
}
