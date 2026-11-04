/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tiledBox, rng, AabbCollider, Village } from './VillageBuilder';
import { makeTile } from './DarkCastleBuilder';
import { TEMPLE as T } from './templeLayout';
import type { Vec2 } from './types';

import sandUrl from '../assets/minecraft/block/sand.png';
import sandstoneUrl from '../assets/minecraft/block/sandstone.png';
import cutUrl from '../assets/minecraft/block/cut_sandstone.png';
import chisUrl from '../assets/minecraft/block/chiseled_sandstone.png';
import orangeUrl from '../assets/minecraft/block/orange_terracotta.png';
import blueUrl from '../assets/minecraft/block/blue_terracotta.png';
import redSandUrl from '../assets/minecraft/block/red_sandstone.png';
import tntUrl from '../assets/minecraft/block/tnt_side.png';
import cactusUrl from '../assets/minecraft/block/cactus_side.png';
import stoneUrl from '../assets/minecraft/block/stone.png';
import plankUrl from '../assets/minecraft/block/dark_oak_planks.png';

type K = 'sand' | 'stone' | 'cut' | 'chis' | 'orange' | 'blue' | 'red' | 'tnt' | 'cactus' | 'plate' | 'plank';
const URLS: Record<K, string> = { sand: sandUrl, stone: sandstoneUrl, cut: cutUrl, chis: chisUrl, orange: orangeUrl, blue: blueUrl, red: redSandUrl, tnt: tntUrl, cactus: cactusUrl, plate: stoneUrl, plank: plankUrl };
const FALLBACK: Record<K, number> = { sand: 0xdfd2a0, stone: 0xd8c690, cut: 0xdccb98, chis: 0xd6c48e, orange: 0xa5582f, blue: 0x4a5a7a, red: 0xa0522d, tnt: 0xb03a2a, cactus: 0x3f7a2a, plate: 0x8a8a8a, plank: 0x4a3420 };

/**
 * Desert temple for "Secret of the Desert Temple" (Minecraft Basics, scene `temple`, dusk). Coordinates: templeLayout.ts.
 * Sandstone pyramid with a stepped roof, chiseled bands, orange / blue terracotta floor, two front towers, cacti outside.
 * Props: vaultDoor / vaultDoorOpen (collider only while visible), chest1-5 / chest1Open-5Open, tnt (TNT blocks under the plate), blast (explosion).
 * Torches (one merged flame mesh) and 5 warm point lights.
 */
