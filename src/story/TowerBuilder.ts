/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTile, tiledBox, TexKind, AabbCollider, Village, tileTint } from './VillageBuilder';
import { TOWER as T } from './towerLayout';

/**
 * MAP 5: Malgrath's Tower (interior), built for "The Lost Princess" level 5 (scene `tower`, night). Coordinates: towerLayout.ts.
 * Entrance hall, a central corridor, Library / Armory / Crypt (one Magic Rune chest each), a Storeroom, and the cell block
 * with Princess Lily behind an iron door. No ceiling, so crane shots can look in. Walls have doorways with lintels.
 *
 * Props: cellDoor (gated collider), slot1-3, slotLit1-3, chest1-3, chest1Open-3Open. Runes come out of the chests.
 * Torches are a stick + flame block (merged mesh); 7 warm point lights in all.
 */
export function buildTower(): Village {
  const group = new THREE.Group();
  group.name = 'MalgrathTower';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<TexKind, THREE.BufferGeometry[]>();
  const solidBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Object3D> = {};
  const gated: { c: AabbCollider; prop: string }[] = [];

  const mats = {} as Record<TexKind, THREE.MeshStandardMaterial>;
  const kinds: TexKind[] = ['grass', 'dirt', 'plank', 'bark', 'leaves', 'stone', 'roof', 'coal', 'wool', 'cobble'];
  kinds.forEach((k, i) => {
    const t = paintTile(k, i + 1);
    if (t) textures.push(t);
    const m = new THREE.MeshStandardMaterial({ map: t ?? undefined, color: t ? tileTint(k) : 0x888888, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    materials.push(m);
    mats[k] = m;
  });
  // cold, dark stone with warm wood: readable under torch light
  mats.stone.color.setHex(0x6a6a80);
  mats.cobble.color.setHex(0x80808f);
  mats.plank.color.setHex(0x8a6a4c);
  mats.bark.color.setHex(0x6e5a44);
  mats.roof.color.setHex(0x4a3a5a);
  mats.wool.color.setHex(0x6a2f8a);
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    materials.push(m);
    return m;
  };
  const torchFlame = plain(0xffb347, 0xff8a1f, 2.4);
  const iron = plain(0x6b6e78);
  const black = plain(0x14141c);
  const gold = plain(0xf4c542, 0xf4c542, 0.5);
  const chestGlow = plain(0xfff2b0, 0xffd86a, 1.6, 0.75);
  const banner = plain(0x5a2a7a);
  const bannerEye = plain(0xc08cff, 0x9a4dff, 1.4);
  const bookRed = plain(0x8a2a2a);
  const bookBlue = plain(0x2a4a8a);
  const bookGreen = plain(0x2a6a3a);
  const runeMat = [plain(0xff8a5c, 0xff5a1f, 1.6), plain(0x7cffa0, 0x1fe05a, 1.6), plain(0x7cc4ff, 0x3a9bff, 1.6)];
  const runeSlotMat = black;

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

  // ---- torches ----
  const flameBits: THREE.BufferGeometry[] = [];
  const torch = (x: number, y: number, z: number) => {
    block('bark', 0.16, 0.7, 0.16, x, y + 0.35, z);
    flameBits.push(new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(x, y + 0.85, z));
    flameBits.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(x, y + 1.12, z));
  };
  /** torch on a wall: (x, z) is the wall face, (nx, nz) points into the room */
  const wallTorch = (x: number, z: number, nx: number, nz: number, y = 3.2) => {
    block('cobble', nx ? 0.16 : 0.4, 0.4, nz ? 0.16 : 0.4, x + nx * 0.08, y, z + nz * 0.08);
    torch(x + nx * 0.3, y - 0.2, z + nz * 0.3);
  };

  // ---- walls: solid blocks with doorways (lintel above each gap) ----
  const H = 7;
  /** a wall box; `gaps` are [from, to] ranges along its long axis. */
  const wall = (x0: number, x1: number, z0: number, z1: number, gapList: [number, number][] = [], h = H) => {
    const gaps = [...gapList].sort((p, q) => p[0] - q[0]);
    const alongX = x1 - x0 >= z1 - z0;
    const a0 = alongX ? x0 : z0;
    const a1 = alongX ? x1 : z1;
    const cuts = [a0, ...gaps.flatMap(([a, b]) => [a, b]), a1];
    for (let i = 0; i < cuts.length; i += 2) {
      const s0 = cuts[i];
      const s1 = cuts[i + 1];
      if (s1 - s0 < 0.05) continue;
      if (alongX) {
        block('stone', s1 - s0, h, z1 - z0, (s0 + s1) / 2, h / 2, (z0 + z1) / 2);
        collide(s0, s1, z0, z1);
      } else {
        block('stone', x1 - x0, h, s1 - s0, (x0 + x1) / 2, h / 2, (s0 + s1) / 2);
        collide(x0, x1, s0, s1);
      }
    }
    for (const [a, b] of gaps) {
      if (alongX) block('stone', b - a, h - 3.8, z1 - z0, (a + b) / 2, 3.8 + (h - 3.8) / 2, (z0 + z1) / 2);
      else block('stone', x1 - x0, h - 3.8, b - a, (x0 + x1) / 2, 3.8 + (h - 3.8) / 2, (a + b) / 2);
    }
  };

  const S = T.shell;
  const C = T.corridorHalf;
  // floor (dark cobble) and a purple carpet down the middle
  block('cobble', 62, 0.1, 78, 0, 0.04, 3.5);
  block('wool', 2.4, 0.06, 74.4, 0, 0.1, 2.8);
  const outside = new THREE.PlaneGeometry(240, 240);
  outside.rotateX(-Math.PI / 2);
  const ou = outside.getAttribute('uv');
  for (let i = 0; i < ou.count; i++) ou.setXY(i, ou.getX(i) * 240, ou.getY(i) * 240);
  buckets.set('dirt', [outside]);
  mats.dirt.color.setHex(0x3a3340);

  // outer shell
  wall(S.x0 - 1, S.x1 + 1, S.z1, S.z1 + 1, [[-2, 2]], 8); // south wall, tower door gap
  wall(S.x0 - 1, S.x1 + 1, S.z0 - 1, S.z0, [], 8); // north
  wall(S.x0 - 1, S.x0, S.z0, S.z1, [], 8); // west
  wall(S.x1, S.x1 + 1, S.z0, S.z1, [], 8); // east
  for (const [x, z] of [[S.x0 - 1, S.z0 - 1], [S.x1 + 1, S.z0 - 1], [S.x0 - 1, S.z1 + 1], [S.x1 + 1, S.z1 + 1]] as [number, number][]) {
    block('stone', 3, 12, 3, x, 6, z);
    block('roof', 3.6, 1, 3.6, x, 12.5, z);
  }
  // tower door arch and porch
  block('roof', 5, 0.6, 1.4, 0, 8.3, S.z1 + 0.5);
  block('stone', 6, 0.2, 2, 0, 0.1, 41.2);
  // internal walls
  const hd = T.hallDoor;
  wall(S.x0, S.x1, hd.z - 0.5, hd.z + 0.5, [[-hd.half, hd.half]]); // entrance hall / rooms
  const nd = T.northDoor;
  wall(S.x0, S.x1, nd.z - 0.5, nd.z + 0.5, [[-hd.half, hd.half]]); // cell block
  for (const sgn of [-1, 1]) {
    const x0 = sgn < 0 ? -C - 1 : C;
    const x1 = sgn < 0 ? -C : C + 1;
    wall(x0, x1, nd.z + 0.5, hd.z - 0.5, T.sideDoors); // corridor walls
    // wing dividers (library / storeroom, armory / crypt)
    const w0 = sgn < 0 ? S.x0 : C + 1;
    const w1 = sgn < 0 ? -C - 1 : S.x1;
    wall(w0, w1, -1, 0, []);
  }

  // ---- cell: iron door, rune slots, Princess Lily ----
  const [cdx, cdz] = T.cell.door;
  wall(-4.3, -3.7, S.z0, cdz, [], 6);
  wall(3.7, 4.3, S.z0, cdz, [], 6);
  wall(-4.3, -1.2, cdz - 0.3, cdz + 0.3, [], 6);
  wall(1.2, 4.3, cdz - 0.3, cdz + 0.3, [], 6);
  block('stone', 2.4, 3.4, 0.6, cdx, 4.3, cdz); // above the cell door
  const cellDoor = newProp('cellDoor', true);
  for (let i = -2; i <= 2; i++) pbox(cellDoor, iron, 0.14, 3.4, 0.14, cdx + i * 0.5, 1.7, cdz);
  pbox(cellDoor, iron, 2.4, 0.14, 0.14, cdx, 1.2, cdz);
  pbox(cellDoor, iron, 2.4, 0.14, 0.14, cdx, 2.6, cdz);
  gated.push({ c: { minX: -1.2, maxX: 1.2, minZ: cdz - 0.5, maxZ: cdz + 0.5 }, prop: 'cellDoor' });
  const slotX = [-2.6, 2.6, 0];
  const slotY = [2.2, 2.2, 3.9];
  slotX.forEach((x, k) => {
    const sl = newProp('slot' + (k + 1), true);
    pbox(sl, runeSlotMat, 0.9, 0.9, 0.2, x, slotY[k], cdz + 0.45);
    const lit = newProp('slotLit' + (k + 1), false);
    pbox(lit, runeMat[k], 0.6, 0.6, 0.3, x, slotY[k], cdz + 0.5);
  });
  block('bark', 2.6, 0.4, 1.6, 0, 0.3, T.cell.lily[1] - 1.2); // Lily's bench
  block('wool', 1.2, 0.2, 0.7, 0, 0.6, T.cell.lily[1] - 1.2);
  solid(iron, 0.14, 1.0, 0.14, 3.3, 0.5, T.cell.lily[1] + 1.2); // chains on the wall
  solid(iron, 0.14, 1.0, 0.14, -3.3, 0.5, T.cell.lily[1] + 1.2);
  // the cell-block hall: weapon barrels, tables, brazier-less except for torches
  for (const [x, z] of [[-14, -26], [-14, -29.5], [14, -26], [14, -29.5]] as [number, number][]) {
    block('plank', 0.9, 1.1, 0.9, x, 0.55, z);
    solid(iron, 0.95, 0.12, 0.95, x, 0.9, z);
    collideAt(x, z, 1.0);
  }
  block('plank', 2.4, 0.9, 1.2, -20, 0.45, -30);
  collideAt(-20, -30, 2.5, 1.3);
  block('plank', 2.4, 0.9, 1.2, 20, 0.45, -30);
  collideAt(20, -30, 2.5, 1.3);

  // ---- entrance hall: pillars with torches, banners ----
  for (const [x, z] of [[-10, 36], [10, 36], [-20, 36], [20, 36], [-10, 31], [10, 31]] as [number, number][]) {
    block('stone', 1.4, 7, 1.4, x, 3.5, z);
    block('cobble', 1.9, 0.5, 1.9, x, 7.2, z);
    collideAt(x, z, 1.6);
    wallTorch(x, z + 0.7, 0, 1, 2.6);
  }
  for (const x of [-26, -16, 16, 26]) {
    solid(banner, 1.4, 3.2, 0.1, x, 4.2, S.z1 - 0.1);
    solid(bannerEye, 0.4, 0.4, 0.12, x, 4.9, S.z1 - 0.18);
  }

  // ---- Library (west, north): shelves, desks, Rune chest 1 ----
  const L = T.rooms.library;
  for (const z0 of [3, 9, 18, 23]) {
    block('plank', 0.8, 3.4, 4.2, L.x0 + 0.4, 1.7, z0 + 2.1); // along the west wall
    collide(L.x0, L.x0 + 0.8, z0, z0 + 4.2);
    for (let i = 0; i < 4; i++) solid([bookRed, bookBlue, bookGreen, bookRed][i], 0.12, 0.5, 0.8, L.x0 + 0.86, 1.0 + (i % 2) * 1.2, z0 + 0.8 + i * 0.9);
  }
  for (let x = -26; x <= -10; x += 5.5) {
    block('plank', 4.2, 3.4, 0.8, x + 2.1, 1.7, L.z1 - 0.4); // along the north wall
    collide(x, x + 4.2, L.z1 - 0.8, L.z1);
  }
  for (const [x, z] of [[-17, 22], [-17, 7]] as [number, number][]) {
    block('plank', 3, 0.9, 1.3, x, 0.45, z);
    collideAt(x, z, 3.1, 1.4);
    solid(bookRed, 0.5, 0.15, 0.4, x - 0.6, 0.97, z);
  }
  // ---- Armory (east, north): weapon racks, anvil, dummy, Rune chest 2 ----
  const A = T.rooms.armory;
  for (const z0 of [4, 11, 18]) {
    block('bark', 0.5, 2.4, 5.2, A.x1 - 0.3, 1.2, z0 + 2.6);
    collide(A.x1 - 0.55, A.x1, z0, z0 + 5.2);
    for (let i = 0; i < 5; i++) solid(iron, 0.1, 1.6, 0.14, A.x1 - 0.7, 1.4, z0 + 0.6 + i);
  }
  block('stone', 1.4, 0.9, 1.0, 17, 0.45, 20);
  collideAt(17, 20, 1.5, 1.1);
  block('bark', 0.5, 1.8, 0.5, 14, 0.9, 6); // training dummy
  block('wool', 1.2, 0.8, 0.5, 14, 1.9, 6);
  collideAt(14, 6, 1.0);
  for (let i = 0; i < 3; i++) {
    block('plank', 1.2, 1.0, 1.0, 10 + i * 1.3, 0.5, A.z1 - 0.8);
    collide(10 + i * 1.3 - 0.6, 10 + i * 1.3 + 0.6, A.z1 - 1.3, A.z1 - 0.3);
  }
  // ---- Crypt (east, south): sarcophagi, Rune chest 3 ----
  const Cr = T.rooms.crypt;
  for (const [x, z] of [[14, -3.8], [14, -16], [21, -3.8], [21, -10.5]] as [number, number][]) {
    block('stone', 2.6, 0.9, 1.3, x, 0.45, z);
    block('cobble', 2.8, 0.2, 1.5, x, 1.0, z);
    collideAt(x, z, 2.8, 1.5);
  }
  for (const [x, z] of [[Cr.x1 - 0.3, -5], [Cr.x1 - 0.3, -13]] as [number, number][]) {
    block('stone', 0.6, 2.4, 1.4, x, 1.2, z);
    collideAt(x, z, 0.7, 1.4);
  }
  // ---- Storeroom (west, south): barrels, crates ----
  const Sr = T.rooms.storeroom;
  for (let i = 0; i < 5; i++) {
    const x = Sr.x0 + 1 + i * 1.5;
    block('plank', 1.0, 1.0, 1.0, x, 0.5, Sr.z0 + 0.8);
    collideAt(x, Sr.z0 + 0.8, 1.1);
  }
  for (const [x, z] of [[-26, -5], [-24.7, -5.4], [-26, -3.8], [-25.4, -5], [-12, -19], [-10.7, -19.2]] as [number, number][]) {
    block('plank', 1.2, 1.2, 1.2, x, 0.6, z);
    collideAt(x, z, 1.3);
  }
  for (const [x, z] of [[-18, -12], [-21, -12], [-15, -17]] as [number, number][]) {
    block('plank', 0.9, 1.1, 0.9, x, 0.55, z);
    solid(iron, 0.95, 0.12, 0.95, x, 0.9, z);
    collideAt(x, z, 1.0);
  }

  // ---- chests ----
  ([1, 2, 3] as const).forEach((i) => {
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
        pbox(g, runeMat[i - 1], 0.3, 0.3, 0.3, 0, 1.15, 0.05).rotation.y = 0.7; // the Rune inside
      } else {
        pbox(g, gold, 0.2, 0.22, 0.08, 0, 0.8, 0.47);
      }
    };
    mk(newProp('chest' + i, true, x, z), false);
    mk(newProp('chest' + i + 'Open', false, x, z), true);
    collideAt(x, z, 1.5, 1.1);
  });

  // ---- wall torches ----
  for (const z of [22, 6, -4, -14]) {
    wallTorch(-C, z, 1, 0); // corridor, west wall faces east
    wallTorch(C, z, -1, 0);
  }
  for (const z of [8, 16]) wallTorch(L.x0, z, 1, 0);
  for (const z of [10, 17]) wallTorch(A.x1, z, -1, 0);
  for (const z of [-9, -16.5]) wallTorch(Cr.x1, z, -1, 0);
  for (const z of [-6, -16]) wallTorch(Sr.x0, z, 1, 0);
  for (const x of [-22, -8, 8, 22]) wallTorch(x, S.z0, 0, 1);
  for (const x of [-3.2, 3.2]) wallTorch(x, S.z0, 0, 1, 2.8);

  // ---- lights: 7 warm points ----
  const warm = (x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(0xffa24a, i, d, 1.3);
    l.position.set(x, y, z);
    return l;
  };
  const lights = [warm(0, 5, 34, 9, 28), warm(0, 5, 14, 9, 22), warm(0, 5, -10, 9, 22), warm(-17, 4.5, 14, 8, 22), warm(17, 4.5, 14, 8, 22), warm(17, 4.5, -10, 8, 22), warm(0, 4.5, -26, 9, 24)];
  const base = [9, 9, 9, 8, 8, 8, 9];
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
  buckets.forEach((geos, k) => mergeInto(geos, mats[k], k === 'cobble' || k === 'dirt' || k === 'stone', k !== 'dirt' && k !== 'cobble'));
  solidBuckets.forEach((geos, m) => mergeInto(geos, m, false, true));

  const live = colliders;
  for (const g of gated) if (props[g.prop].visible) live.push(g.c);

  return {
    group,
    colliders: live,
    bounds: T.bounds,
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
