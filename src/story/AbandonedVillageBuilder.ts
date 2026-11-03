/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTile, tiledBox, rng, TexKind, AabbCollider, Village, tileTint } from './VillageBuilder';
import { ABANDONED as A } from './abandonedLayout';
import type { Vec2 } from './types';

/**
 * MAP 2: The Abandoned Village, built for "The Lost Princess" level 2 (scene `abandoned`, dusk).
 * One bounded 84 m square (x east, z south, bounds +-42), deterministic, coordinates in abandonedLayout.ts.
 * South to north: dead-tree approach, crooked entrance arch, main street between eight ruined houses, plaza with a
 * dry well (monsters), the wounded soldier's camp-fire, a market shed with a loot chest, graveyard and chapel ruin,
 * the Map square with a second chest, and the north gate with a tall lantern pole.
 *
 * Props: chest1 / chest1Open (Health Potion), chest2 / chest2Open (secret Map + Steel Sword). Pickups come from chests.
 * Torches use a stick + flame block (merged mesh); only 5 point lights in all.
 */
export function buildAbandonedVillage(): Village {
  const group = new THREE.Group();
  group.name = 'AbandonedVillage';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<TexKind, THREE.BufferGeometry[]>();
  const solidBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Object3D> = {};

  const mats = {} as Record<TexKind, THREE.MeshStandardMaterial>;
  const kinds: TexKind[] = ['grass', 'dirt', 'plank', 'bark', 'leaves', 'stone', 'roof', 'coal', 'wool', 'cobble'];
  kinds.forEach((k, i) => {
    const t = paintTile(k, i + 1);
    if (t) textures.push(t);
    const m = new THREE.MeshStandardMaterial({ map: t ?? undefined, color: t ? tileTint(k) : 0x888888, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    materials.push(m);
    mats[k] = m;
  });
  // withered, weathered, dusk-coloured
  mats.grass.color.setHex(0x9aa35e);
  mats.leaves.color.setHex(0xa6a040); // withered foliage
  mats.plank.color.setHex(0xa08a6e);
  mats.bark.color.setHex(0x8a7a66);
  mats.cobble.color.setHex(0xa4a4a4);
  mats.stone.color.setHex(0xa8a8b0);
  mats.roof.color.setHex(0x8a6a50);
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    materials.push(m);
    return m;
  };
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  materials.push(white);
  const torchFlame = plain(0xffb347, 0xff8a1f, 2.4);
  const lanternGlow = plain(0xffd27a, 0xffa23a, 1.8);
  const iron = plain(0x5b5e68);
  const gold = plain(0xf4c542, 0xf4c542, 0.5);
  const chestGlow = plain(0xfff2b0, 0xffd86a, 1.6, 0.75);
  const clothTorn = plain(0x7a2a2a);
  const hay = plain(0xc9a843);
  const moss = plain(0x55662a);
  const ash = plain(0x2c2a28);
  const paper = plain(0xf1e6c8, 0xf1e6c8, 0.5);
  const dark = plain(0x1c1710);

  const block = (k: TexKind, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  const solid = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!solidBuckets.has(m)) solidBuckets.set(m, []);
    solidBuckets.get(m)!.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  const pbox = (g: THREE.Group, k: TexKind | THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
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

  // ---- torches (stick + flame block, flames merged into one mesh) ----
  const flameBits: THREE.BufferGeometry[] = [];
  const torch = (x: number, y: number, z: number) => {
    block('bark', 0.16, 0.7, 0.16, x, y + 0.35, z);
    flameBits.push(new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(x, y + 0.85, z));
    flameBits.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(x, y + 1.12, z));
  };
  const lampPost = (x: number, z: number, h = 2.8) => {
    block('bark', 0.3, h, 0.3, x, h / 2, z);
    block('bark', 0.9, 0.16, 0.16, x + 0.3, h - 0.2, z);
    torch(x + 0.6, h - 0.5, z);
    collideAt(x, z, 0.5);
  };

  // ---- what may not grow / be built on (keeps every route clear) ----
  const streetClear = (x: number, z: number, pad = 0) => Math.abs(x) < 4.2 + pad && z > -38 - pad; // main street
  const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, pad = 0) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad;
  const blocked = (x: number, z: number, pad = 0) => {
    if (streetClear(x, z, pad)) return true;
    if (Math.hypot(x - A.plaza.center[0], z - A.plaza.center[1]) < A.plaza.radius + 2 + pad) return true;
    if (Math.hypot(x - A.mapSquare.center[0], z - A.mapSquare.center[1]) < A.mapSquare.radius + 2 + pad) return true;
    if (Math.hypot(x - A.spawn[0], z - 38) < 9 + pad) return true;
    if (inRect(x, z, -16, -4, -5, 3, pad)) return true; // soldier's meeting spot
    if (inRect(x, z, 6, 18, -6, 0, pad)) return true; // potion shed + approach
    if (inRect(x, z, -8, 8, -42, -33, pad)) return true; // gate
    for (const h of A.houses) if (inRect(x, z, h.x0 - 1, h.x1 + 1, h.z0 - 1, h.z1 + 1, pad)) return true;
    if (inRect(x, z, -30, -18, -30, -18, pad) || inRect(x, z, 18, 31, -27, -13, pad)) return true; // chapel and graveyard
    return false;
  };

  // ---- ground and roads ----
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  buckets.set('grass', [ground]);
  const rr = rng(2026);
  let ti = 0;
  const lay = (x: number, z: number, w: number, d: number, k: TexKind = 'dirt') => block(k, w, 0.07, d, x, 0.03 + (ti++ % 6) * 0.007, z);
  // main street: dirt with cobble patches, worn and uneven
  for (let z = 42; z > -38; z -= 1.3) lay((rr() - 0.5) * 0.5, z, 4.6 + (rr() - 0.5) * 0.5, 1.6);
  for (let z = 26; z > -34; z -= 3.1) if (rr() < 0.55) lay((rr() - 0.5) * 3, z, 1 + rr(), 1 + rr(), 'cobble');
  // plaza ring and map square ring (cobble)
  const ring = (cx: number, cz: number, r: number) => {
    for (let a = 0; a < 24; a++) {
      const t = (a / 24) * Math.PI * 2;
      if (rr() < 0.15) continue;
      lay(cx + Math.cos(t) * r, cz + Math.sin(t) * r, 1.8, 1.8, 'cobble');
    }
  };
  ring(A.plaza.center[0], A.plaza.center[1], 6);
  ring(A.plaza.center[0], A.plaza.center[1], 3);
  ring(A.mapSquare.center[0], A.mapSquare.center[1], 5);
  ring(A.mapSquare.center[0], A.mapSquare.center[1], 2.4);
  // lanes to the soldier and the shed
  for (let x = -2; x > -11; x -= 1.4) lay(x, 1 - (-2 - x) * 0.3, 2, 1.6);
  for (let x = 2; x < 11; x += 1.4) lay(x, -2.5, 2, 1.6);

  // ---- houses: proper walls with windows and a door, a stepped gable roof, a chimney; weathered, with a hole in the roof ----
  const HH = 3.6; // wall height
  const T = 0.5; // wall thickness
  /** One wall of a house: foundation course, plank wall with window openings (sill + lintel), door opening with a lintel. */
  const houseWall = (x0: number, x1: number, z0: number, z1: number, doorAt: number | null, rnd: () => number) => {
    const alongX = x1 - x0 >= z1 - z0;
    const a0 = alongX ? x0 : z0;
    const a1 = alongX ? x1 : z1;
    const mid = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    const th = alongX ? z1 - z0 : x1 - x0;
    const put = (k: TexKind, s0: number, s1: number, y0: number, y1: number) => {
      if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
      if (alongX) block(k, s1 - s0, y1 - y0, th, (s0 + s1) / 2, (y0 + y1) / 2, mid);
      else block(k, th, y1 - y0, s1 - s0, mid, (y0 + y1) / 2, (s0 + s1) / 2);
    };
    // openings along the wall: the door (floor to 2.7) and windows (1.3 to 2.5) about every 3 m
    const open: [number, number, number, number][] = [];
    if (doorAt !== null) open.push([doorAt - 1.1, doorAt + 1.1, 0, 2.7]);
    const n = Math.max(1, Math.floor((a1 - a0 - 1.6) / 3));
    for (let i = 0; i < n; i++) {
      const c = a0 + 0.8 + ((a1 - a0 - 1.6) * (i + 0.5)) / n;
      if (doorAt !== null && Math.abs(c - doorAt) < 2.4) continue;
      open.push([c - 0.6, c + 0.6, 1.3, 2.5]);
    }
    open.sort((p, q) => p[0] - q[0]);
    let cur = a0;
    for (const [o0, o1, y0, y1] of open) {
      put('plank', cur, o0, 0.5, HH);
      put('plank', o0, o1, y1, HH); // lintel
      if (y0 > 0) put('plank', o0, o1, 0.5, y0); // window sill
      else put('bark', o0 - 0.12, o0, 0, y1 + 0.12), put('bark', o1, o1 + 0.12, 0, y1 + 0.12); // door posts
      cur = o1;
    }
    put('plank', cur, a1, 0.5, HH);
    put('cobble', a0, a1, 0, 0.5); // foundation
    // collision: one box, split at the door
    const gap = doorAt === null ? null : [doorAt - 1.1, doorAt + 1.1];
    const cover: [number, number][] = gap ? [[a0, gap[0]], [gap[1], a1]] : [[a0, a1]];
    for (const [s0, s1] of cover) if (s1 - s0 > 0.05) (alongX ? collide(s0, s1, z0, z1) : collide(x0, x1, s0, s1));
    // a hanging shutter on one window, and a plank nailed across another
    if (open.length > 1 && rnd() < 0.7) {
      const w = open.find((o) => o[2] > 0);
      if (w) {
        const c = (w[0] + w[1]) / 2;
        if (alongX) solid(plain(0x5a4630), 0.5, 1.1, 0.08, c + 0.7, 1.9, mid + (rnd() < 0.5 ? -1 : 1) * (th / 2 + 0.06));
        else solid(plain(0x5a4630), 0.08, 1.1, 0.5, mid + (rnd() < 0.5 ? -1 : 1) * (th / 2 + 0.06), 1.9, c + 0.7);
      }
    }
  };
  for (const hd of A.houses) {
    const r = rng(hd.seed * 977);
    ruinOne(hd, r);
  }
  function ruinOne(hd: (typeof A.houses)[number], r: () => number) {
    const door = (side: string) => (hd.door === side ? hd.at : null);
    houseWall(hd.x0, hd.x1, hd.z0, hd.z0 + T, door('n'), r);
    houseWall(hd.x0, hd.x1, hd.z1 - T, hd.z1, door('s'), r);
    houseWall(hd.x0, hd.x0 + T, hd.z0 + T, hd.z1 - T, door('w'), r);
    houseWall(hd.x1 - T, hd.x1, hd.z0 + T, hd.z1 - T, door('e'), r);
    for (const [px, pz] of [[hd.x0, hd.z0], [hd.x1, hd.z0], [hd.x0, hd.z1], [hd.x1, hd.z1]] as [number, number][]) {
      const cx = px + (px === hd.x0 ? 0.2 : -0.2);
      const cz = pz + (pz === hd.z0 ? 0.2 : -0.2);
      block('bark', 0.5, HH + 0.15, 0.5, cx, (HH + 0.15) / 2, cz); // corner posts
    }
    block('plank', hd.x1 - hd.x0 - 1, 0.06, hd.z1 - hd.z0 - 1, (hd.x0 + hd.x1) / 2, 0.05, (hd.z0 + hd.z1) / 2); // floor
    // stepped gable roof: ridge along the longer side, a hole torn in it on the side away from the street
    const alongX = hd.x1 - hd.x0 >= hd.z1 - hd.z0;
    const L = alongX ? hd.x1 - hd.x0 : hd.z1 - hd.z0; // ridge length
    const Sx = alongX ? hd.z1 - hd.z0 : hd.x1 - hd.x0; // span across
    const cxm = (hd.x0 + hd.x1) / 2;
    const czm = (hd.z0 + hd.z1) / 2;
    const holeAt = (r() - 0.5) * (L - 4); // centre of the hole along the ridge
    for (let i = 0; i * 0.9 * 2 < Sx + 1 - 0.8; i++) {
      const w = Sx + 1 - i * 1.8;
      const y = HH + 0.25 + i * 0.5;
      const len = L + 1;
      const hole = i === 1 || i === 2;
      const parts: [number, number][] = hole ? [[-len / 2, holeAt - 1], [holeAt + 1, len / 2]] : [[-len / 2, len / 2]];
      for (const [p0, p1] of parts) {
        if (p1 - p0 < 0.05) continue;
        if (alongX) block('roof', p1 - p0, 0.5, w, cxm + (p0 + p1) / 2, y, czm);
        else block('roof', w, 0.5, p1 - p0, cxm, y, czm + (p0 + p1) / 2);
      }
      // gable ends: plank infill under the roof
      const gw = Sx - i * 1.8 - 0.4;
      if (gw > 0.4) for (const e of [-1, 1]) {
        if (alongX) block('plank', 0.4, 0.5, gw, hd.x0 + (e < 0 ? 0.2 : L - 0.2), y, czm);
        else block('plank', gw, 0.5, 0.4, cxm, y, hd.z0 + (e < 0 ? 0.2 : L - 0.2));
      }
    }
    // a table in the far corner (inside, away from the doorway)
    const tcx = hd.door === 'e' ? hd.x0 + 1.5 : hd.door === 'w' ? hd.x1 - 1.5 : cxm;
    const tcz = hd.door === 'n' ? hd.z1 - 1.5 : hd.door === 's' ? hd.z0 + 1.5 : hd.z0 + 1.5;
    block('plank', 1.2, 0.8, 0.8, tcx, 0.4, tcz);
    collideAt(tcx, tcz, 1.3, 0.9);
    // chimney on the wall away from the street, rising above the roof
    const chx = hd.x0 < 0 ? hd.x0 + 0.5 : hd.x1 - 0.5;
    block('cobble', 1, HH + 2.6, 1, chx, (HH + 2.6) / 2, hd.z0 + 0.5);
    block('cobble', 1.3, 0.3, 1.3, chx, HH + 2.75, hd.z0 + 0.5);
    solid(ash, 0.5, 0.1, 0.5, chx, HH + 2.95, hd.z0 + 0.5);
    // broken door leaning on the frame
    const dx = hd.door === 'e' ? hd.x1 : hd.door === 'w' ? hd.x0 : hd.at;
    const dz = hd.door === 'n' ? hd.z0 : hd.door === 's' ? hd.z1 : hd.at;
    const wd = hd.door === 'e' || hd.door === 'w';
    solid(plain(0x6a5038), wd ? 0.12 : 1.2, 2, wd ? 1.2 : 0.12, dx + (wd ? (hd.door === 'e' ? 0.9 : -0.9) : 0.3), 1, dz + (wd ? 0.3 : hd.door === 'n' ? -0.9 : 0.9));
  }

  // ---- entrance arch, spawn field ----
  for (const px of [-3.4, 3.4]) {
    block('bark', 0.7, 5, 0.7, px, 2.5, A.arch[1]);
    collideAt(px, A.arch[1], 1.0);
  }
  block('bark', 7.6, 0.6, 0.6, 0.4, 5.2, A.arch[1]); // crooked lintel
  block('bark', 0.5, 0.5, 2.6, -2.9, 4.3, A.arch[1]); // sagging brace
  solid(clothTorn, 1.2, 2, 0.1, 2.2, 4.0, A.arch[1] + 0.35); // torn banner
  solid(dark, 0.9, 0.7, 0.12, -1.8, 4.6, A.arch[1] + 0.35); // faded sign
  for (const x of [-3.8, 3.8]) lampPost(x, 34);
  lampPost(-3.8, 29);
  lampPost(3.8, 29);
  // broken fence
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const fx = side * (6.5 + i * 2.1);
    const h = i % 3 === 1 ? 0.6 : 1.4;
    block('plank', 0.25, h, 0.25, fx, h / 2, 30);
    if (i < 5 && i !== 2) block('plank', 2.1, 0.18, 0.12, fx + side * 1.05, 1.0, 30);
  }

  // ---- plaza: dry well, soldier's camp, shed with the potion chest ----
  const [wx, wz] = A.well;
  block('cobble', 2.4, 1.0, 2.4, wx, 0.5, wz);
  solid(dark, 1.4, 0.05, 1.4, wx, 1.02, wz);
  block('bark', 0.25, 2.4, 0.25, wx - 1.0, 2.2, wz);
  block('bark', 0.25, 2.4, 0.25, wx + 1.0, 2.2, wz);
  block('bark', 2.4, 0.25, 0.25, wx, 3.4, wz);
  collideAt(wx, wz, 2.7);
  // camp-fire (unlit logs, soft ember) beside the wounded soldier
  const [fx, fz] = A.soldier.fire;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const lg = new THREE.BoxGeometry(1.1, 0.22, 0.24);
    lg.rotateY(a);
    lg.translate(fx + Math.cos(a) * 0.25, 0.14, fz + Math.sin(a) * 0.25);
    if (!buckets.has('bark')) buckets.set('bark', []);
    buckets.get('bark')!.push(lg);
  }
  flameBits.push(new THREE.BoxGeometry(0.45, 0.6, 0.45).translate(fx, 0.5, fz));
  collideAt(fx, fz, 1.8);
  block('wool', 1.6, 0.3, 2.4, -12.2, 0.18, -4.6); // his bedroll
  // market shed with the potion chest
  const S = A.shed;
  for (const [px, pz] of [[S.x0, S.z0], [S.x1, S.z0], [S.x0, S.z1], [S.x1, S.z1]] as [number, number][]) {
    block('bark', 0.4, 3.2, 0.4, px, 1.6, pz);
    collideAt(px, pz, 0.6);
  }
  block('roof', S.x1 - S.x0 + 1, 0.3, S.z1 - S.z0 + 1, (S.x0 + S.x1) / 2, 3.4, (S.z0 + S.z1) / 2);
  block('plank', 5.2, 0.8, 0.8, (S.x0 + S.x1) / 2 + 0.4, 0.4, S.z0 + 0.6); // stall counter
  collide(S.x0 + 1, S.x1 - 0.2, S.z0 + 0.2, S.z0 + 1);
  solid(hay, 1.1, 1.1, 1.1, S.x1 - 1.2, 0.55, S.z1 - 1.2);
  collideAt(S.x1 - 1.2, S.z1 - 1.2, 1.2);

  // ---- chests (closed / open pairs) ----
  const chests: [number, Vec2][] = [[1, A.potion.chest], [2, A.mapChest.chest]];
  for (const [i, [x, z]] of chests) {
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
        if (i === 2) pbox(g, paper, 0.5, 0.04, 0.4, 0, 1.0, 0.05); // the rolled map
      } else {
        pbox(g, gold, 0.2, 0.22, 0.08, 0, 0.8, 0.47);
      }
    };
    mk(newProp('chest' + i, true, x, z), false);
    mk(newProp('chest' + i + 'Open', false, x, z), true);
    collideAt(x, z, 1.5, 1.1);
  }

  // ---- graveyard (east) and chapel ruin (west) ----
  for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 3; iz++) {
    const x = 20.5 + ix * 2.8;
    const z = -15.5 - iz * 3.4;
    const h = 1 + ((ix * 3 + iz * 5) % 4) * 0.25;
    block('stone', 0.8, h, 0.25, x, h / 2, z);
    collideAt(x, z, 0.9, 0.5);
  }
  for (let x = 21; x <= 31; x += 1.6) block('bark', 0.14, 1.2, 0.14, x, 0.6, -13.5);
  const [chx0, chz0] = [-24, -24];
  for (const [x0, x1, z0, z1, h] of [[chx0 - 4, chx0 + 4, chz0 - 5, chz0 - 4.4, 5], [chx0 - 4, chx0 - 3.4, chz0 - 5, chz0 + 5, 4], [chx0 + 3.4, chx0 + 4, chz0 - 5, chz0 + 2, 3]] as number[][]) {
    block('cobble', x1 - x0, h, z1 - z0, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    collide(x0, x1, z0, z1);
  }
  block('cobble', 2.4, 9, 2.4, chx0 - 2, 4.5, chz0 - 4.6);
  block('roof', 3, 1, 3, chx0 - 2, 9.4, chz0 - 4.6);
  solid(lanternGlow, 0.5, 0.7, 0.5, chx0 - 2, 6.5, chz0 - 3.2); // the last lit lantern in the chapel
  // pews
  for (let i = 0; i < 3; i++) {
    block('plank', 3, 0.7, 0.6, chx0, 0.35, chz0 - 1 + i * 2.2);
    collide(chx0 - 1.5, chx0 + 1.5, chz0 - 1.3 + i * 2.2, chz0 - 0.7 + i * 2.2);
  }

  // ---- map square: ruined watchtower and the Map chest's stone table ----
  const [tx, tz] = A.watchtower;
  block('cobble', 4.4, 6, 4.4, tx, 3, tz);
  block('plank', 5, 0.4, 5, tx, 6.2, tz);
  for (const [dx, dz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]] as [number, number][]) block('bark', 0.3, 1.4, 0.3, tx + dx, 7.1, tz + dz);
  collide(tx - 2.3, tx + 2.3, tz - 2.3, tz + 2.3);
  const [mx, mz] = A.mapChest.chest;
  block('stone', 3.2, 0.12, 2, mx, 0.06, mz); // a low stone platform under the chest
  block('bark', 0.3, 3.2, 0.3, mx - 3.4, 1.6, mz + 1.4);
  block('bark', 0.3, 3.2, 0.3, mx + 3.4, 1.6, mz + 1.4);
  collideAt(mx - 3.4, mz + 1.4, 0.5);
  collideAt(mx + 3.4, mz + 1.4, 0.5);
  solid(lanternGlow, 0.4, 0.5, 0.4, mx - 3.4, 3.4, mz + 1.4);
  solid(lanternGlow, 0.4, 0.5, 0.4, mx + 3.4, 3.4, mz + 1.4);

  // ---- north gate with a tall lantern pole (landmark) ----
  const gz = A.gate.z;
  for (const sx of [-1, 1]) {
    block('bark', 1.0, 6.4, 1.0, sx * 3.6, 3.2, gz);
    block('cobble', 1.6, 0.6, 1.6, sx * 3.6, 6.7, gz);
    collideAt(sx * 3.6, gz, 1.4);
    lampPost(sx * 3.6, gz + 4);
  }
  block('bark', 8.2, 0.7, 0.7, 0, 6.2, gz);
  solid(clothTorn, 1.2, 1.8, 0.1, 0, 5.0, gz + 0.4);
  for (let x = -41; x <= 41; x += 1.5) {
    if (Math.abs(x) < 4.4) continue;
    const h = 2.2 + ((Math.abs(x * 13) % 7) / 7) * 1.4;
    block('bark', 0.5, h, 0.5, x, h / 2, gz); // broken palisade along the north edge
  }
  collide(-42, -4.4, gz - 0.4, gz + 0.4);
  collide(4.4, 42, gz - 0.4, gz + 0.4);
  block('bark', 0.7, 13, 0.7, 0, 6.5, gz - 1.6); // lantern pole above the gate
  solid(lanternGlow, 1.4, 1.2, 1.4, 0, 13.4, gz - 1.6);
  solid(lanternGlow, 0.7, 0.7, 0.7, 0, 14.5, gz - 1.6);

  // ---- dead trees (interior) and a ring of them round the edge ----
  const spots: { x: number; z: number }[] = [];
  const spaced = (x: number, z: number, d: number) => spots.every((t) => Math.hypot(t.x - x, t.z - z) >= d);
  const deadTree = (x: number, z: number, h: number, sparse: boolean) => {
    block('bark', 0.7, h, 0.7, x, h / 2, z);
    block('bark', 0.35, 0.35, 1.8, x, h * 0.62, z + 0.9);
    block('bark', 1.6, 0.35, 0.35, x - 0.9, h * 0.8, z);
    if (sparse) {
      block('leaves', 1, 1, 1, x + 0.6, h + 0.2, z);
      block('leaves', 1, 1, 1, x - 0.5, h - 0.4, z + 0.5);
    }
    collideAt(x, z, 1.1);
    spots.push({ x, z });
  };
  const tr = rng(555);
  for (let gx = -38; gx <= 38; gx += 6) for (let gzz = -34; gzz <= 40; gzz += 6) {
    const x = gx + (tr() - 0.5) * 4;
    const z = gzz + (tr() - 0.5) * 4;
    const h = 4 + tr() * 2.4;
    const sp = tr() < 0.4;
    if (tr() < 0.4 || blocked(x, z, 1) || !spaced(x, z, 3.4)) continue;
    deadTree(x, z, h, sp);
  }
  for (let i = -41; i <= 41; i += 3.6) {
    for (const [x, z] of [[i, 40.8], [40.8, i], [-40.8, i]] as [number, number][]) {
      if (blocked(x, z, 0.2) || z < -34) continue;
      if (!spaced(x, z, 2.6)) continue;
      const h = 4.6 + ((Math.abs(x * 7 + z * 3) % 10) / 10) * 1.8;
      block('bark', 0.8, h, 0.8, x, h / 2, z);
      block('leaves', 3.2, 1.4, 3.2, x, h + 0.4, z);
      block('leaves', 1.8, 1.0, 1.8, x, h + 1.5, z);
      collideAt(x, z, 1.2);
      spots.push({ x, z });
    }
  }
  // rubble, hay bales, a broken cart, barrels, withered bushes (small, never on a route)
  const br = rng(88);
  let n = 0;
  for (let i = 0; i < 160 && n < 46; i++) {
    const x = (br() - 0.5) * 82;
    const z = (br() - 0.5) * 76 + 2;
    if (blocked(x, z, -0.5) || !spaced(x, z, 1.8)) continue;
    const kind = br();
    if (kind < 0.35) {
      const s = 0.8 + br();
      block('cobble', s, s * 0.7, s, x, (s * 0.7) / 2, z);
      block('cobble', s * 0.6, s * 0.5, s * 0.6, x + s * 0.5, (s * 0.5) / 2, z + 0.2);
      collideAt(x, z, s * 1.1);
    } else if (kind < 0.55) {
      solid(hay, 1.2, 1, 1.2, x, 0.5, z);
      collideAt(x, z, 1.3);
    } else if (kind < 0.75) {
      block('plank', 0.9, 1.0, 0.9, x, 0.5, z);
      solid(iron, 0.95, 0.12, 0.95, x, 0.85, z);
      collideAt(x, z, 1.0);
    } else {
      solid(moss, 1.0, 0.7, 1.0, x, 0.35, z);
      collideAt(x, z, 1.0);
    }
    spots.push({ x, z });
    n++;
  }
  // a broken cart by the plaza (wheel-less)
  block('plank', 2.6, 0.5, 1.4, -8.5, 0.55, 14);
  block('bark', 0.3, 0.9, 0.3, -9.4, 0.25, 13.4);
  collide(-9.9, -7.2, 13.2, 14.8);

  // ---- distant ruins and clouds ----
  const hr = rng(41);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const dist = 80 + hr() * 14;
    const w = 10 + hr() * 12;
    const h = 5 + hr() * 9;
    block('grass', w, h, w, Math.cos(a) * dist, h / 2 - 1, Math.sin(a) * dist);
  }
  const clouds = new THREE.Group();
  const cr = rng(5);
  for (let i = 0; i < 7; i++) {
    const cg: THREE.BufferGeometry[] = [];
    const cx = (cr() - 0.5) * 160;
    const cz = (cr() - 0.5) * 160;
    for (let k = 0; k < 4; k++) cg.push(new THREE.BoxGeometry(7 + cr() * 7, 1.6, 4 + cr() * 4).translate(cx + k * 5, 38 + cr() * 8, cz + (cr() - 0.5) * 5));
    const merged = mergeGeometries(cg, false);
    cg.forEach((g) => g.dispose());
    if (merged) {
      geometries.push(merged);
      clouds.add(new THREE.Mesh(merged, white));
    }
  }
  group.add(clouds);

  // ---- lights: 5, all warm and cheap ----
  const warm = (x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(0xffa24a, i, d, 1.3);
    l.position.set(x, y, z);
    return l;
  };
  const lights = [warm(0, 4.5, 32, 8, 26), warm(0, 4.5, 12, 8, 26), warm(-12, 3, -2, 9, 20), warm(11, 3.5, -3, 8, 18), warm(0, 5, -28, 9, 26)];
  const base = [8, 8, 9, 8, 9];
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
  buckets.forEach((geos, k) => mergeInto(geos, mats[k], k === 'grass' || k === 'dirt' || k === 'cobble' || k === 'stone', k !== 'grass' && k !== 'dirt'));
  solidBuckets.forEach((geos, m) => mergeInto(geos, m, false, true));

  return {
    group,
    colliders,
    bounds: A.bounds,
    props,
    update(t: number) {
      clouds.position.x = (t * 0.6) % 40;
      lights.forEach((l, i) => (l.intensity = base[i] + Math.sin(t * (6 + i) + i) * 0.7 + Math.sin(t * 2.7 + i * 2) * 0.4));
      torchFlame.emissiveIntensity = 2.4 + Math.sin(t * 9) * 0.3;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
    },
  };
}