export function buildTemple(): Village {
  const group = new THREE.Group();
  group.name = 'DesertTemple';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<K, THREE.BufferGeometry[]>();
  const solidBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Group> = {};
  const gated: { c: AabbCollider; prop: string }[] = [];

  const mats = {} as Record<K, THREE.MeshStandardMaterial>;
  (Object.keys(URLS) as K[]).forEach((k) => {
    const t = makeTile(URLS[k]);
    if (t.tex) textures.push(t.tex);
    const tint = k === 'sand' ? 0xe6d8a8 : 0xffffff;
    const m = new THREE.MeshStandardMaterial({ map: t.tex ?? undefined, color: t.tex ? tint : FALLBACK[k], roughness: 1, metalness: 0 });
    materials.push(m);
    mats[k] = m;
  });
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    materials.push(m);
    return m;
  };
  const torchFlame = plain(0xffb347, 0xff8a1f, 2.4);
  const iron = plain(0x8a8e98);
  const gold = plain(0xf4c542, 0xf4c542, 0.5);
  const chestGlow = plain(0xfff2b0, 0xffd86a, 1.6, 0.75);
  const bush = plain(0x6a5a2a);
  const blastMat = plain(0xff9a2a, 0xff6a10, 2.2, 0.7);
  const smokeMat = plain(0x4a4a4a, 0, 0, 0.6);
  const itemMat: Record<number, THREE.Material> = { 1: plain(0xe8c040, 0xd0a020, 0.6), 2: plain(0xc03a5a, 0xa02040, 0.6), 3: plain(0x5ae0e8, 0x2ac0c8, 0.8), 4: plain(0xffd84a, 0xffb800, 0.7), 5: plain(0x3a8a7a, 0x2a6a5a, 0.7) };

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

  const flameBits: THREE.BufferGeometry[] = [];
  const wallTorch = (x: number, z: number, nx: number, nz: number, y = 3) => {
    block('plank', nx ? 0.16 : 0.4, 0.4, nz ? 0.16 : 0.4, x + nx * 0.08, y, z + nz * 0.08);
    const tx = x + nx * 0.3;
    const tz = z + nz * 0.3;
    block('plank', 0.16, 0.7, 0.16, tx, y - 0.2 + 0.35, tz);
    flameBits.push(new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(tx, y + 0.65, tz));
    flameBits.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(tx, y + 0.92, tz));
  };

  const H = 6;
  const wall = (x0: number, x1: number, z0: number, z1: number, gaps: [number, number][] = [], low: K = 'stone') => {
    const alongX = x1 - x0 >= z1 - z0;
    const a0 = alongX ? x0 : z0;
    const a1 = alongX ? x1 : z1;
    const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
    const cuts = [a0, ...sorted.flatMap(([a, b]) => [a, b]), a1];
    const put = (k: K, s0: number, s1: number, y0: number, y1: number) => {
      if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
      if (alongX) block(k, s1 - s0, y1 - y0, z1 - z0, (s0 + s1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      else block(k, x1 - x0, y1 - y0, s1 - s0, (x0 + x1) / 2, (y0 + y1) / 2, (s0 + s1) / 2);
    };
    for (let i = 0; i < cuts.length; i += 2) {
      const s0 = cuts[i];
      const s1 = cuts[i + 1];
      if (s1 - s0 < 0.05) continue;
      put(low, s0, s1, 0, H);
      put('chis', s0, s1, 3.2, 3.7);
      if (alongX) collide(s0, s1, z0, z1);
      else collide(x0, x1, s0, s1);
    }
    for (const [a, b] of sorted) put('cut', a, b, 4.3, H); // lintel
  };

  // ---- ground: desert sand ----
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  buckets.set('sand', [ground]);

  // ---- trail of packed sand and the entrance stairs (flat, walkable) ----
  const pr = rng(91);
  for (let i = 1; i < T.trail.length; i++) {
    const [ax, az] = T.trail[i - 1];
    const [bx, bz] = T.trail[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.2));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      block('stone', 2.4 + (pr() - 0.5) * 0.4, 0.05, 2.4 + (pr() - 0.5) * 0.4, ax + (bx - ax) * t + (pr() - 0.5) * 0.4, 0.03, az + (bz - az) * t + (pr() - 0.5) * 0.4);
    }
  }
  for (let i = 0; i < 3; i++) block('cut', 7 - i * 0.6, 0.1 + 0.05 * i, 1.2, 0, 0.05, 5.2 + (2 - i) * 1.2 - 0.6 + 1.2);

  // ---- outer walls and the entrance ----
  const S = T.shell;
  wall(S.x0, S.x1, S.z1 - 1, S.z1, [[-T.entrance.half, T.entrance.half]]);
  wall(S.x0, S.x1, S.z0, S.z0 + 1);
  wall(S.x0, S.x0 + 1, S.z0 + 1, S.z1 - 1);
  wall(S.x1 - 1, S.x1, S.z0 + 1, S.z1 - 1);
  for (const sx of [-1, 1]) {
    // front towers with a chiseled cap
    block('stone', 3, 9, 3, sx * 9.6, 4.5, 2.6);
    block('chis', 3.3, 0.8, 3.3, sx * 9.6, 9.4, 2.6);
    block('cut', 2.2, 1.4, 2.2, sx * 9.6, 10.5, 2.6);
    collideAt(sx * 9.6, 2.6, 3.2);
    block('chis', 1.2, 4.4, 0.4, sx * 2.4, 2.2, S.z1 + 0.1); // columns beside the doorway
    block('orange', 0.9, 0.9, 0.3, sx * 2.4, 1.0, S.z1 + 0.35);
    wallTorch(sx * 3.4, S.z1 + 0.15, 0, 1, 3);
  }
  // ---- stepped pyramid roof ----
  block('cut', 23.4, 0.3, 24.4, 0, H + 0.15, -7.5);
  for (let i = 0; i < 11; i++) {
    const hx = 11.5 - i * 1.0;
    const hz = 12 - i * 1.0;
    if (hx < 1) break;
    block(i % 3 === 2 ? 'chis' : 'stone', hx * 2, 1, hz * 2, 0, H + 0.3 + 0.5 + i, -7.5);
  }
  block('orange', 2, 0.6, 2, 0, H + 0.3 + 11.3, -7.5); // gilded tip

  // ---- floor: sandstone with the terracotta mosaic ----
  block('cut', 21, 0.1, 23, 0, 0.03, -7.5);
  block('orange', 2.2, 0.06, 13, 0, 0.1, -3.5); // hall runner
  for (const z of [2, -2, -6]) block('blue', 1.2, 0.07, 1.2, 0, 0.11, z);
  block('blue', 11, 0.06, 7, 0, 0.1, -14.5); // chamber floor
  block('orange', 3.4, 0.07, 3.4, 0, 0.12, T.plate[1]);

  // ---- interior walls ----
  wall(-4.6, -4, -10, 3, [T.sideDoor]); // hall west wall
  wall(4, 4.6, -10, 3, [T.sideDoor]); // hall east wall
  wall(-10, 10, -10.6, -10, [[-T.vaultDoor.half, T.vaultDoor.half]], 'cut'); // north wall, vault door
  wall(-6.6, -6, -18, -10.6, [], 'cut'); // chamber walls
  wall(6, 6.6, -18, -10.6, [], 'cut');
  block('stone', 3.4, H, 7.4, -8.3, H / 2, -14.3); // solid fill beside the chamber (not reachable)
  block('stone', 3.4, H, 7.4, 8.3, H / 2, -14.3);
  // pillars (hall)
  for (const z of [1, -5]) for (const sx of [-2.9, 2.9]) {
    block('chis', 0.9, H, 0.9, sx, H / 2, z);
    collideAt(sx, z, 1.1);
    wallTorch(sx - Math.sign(sx) * 0.45, z, -Math.sign(sx), 0, 2.8);
  }
  wallTorch(-1, -9.9, 0, 1, 3);
  wallTorch(1, -9.9, 0, 1, 3);
  // vault door
  const vd = T.vaultDoor;
  const vaultDoor = newProp('vaultDoor', true);
  pbox(vaultDoor, 'chis', vd.half * 2, 4.3, 0.4, 0, 2.15, vd.z);
  pbox(vaultDoor, gold, 0.5, 0.5, 0.12, 0, 2.2, vd.z + 0.25);
  gated.push({ c: { minX: -vd.half, maxX: vd.half, minZ: vd.z - 0.5, maxZ: vd.z + 0.5 }, prop: 'vaultDoor' });
  const vaultOpen = newProp('vaultDoorOpen', false);
  pbox(vaultOpen, 'chis', 0.4, 4.3, 1.2, -vd.half - 0.2, 2.15, vd.z);
  pbox(vaultOpen, 'chis', 0.4, 4.3, 1.2, vd.half + 0.2, 2.15, vd.z);

  // ---- west room: sleeping benches; east room: pottery shelves (decoration) ----
  block('stone', 0.8, 1.2, 5, -9.5, 0.6, -6.6);
  collide(-9.9, -9.1, -9.1, -4.1);
  block('stone', 0.8, 1.2, 5, 9.5, 0.6, -6.6);
  collide(9.1, 9.9, -9.1, -4.1);
  for (const [x, z] of [[-9.4, 2.2], [9.4, 2.2]] as [number, number][]) {
    block('red', 1, 1, 1, x, 0.5, z);
    collideAt(x, z, 1.1);
  }
  for (const sx of [-1, 1]) {
    wallTorch(sx * 9.9, -2.5, -sx, 0, 2.8);
    wallTorch(sx * 4.7, -2.5 - 3, sx, 0, 2.8);
  }

  // ---- the pressure plate, its TNT (hidden until the trap goes off) and the blast ----
  const [px, pz] = T.plate;
  block('plate', 1.1, 0.12, 1.1, px, 0.2, pz);
  const tnt = newProp('tnt', false, px, pz);
  for (const [x, z] of [[-1.6, -1.6], [0, -1.6], [1.6, -1.6], [-1.6, 0], [1.6, 0], [-1.6, 1.6], [0, 1.6], [1.6, 1.6]] as [number, number][]) pbox(tnt, 'tnt', 1.2, 1.2, 1.2, x, 0.7, z);
  const blast = newProp('blast', false, px, pz);
  pbox(blast, blastMat, 9, 7, 9, 0, 3.5, 0);
  pbox(blast, blastMat, 5, 11, 5, 0, 5.5, 0);
  pbox(blast, smokeMat, 12, 4, 12, 0, 9, 0);

  // ---- chests ----
  ([1, 2, 3, 4, 5] as const).forEach((i) => {
    const [x, z] = T.chests[i].chest;
    const mk = (g: THREE.Group, open: boolean) => {
      pbox(g, 'plank', 1.3, 0.75, 0.9, 0, 0.38, 0);
      pbox(g, iron, 1.36, 0.14, 0.96, 0, 0.62, 0);
      pbox(g, iron, 0.14, 0.76, 0.96, -0.45, 0.38, 0);
      pbox(g, iron, 0.14, 0.76, 0.96, 0.45, 0.38, 0);
      const lid = pbox(g, 'plank', 1.3, 0.3, 0.9, 0, 0.9, 0);
      if (open) {
        lid.position.set(0, 1.22, -0.55);
        lid.rotation.x = -1.7;
        pbox(g, chestGlow, 1.0, 0.1, 0.6, 0, 0.78, 0);
        pbox(g, itemMat[i], 0.3, 0.4, 0.2, 0, 1.15, 0.05);
      } else pbox(g, gold, 0.2, 0.22, 0.08, 0, 0.8, 0.47);
    };
    const closed = newProp('chest' + i, true, x, z);
    mk(closed, false);
    const open = newProp('chest' + i + 'Open', false, x, z);
    mk(open, true);
    // chests face the room's centre
    closed.rotation.y = open.rotation.y = x < -1 ? Math.PI / 2 : x > 1 ? -Math.PI / 2 : z < -16 ? 0 : 0;
    collideAt(x, z, 1.5, 1.1);
  });

  // ---- the desert: cacti and rocks, never on the trail or around the temple ----
  const spots: Vec2[] = [];
  const nearTrail = (x: number, z: number, m: number) =>
    T.trail.some((p, i) => {
      if (!i) return false;
      const a = T.trail[i - 1];
      const dx = p[0] - a[0];
      const dz = p[1] - a[1];
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) < m;
    });
  const blocked = (x: number, z: number) => nearTrail(x, z, 3) || (x > -15 && x < 15 && z > -24 && z < 14) || Math.hypot(x - T.spawn[0], z - 38) < 5;
  const cr = rng(2026);
  for (let gx = -38; gx <= 38; gx += 6) for (let gz = -38; gz <= 38; gz += 6) {
    const x = gx + (cr() - 0.5) * 4;
    const z = gz + (cr() - 0.5) * 4;
    const kind = cr();
    if (cr() < 0.35 || blocked(x, z) || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 4)) continue;
    spots.push([x, z]);
    if (kind < 0.5) {
      const h = 1.6 + cr() * 1.8;
      block('cactus', 0.9, h, 0.9, x, h / 2, z);
      if (h > 2.4) block('cactus', 0.7, 0.8, 0.7, x + 0.8, h * 0.55, z);
      collideAt(x, z, 1.2);
    } else if (kind < 0.8) {
      const s = 1.4 + cr() * 1.2;
      block('red', s, s * 0.8, s, x, s * 0.4, z);
      block('red', s * 0.6, s * 0.5, s * 0.6, x + s * 0.5, s * 1.0, z);
      collideAt(x, z, s + 0.3);
    } else solid(bush, 0.6, 0.4, 0.6, x, 0.2, z);
  }
  for (let i = 0; i < 20; i++) {
    const x = (cr() - 0.5) * 80;
    const z = (cr() - 0.5) * 80;
    if (!blocked(x, z)) solid(bush, 0.5, 0.3, 0.5, x, 0.15, z);
  }

  // ---- lights ----
  const warm = (x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(0xffa850, i, d, 1.3);
    l.position.set(x, y, z);
    return l;
  };
  const lights = [warm(0, 4.5, 6, 6, 14), warm(0, 4.5, -2, 9, 18), warm(-7, 4.5, -3, 7, 14), warm(7, 4.5, -3, 7, 14), warm(0, 4.5, -14, 9, 18)];
  const base = [6, 9, 7, 7, 9];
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
  const mergeInto = (geos: THREE.BufferGeometry[], mat: THREE.Material, shadow: boolean) => {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.receiveShadow = shadow;
    group.add(mesh);
  };
  buckets.forEach((geos, k) => mergeInto(geos, mats[k], true));
  solidBuckets.forEach((geos, m) => mergeInto(geos, m, false));

  const live = colliders;
  for (const g of gated) if (props[g.prop].visible) live.push(g.c);

  return {
    group,
    colliders: live,
    bounds: T.bounds,
    props,
    update(t: number) {
      lights.forEach((l, i) => (l.intensity = base[i] + Math.sin(t * (6 + i) + i) * 0.6 + Math.sin(t * 2.7 + i * 2) * 0.3));
      torchFlame.emissiveIntensity = 2.4 + Math.sin(t * 9) * 0.3;
      if (props.tnt.visible) props.tnt.position.y = Math.sin(t * 22) * 0.04; // the TNT trembles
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
