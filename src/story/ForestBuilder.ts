/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTile, tiledBox, rng, leafCanopy, TexKind, AabbCollider, Village, tileTint } from './VillageBuilder';
import { createItemModel, disposeItemModel } from '../game/ItemModels';
import { makeChestKit, addChest } from './ChestModel';
import { FOREST as F } from './forestLayout';
import type { Vec2 } from './types';

/**
 * The Forgotten Forest, map of "The Lost Princess" level 1. One bounded 84 m square (x east, z south, bounds +-42),
 * built deterministically: the same map on every load, nothing random at run time. Coordinates live in
 * forestLayout.ts and the picture is in Docs/level1-forest-map.md. In short, south to north:
 * spawn clearing, entrance archway, winding dirt path, Wooden Sword clearing and hidden Supply Cave (west side
 * trail), Goblin Camp, river with a broken bridge, Forest Guardian arena, exit gate with a glowing beacon.
 *
 * Props (all named, shown or hidden by `prop` beats; colliders follow their prop):
 *   woodSword (shown)  potion (shown)  bridgeBroken (shown, blocks the gap)  bridge (hidden)
 *   key (hidden, hovers over the altar)  gate (shown, closed, blocks the exit)  gateOpen (hidden)
 */
export function buildForest(): Village {
  const group = new THREE.Group();
  const chestKit = makeChestKit();
  group.name = 'ForgottenForest';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<TexKind, THREE.BufferGeometry[]>();
  const solidBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Object3D> = {};
  /** colliders that only exist while their prop is visible */
  const gated: { c: AabbCollider; prop: string }[] = [];

  // ---------------------------------------------------------------- materials
  const mats = {} as Record<TexKind, THREE.MeshStandardMaterial>;
  const kinds: TexKind[] = ['grass', 'dirt', 'plank', 'bark', 'leaves', 'stone', 'roof', 'coal', 'wool', 'cobble'];
  kinds.forEach((k, i) => {
    const t = paintTile(k, i + 1);
    if (t) textures.push(t);
    const m = new THREE.MeshStandardMaterial({ map: t ?? undefined, color: t ? tileTint(k) : 0x888888, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    materials.push(m);
    mats[k] = m;
  });
  // a deeper, older green than the village
  mats.grass.color.setHex(0x86b866);
  mats.leaves.color.setHex(0x6fb83e); // deeper forest green
  mats.stone.color.setHex(0x9a9aa6);
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({
      color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity >= 1,
    });
    materials.push(m);
    return m;
  };
  const water = new THREE.MeshStandardMaterial({ color: 0x3a74d6, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.82 });
  materials.push(water);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  materials.push(white);
  const hideGreen = plain(0x5f7a2e); // goblin tents
  const hideBrown = plain(0x7a4a2a);
  const clothRed = plain(0xa83232);
  const clothGoblin = plain(0x4d6b25);
  const darkDoor = plain(0x1c1710);
  const iron = plain(0x5b5e68);
  const flameMat = plain(0xffb347, 0xff9a2e, 1.8);
  const flameCore = plain(0xffe28a, 0xffc94a, 2.2);
  const smoke = plain(0x9a9a9a, 0, 0, 0.38);
  const lantern = plain(0xffe29a, 0xffb347, 1.4);
  const runeGreen = plain(0x7cffb0, 0x2fe08a, 1.8);
  const runeBlue = plain(0x9be7ff, 0x4ac8ff, 1.6);
  const beaconGlow = plain(0x9be7ff, 0x4ac8ff, 2.2);
  const goldMat = plain(0xf4c542, 0xf4c542, 0.5);
  const potionRed = plain(0xff3b5c, 0xff1f4a, 0.7);
  const glassMat = plain(0xd9f2ff, 0xbfe6ff, 0.3);
  const corkMat = plain(0x9a6b3a);
  const woodSwordMat = plain(0xb58a4f);
  const woodDark = plain(0x5b3f22);
  const flowerMats = [plain(0xffd84a, 0xffd84a, 0.3), plain(0xff6b81, 0xff6b81, 0.2), plain(0xf5f5f5), plain(0x7fb2ff, 0x7fb2ff, 0.2)];
  const mossMat = plain(0x3e7a2c);

  // ---------------------------------------------------------------- building blocks
  /** world-fixed textured box, merged per texture */
  const block = (k: TexKind, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  /** world-fixed coloured box, merged per material */
  const solid = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!solidBuckets.has(m)) solidBuckets.set(m, []);
    solidBuckets.get(m)!.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  /** box inside a named prop group (movable / hideable) */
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
  /** solid stone wall: textured blocks plus a collider */
  const wall = (k: TexKind, x0: number, x1: number, z0: number, z1: number, h: number) => {
    block(k, x1 - x0, h, z1 - z0, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    collide(x0, x1, z0, z1);
  };

  // ---------------------------------------------------------------- where things may NOT grow
  const segDist = (px: number, pz: number, a: Vec2, b: Vec2) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
    return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
  };
  const nearLine = (x: number, z: number, poly: Vec2[], margin: number) => poly.some((p, i) => i > 0 && segDist(x, z, poly[i - 1], p) < margin);
  const circles: [number, number, number][] = [
    [F.spawn[0], 37, 8.5], // spawn clearing
    [F.sword.clearing[0], F.sword.clearing[1], F.sword.radius], // sword clearing
    [F.arena.center[0], F.arena.center[1], 11.5], // guardian arena and its approach
  ];
  const rects: [number, number, number, number][] = [
    [-6, 19, -13, 9], // goblin camp
    [-39, -20, 6, 23], // supply cave outcrop and its front yard
    [-6, 6, -28, -9], // bridge approaches
    [-43, 43, -22.5, -13.5], // river and its banks
    [-10, 10, -42, -35], // exit gate
    [-4, 4, 22, 28.5], // entrance archway
  ];
  /** true where trees, bushes and rocks must not be placed. `pad` widens (or, if negative, narrows) every zone. */
  const blocked = (x: number, z: number, pad = 0) => {
    if (nearLine(x, z, F.path, 3.4 + pad)) return true;
    if (nearLine(x, z, F.swordTrail, 2.6 + pad) || nearLine(x, z, F.caveTrail, 2.6 + pad)) return true;
    for (const [cx, cz, r] of circles) if (Math.hypot(x - cx, z - cz) < r + pad) return true;
    for (const [x0, x1, z0, z1] of rects) if (x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad) return true;
    return false;
  };

  // ---------------------------------------------------------------- ground, dirt path, river
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  buckets.set('grass', [ground]);

  // the path is laid as slightly offset dirt tiles, so it winds like a hand-built voxel trail.
  // each tile gets its own tiny height so overlapping tiles never flicker (no z-fighting)
  let tileCount = 0;
  const pathRng = rng(7);
  const laidPath = (poly: Vec2[], w: number) => {
    for (let i = 1; i < poly.length; i++) {
      const [ax, az] = poly[i - 1];
      const [bx, bz] = poly[i];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.1));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const x = ax + (bx - ax) * t + (pathRng() - 0.5) * 0.5;
        const z = az + (bz - az) * t + (pathRng() - 0.5) * 0.5;
        const h = 0.07;
        const y = 0.03 + (tileCount++ % 6) * 0.007;
        block('dirt', w + (pathRng() - 0.5) * 0.5, h, w + (pathRng() - 0.5) * 0.5, x, y - h / 2 + 0.035, z);
      }
    }
  };
  laidPath(F.path, 2.8);
  laidPath(F.swordTrail, 2.2);
  laidPath(F.caveTrail, 2.2);

  const riverMid = (F.river.z0 + F.river.z1) / 2;
  const river = new THREE.Mesh(new THREE.PlaneGeometry(130, F.river.z1 - F.river.z0).rotateX(-Math.PI / 2), water);
  river.position.set(0, 0.06, riverMid);
  geometries.push(river.geometry);
  group.add(river);
  // the river stops everyone except on the bridge column (|x| < 1.8)
  collide(-43, -1.8, F.river.z0, F.river.z1);
  collide(1.8, 43, F.river.z0, F.river.z1);
  block('dirt', 130, 0.05, 1.2, 0, 0.02, F.river.z1 + 0.6);
  block('dirt', 130, 0.05, 1.2, 0, 0.02, F.river.z0 - 0.6);

  // ---------------------------------------------------------------- spawn clearing and entrance archway
  // wooden signpost and two lanterns welcome the hero
  block('bark', 0.25, 2.4, 0.25, -3.2, 1.2, 33.5);
  block('plank', 1.7, 0.6, 0.14, -3.2, 2.1, 33.35);
  solid(woodDark, 0.5, 0.18, 0.16, -2.6, 2.1, 33.25); // arrow tip
  collideAt(-3.2, 33.5, 0.7);
  for (const lx of [-2.4, 2.4]) {
    block('bark', 0.25, 2.8, 0.25, lx, 1.4, 31);
    solid(lantern, 0.5, 0.6, 0.5, lx, 3.0, 31);
    collideAt(lx, 31, 0.6);
  }
  // waystone with a faint blue rune
  block('stone', 1.1, 1.7, 1.1, 4.6, 0.85, 31.6);
  solid(runeBlue, 0.4, 0.5, 0.12, 4.6, 1.1, 31.02);
  collideAt(4.6, 31.6, 1.4);

  // entrance: two big logs and a lintel with hanging vines
  for (const px of [-3, 3]) {
    block('bark', 1.1, 6, 1.1, px, 3, 26);
    collideAt(px, 26, 1.4);
  }
  block('bark', 7.6, 0.9, 1.1, 0, 6.3, 26);
  for (const vx of [-2.4, -1.4, 0.9, 2.2]) block('leaves', 0.45, 1.4 + ((vx * 7) % 3) * 0.2, 0.45, vx, 5.2, 25.7);
  solid(lantern, 0.5, 0.6, 0.5, 0, 5.4, 25.6);
  solid(clothRed, 0.9, 2.2, 0.1, 2.3, 4.6, 25.4); // Eldoria banner

  // ---------------------------------------------------------------- sword clearing: the stump and an ancient oak
  const [sx, sz] = F.sword.stump;
  block('bark', 1.0, 0.8, 1.0, sx, 0.4, sz);
  block('plank', 0.9, 0.1, 0.9, sx, 0.85, sz);
  collideAt(sx, sz, 1.1);
  const ox = -14;
  const oz = 12;
  block('bark', 1.6, 6.4, 1.6, ox, 3.2, oz);
  leafCanopy((cx, cy, cz) => block('leaves', 1, 1, 1, cx, cy, cz), ox, oz, 6.4, 3);
  collideAt(ox, oz, 2.2);
  // fallen branches
  block('bark', 2.6, 0.5, 0.5, -8.4, 0.25, 12.4);
  collideAt(-8.4, 12.4, 2.8, 0.7);

  const woodSword = newProp('woodSword', true, sx, sz);
  pbox(woodSword, woodSwordMat, 0.2, 1.0, 0.06, 0, 1.4, 0);
  pbox(woodSword, woodDark, 0.55, 0.1, 0.12, 0, 1.95, 0);
  pbox(woodSword, woodDark, 0.1, 0.45, 0.1, 0, 2.22, 0);
  pbox(woodSword, woodDark, 0.18, 0.1, 0.18, 0, 2.5, 0);
  woodSword.rotation.z = 0.08;
  pbox(woodSword, goldMat, 0.14, 0.14, 0.14, 0, 3.1, 0); // a small glint above, so it can be spotted from the path

  // ---------------------------------------------------------------- supply cave in the rock outcrop
  const R = F.cave.room;
  wall('stone', R.x0 - 1.6, -22, R.z0 - 1.6, R.z0, 4.2); // north wall
  wall('stone', R.x0 - 1.6, -22, R.z1, R.z1 + 1.6, 4.2); // south wall
  wall('stone', R.x0 - 1.6, R.x0, R.z0 - 1.6, R.z1 + 1.6, 4.2); // west wall
  wall('stone', R.x1, -22, R.z0 - 1.6, 12, 4.2); // east wall, north of the mouth
  wall('stone', R.x1, -22, 16, R.z1 + 1.6, 4.2); // east wall, south of the mouth
  block('stone', -22 - (R.x0 - 1.6), 1.0, R.z1 - R.z0 + 3.2, (R.x0 - 1.6 - 22) / 2, 4.7, (R.z0 + R.z1) / 2); // roof slab
  block('stone', 11.5, 1.6, 10.5, -29.5, 6.0, 14);
  block('stone', 8.2, 1.6, 7.4, -31.2, 7.6, 14);
  for (const [mx, my, mz] of [[-27, 5.3, 10], [-31, 6.9, 17], [-33, 8.5, 13], [-24.4, 5.3, 17.6]] as [number, number, number][]) solid(mossMat, 1.8, 0.3, 1.8, mx, my, mz);
  wall('stone', -43, -36.2, 5, 25, 6); // the rest of the hill, up to the map edge
  block('cobble', R.x1 - R.x0, 0.06, R.z1 - R.z0, (R.x0 + R.x1) / 2, 0.05, (R.z0 + R.z1) / 2); // floor
  solid(mossMat, 3, 0.1, 2.2, -26.4, 0.1, 11.4);
  // wall torches, a chest, barrels and crates: the hunters' hideout
  for (const tz of [11.6, 16.4]) {
    block('bark', 0.14, 0.9, 0.14, R.x0 + 0.3, 1.9, tz);
    solid(flameMat, 0.24, 0.26, 0.24, R.x0 + 0.3, 2.5, tz);
  }
  const [cxp, czp] = F.cave.chest;
  const caveChest = new THREE.Group(); // the hideout's chest: the Minecraft chest model, closed, front towards the cave mouth
  caveChest.position.set(cxp, 0, czp);
  addChest(caveChest, chestKit, false, geometries, Math.PI / 2);
  group.add(caveChest);
  collideAt(cxp, czp, 1.5, 1.1);
  for (const [bx, bz] of [[-33.2, 11], [-33.2, 17.2], [-32, 17.6]] as [number, number][]) {
    block('plank', 0.9, 1.1, 0.9, bx, 0.55, bz);
    solid(iron, 0.95, 0.12, 0.95, bx, 0.9, bz);
    collideAt(bx, bz, 1.0);
  }
  block('plank', 1, 1, 1, -33.2, 0.5, 14.2);
  collideAt(-33.2, 14.2 + 0.1, 1.0);
  for (const [gx, gz] of [[-29.4, 12.6], [-28.6, 15.4], [-30.4, 16]] as [number, number][]) solid(goldMat, 0.22, 0.05, 0.22, gx, 0.1, gz); // coins on the floor

  const potion = newProp('potion', true, cxp, czp);
  pbox(potion, potionRed, 0.34, 0.38, 0.34, 0, 1.5, 0);
  pbox(potion, glassMat, 0.16, 0.2, 0.16, 0, 1.78, 0);
  pbox(potion, corkMat, 0.14, 0.1, 0.14, 0, 1.93, 0);

  // ---------------------------------------------------------------- goblin camp
  const tent = (cx: number, cz: number, facing: 1 | -1, m: THREE.Material) => {
    solid(m, 4, 1.3, 4, cx, 0.65, cz);
    solid(m, 3.2, 1.2, 3.2, cx, 1.9, cz);
    solid(m, 2.2, 1.1, 2.2, cx, 3.05, cz);
    solid(woodDark, 0.3, 1.6, 0.3, cx, 4.3, cz);
    solid(clothGoblin, 0.9, 0.5, 0.1, cx + 0.5, 4.6, cz);
    solid(darkDoor, 0.14, 1.7, 1.5, cx + facing * 2.02, 0.85, cz);
    collide(cx - 2, cx + 2, cz - 2, cz + 2);
  };
  const [tcx, tcz] = F.camp.center;
  tent(tcx + 9, tcz - 5, -1, hideGreen);
  tent(tcx + 9, tcz + 5, -1, hideBrown);
  tent(tcx - 7.5, tcz - 1, 1, hideBrown);
  // campfire ringed by stones and log seats
  const [fx, fz] = F.camp.fire;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const lg = new THREE.BoxGeometry(1.3, 0.25, 0.28);
    lg.rotateY(a);
    lg.translate(fx + Math.cos(a) * 0.3, 0.16, fz + Math.sin(a) * 0.3);
    if (!buckets.has('bark')) buckets.set('bark', []);
    buckets.get('bark')!.push(lg);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    block('stone', 0.5, 0.35, 0.5, fx + Math.cos(a) * 1.15, 0.18, fz + Math.sin(a) * 1.15);
  }
  collideAt(fx, fz, 2.6);
  for (const [lx, lz] of [[fx, fz - 2.9], [fx, fz + 2.9]] as [number, number][]) {
    block('bark', 2.2, 0.5, 0.6, lx, 0.25, lz);
    collideAt(lx, lz, 2.3, 0.7);
  }
  const flames: THREE.Mesh[] = [];
  const flameA = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.55), flameMat);
  flameA.position.set(fx, 0.7, fz);
  const flameB = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), flameCore);
  flameB.position.set(fx + 0.1, 0.95, fz - 0.05);
  geometries.push(flameA.geometry, flameB.geometry);
  group.add(flameA, flameB);
  flames.push(flameA, flameB);
  // a smoke column that can be seen over the trees from the path: "something is camped up ahead"
  for (let i = 0; i < 9; i++) solid(smoke, 0.7 + i * 0.2, 1.1, 0.7 + i * 0.2, fx + i * 0.3 + Math.sin(i * 1.3) * 0.3, 1.6 + i * 1.25, fz + i * 0.12);
  // crates, barrels, banners
  for (const [kx, ky, kz] of [[13, 0.5, -10], [14.2, 0.5, -9.7], [13.5, 1.5, -9.9], [13, 0.5, 8.4]] as [number, number, number][]) block('plank', 1, 1, 1, kx, ky, kz);
  collideAt(13.1, -9.9, 2.4, 1.3);
  collideAt(13, 8.4, 1.1);
  for (const [bx, bz] of [[tcx + 3, 6.6], [tcx - 7.4, 3], [tcx - 6.2, 3.3], [tcx - 9, -6.8]] as [number, number][]) {
    block('plank', 0.9, 1.1, 0.9, bx, 0.55, bz);
    solid(iron, 0.95, 0.12, 0.95, bx, 0.9, bz);
    collideAt(bx, bz, 1.0);
  }
  for (const px of [3.6, 8.4]) {
    block('bark', 0.25, 4.2, 0.25, px, 2.1, 5.2);
    solid(clothGoblin, 0.1, 1.4, 1.0, px, 3.4, 5.2);
    collideAt(px, 5.2, 0.5);
  }
  // a rack of rough spears at the north end of the camp
  for (let i = 0; i < 4; i++) block('bark', 0.14, 2.2, 0.14, 8 + i * 0.5, 1.1, -11.4);
  collide(7.8, 9.7, -11.7, -11.1);

  // ---------------------------------------------------------------- bridge (starts broken) and its gate on the river
  const b0 = -14; // south end of the deck, on the south bank
  const b1 = -22; // north end of the deck, on the north bank
  const gapZ0 = F.bridge.gap.z0;
  const gapZ1 = F.bridge.gap.z1;
  const broken = newProp('bridgeBroken', true);
  pbox(broken, 'plank', 3.2, 0.2, b0 - gapZ1, 0, 0.11, (b0 + gapZ1) / 2);
  pbox(broken, 'plank', 3.2, 0.2, gapZ0 - b1, 0, 0.11, (gapZ0 + b1) / 2);
  pbox(broken, 'plank', 0.9, 0.12, 1.6, 0.5, -0.45, (gapZ0 + gapZ1) / 2); // a plank dangling in the gap
  pbox(broken, 'bark', 0.22, 0.9, 0.22, -1.5, 0.65, gapZ1 + 0.3);
  pbox(broken, 'bark', 0.22, 0.9, 0.22, 1.5, 0.65, gapZ1 + 0.3);
  pbox(broken, 'bark', 0.22, 0.9, 0.22, -1.5, 0.65, gapZ0 - 0.3);
  pbox(broken, 'bark', 0.22, 0.9, 0.22, 1.5, 0.65, gapZ0 - 0.3);
  pbox(broken, 'bark', 0.12, 0.12, 1.8, -1.5, 1.05, gapZ1 + 1.2);
  gated.push({ c: { minX: -1.8, maxX: 1.8, minZ: gapZ0, maxZ: gapZ1 }, prop: 'bridgeBroken' });
  const bridge = newProp('bridge', false);
  pbox(bridge, 'plank', 3.2, 0.2, b0 - b1, 0, 0.11, (b0 + b1) / 2);
  for (let z = b0 - 0.5; z >= b1 + 0.5; z -= 1.75) {
    pbox(bridge, 'bark', 0.22, 0.9, 0.22, -1.5, 0.65, z);
    pbox(bridge, 'bark', 0.22, 0.9, 0.22, 1.5, 0.65, z);
  }
  pbox(bridge, 'bark', 0.12, 0.12, b0 - b1, -1.5, 1.05, (b0 + b1) / 2);
  pbox(bridge, 'bark', 0.12, 0.12, b0 - b1, 1.5, 1.05, (b0 + b1) / 2);
  // riverbank rocks
  const rr = rng(31);
  for (let i = 0; i < 16; i++) {
    const x = (rr() < 0.5 ? -1 : 1) * (4 + rr() * 34);
    const south = rr() < 0.5;
    block('cobble', 0.8 + rr() * 0.8, 0.4 + rr() * 0.4, 0.8 + rr() * 0.8, x, 0.25, south ? F.river.z1 + 0.3 : F.river.z0 - 0.3);
  }

  // ---------------------------------------------------------------- guardian arena
  const [ax, az] = F.arena.center;
  const disc = new THREE.CircleGeometry(F.arena.radius, 28);
  disc.rotateX(-Math.PI / 2);
  const du = disc.getAttribute('uv');
  for (let i = 0; i < du.count; i++) du.setXY(i, du.getX(i) * F.arena.radius * 2, du.getY(i) * F.arena.radius * 2);
  disc.translate(ax, 0.04, az);
  buckets.get('cobble') ? buckets.get('cobble')!.push(disc) : buckets.set('cobble', [disc]);
  const inner = new THREE.CircleGeometry(4.6, 24);
  inner.rotateX(-Math.PI / 2);
  const iu = inner.getAttribute('uv');
  for (let i = 0; i < iu.count; i++) iu.setXY(i, iu.getX(i) * 9.2, iu.getY(i) * 9.2);
  inner.translate(ax, 0.06, az);
  if (!buckets.has('stone')) buckets.set('stone', []);
  buckets.get('stone')!.push(inner);
  // eight standing stones with glowing runes; the south (bridge side) and north (gate side) stay open
  for (const deg of [18, 54, 126, 162, 198, 234, 306, 342]) {
    const a = (deg * Math.PI) / 180;
    const px = ax + Math.cos(a) * 8.8;
    const pz = az + Math.sin(a) * 8.8;
    block('stone', 1.2, 4.4, 1.2, px, 2.2, pz);
    block('cobble', 1.5, 0.4, 1.5, px, 4.6, pz);
    solid(runeGreen, 0.5, 0.6, 0.5, px - Math.cos(a) * 0.7, 2.6, pz - Math.sin(a) * 0.7);
    collideAt(px, pz, 1.5);
  }
  // Ancient Key altar on the west side of the arena
  const [kx, kz] = F.key.altar;
  block('stone', 1.4, 1.0, 1.4, kx, 0.5, kz);
  block('cobble', 1.8, 0.3, 1.8, kx, 1.15, kz);
  solid(runeGreen, 0.3, 0.1, 0.3, kx + 0.5, 1.35, kz + 0.5);
  collideAt(kx, kz, 1.8);
  const keyProp = newProp('key', false, kx, kz);
  const keyModel = createItemModel('key', { size: 1.0 });
  keyModel.position.set(0, 2.0, 0);
  keyProp.add(keyModel);

  // ---------------------------------------------------------------- exit gate and beacon (the landmark)
  const [gx, gz] = F.exit.gate;
  for (const side of [-1, 1]) {
    block('stone', 3.4, 10, 3.4, side * 4.6, 5, gz);
    for (let i = 0; i < 3; i++) block('roof', 4.2 - i * 1.2, 0.8, 4.2 - i * 1.2, side * 4.6, 10.4 + i * 0.8, gz);
    collide(side * 4.6 - 1.7, side * 4.6 + 1.7, gz - 1.7, gz + 1.7);
    solid(clothRed, 1.4, 3.2, 0.1, side * 4.6, 6.2, gz + 1.76);
    solid(runeBlue, 0.4, 0.6, 0.1, side * 4.6, 3.2, gz + 1.76);
  }
  block('stone', 6.2, 1.6, 2.4, gx, 6.4, gz); // lintel
  wall('stone', -43, -6.3, -43, gz + 0.4, 4.6); // cliff either side of the gate
  wall('stone', 6.3, 43, -43, gz + 0.4, 4.6);
  for (const sx2 of [-1, 1]) for (let i = 0; i < 5; i++) solid(mossMat, 2.4, 0.3, 1.4, sx2 * (9 + i * 6), 4.7, gz + 0.5);
  block('bark', 0.9, 12, 0.9, gx, 13.6, gz); // beacon pole above the lintel
  solid(beaconGlow, 1.8, 1.4, 1.8, gx, 20.3, gz);
  solid(runeBlue, 0.8, 0.8, 0.8, gx, 21.7, gz);
  const gate = newProp('gate', true);
  pbox(gate, 'plank', 5.8, 5.4, 0.5, gx, 2.7, gz);
  pbox(gate, iron, 6.0, 0.28, 0.6, gx, 1.2, gz);
  pbox(gate, iron, 6.0, 0.28, 0.6, gx, 4.2, gz);
  pbox(gate, runeBlue, 0.7, 0.9, 0.12, gx, 2.8, gz + 0.3);
  gated.push({ c: { minX: gx - 2.9, maxX: gx + 2.9, minZ: gz - 0.6, maxZ: gz + 0.6 }, prop: 'gate' });
  const gateOpen = newProp('gateOpen', false);
  pbox(gateOpen, 'plank', 0.5, 5.4, 2.7, gx - 3.1, 2.7, gz + 1.5);
  pbox(gateOpen, 'plank', 0.5, 5.4, 2.7, gx + 3.1, 2.7, gz + 1.5);

  // ---------------------------------------------------------------- trees (deterministic, never on a route)
  const treeSpots: { x: number; z: number }[] = [];
  const spaced = (x: number, z: number, d: number) => treeSpots.every((t) => Math.hypot(t.x - x, t.z - z) >= d);
  const tree = (x: number, z: number, h: number) => {
    block('bark', 0.9, h, 0.9, x, h / 2, z);
    leafCanopy((cx, cy, cz) => block('leaves', 1, 1, 1, cx, cy, cz), x, z, h);
    collideAt(x, z, 1.4);
    treeSpots.push({ x, z });
  };
  const tr = rng(20261101);
  for (let gx0 = -38; gx0 <= 38; gx0 += 5.5) {
    for (let gz0 = -38; gz0 <= 38; gz0 += 5.5) {
      const x = gx0 + (tr() - 0.5) * 4;
      const z = gz0 + (tr() - 0.5) * 4;
      const h = 4.4 + tr() * 2.2;
      if (tr() < 0.28) continue; // a few natural gaps
      if (blocked(x, z, 1.2) || !spaced(x, z, 3.2)) continue;
      tree(x, z, h);
    }
  }
  // a dense wall of cheaper trees all round the map edge (3 boxes each) so the forest feels closed in
  for (let i = -41; i <= 41; i += 3.6) {
    for (const [x, z] of [[i, 40.6], [i, -40.6], [40.6, i], [-40.6, i]] as [number, number][]) {
      if (blocked(x, z, 0.5) || Math.abs(z + 40.6) < 1 && Math.abs(x) < 12) continue;
      if (!spaced(x, z, 2.6)) continue;
      const h = 5 + ((Math.abs(x * 7 + z * 3) % 10) / 10) * 2;
      block('bark', 0.9, h, 0.9, x, h / 2, z);
      block('leaves', 4.2, 2.2, 4.2, x, h + 0.6, z);
      block('leaves', 3.0, 1.6, 3.0, x, h + 2.4, z);
      block('leaves', 1.8, 1.2, 1.8, x, h + 3.8, z);
      collideAt(x, z, 1.4);
      treeSpots.push({ x, z });
    }
  }
  // fallen logs
  for (const [x, z, alongX] of [[-22, 30, true], [16, 26, false], [26, 10, true], [-26, -6, false], [20, -26, true], [-20, -28, false]] as [number, number, boolean][]) {
    if (blocked(x, z, -0.5) || !spaced(x, z, 2.4)) continue;
    block('bark', alongX ? 3.4 : 0.7, 0.7, alongX ? 0.7 : 3.4, x, 0.35, z);
    solid(mossMat, alongX ? 1.6 : 0.5, 0.1, alongX ? 0.5 : 1.6, x, 0.74, z);
    collide(alongX ? x - 1.7 : x - 0.35, alongX ? x + 1.7 : x + 0.35, alongX ? z - 0.35 : z - 1.7, alongX ? z + 0.35 : z + 1.7);
  }
  // bushes and rocks
  const br = rng(515);
  let bushes = 0;
  for (let i = 0; i < 90 && bushes < 34; i++) {
    const x = (br() - 0.5) * 80;
    const z = (br() - 0.5) * 80;
    if (blocked(x, z, -0.5) || !spaced(x, z, 1.8)) continue;
    block('leaves', 1.1, 0.8, 1.1, x, 0.4, z);
    block('leaves', 0.7, 0.5, 0.7, x + 0.2, 1.0, z - 0.1);
    collideAt(x, z, 1.1);
    treeSpots.push({ x, z });
    bushes++;
  }
  let rocks = 0;
  for (let i = 0; i < 80 && rocks < 24; i++) {
    const x = (br() - 0.5) * 80;
    const z = (br() - 0.5) * 80;
    if (blocked(x, z, -0.5) || !spaced(x, z, 1.8)) continue;
    const s = 0.9 + br() * 1.0;
    block(br() < 0.5 ? 'cobble' : 'stone', s, s * 0.7, s * 0.9, x, (s * 0.7) / 2, z);
    block('stone', s * 0.55, s * 0.5, s * 0.5, x + s * 0.5, (s * 0.5) / 2, z + s * 0.3);
    collideAt(x, z, s * 1.1);
    treeSpots.push({ x, z });
    rocks++;
  }
  // flowers in the clearings (decoration only, no collision)
  const fr = rng(88);
  for (const [cx, cz, r, n] of [[0, 37, 7, 22], [F.sword.clearing[0], F.sword.clearing[1], 5.5, 14], [0, -26, 4.5, 10]] as [number, number, number, number][]) {
    for (let i = 0; i < n; i++) {
      const a = fr() * Math.PI * 2;
      const d = fr() * r;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      if (nearLine(x, z, F.path, 1.8) || Math.hypot(x - F.spawn[0], z - F.spawn[1]) < 1.6 || Math.hypot(x - F.king[0], z - F.king[1]) < 1.6) continue;
      solid(flowerMats[i % flowerMats.length], 0.18, 0.26, 0.18, x, 0.15, z);
    }
  }

  // ---------------------------------------------------------------- distant hills and clouds
  const hr = rng(41);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const dist = 80 + hr() * 14;
    const w = 14 + hr() * 14;
    const h = 8 + hr() * 14;
    block('grass', w, h, w, Math.cos(a) * dist, h / 2 - 1, Math.sin(a) * dist);
  }
  const clouds = new THREE.Group();
  const cr = rng(5);
  for (let i = 0; i < 8; i++) {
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

  // ---------------------------------------------------------------- lights: only three, all cheap
  const campLight = new THREE.PointLight(0xffa24a, 5, 22, 1.6);
  campLight.position.set(fx, 1.6, fz);
  const arenaLight = new THREE.PointLight(0x7fffa0, 3, 28, 1.4);
  arenaLight.position.set(ax, 5, az);
  const beaconLight = new THREE.PointLight(0x7fd8ff, 4, 30, 1.3);
  beaconLight.position.set(gx, 16, gz + 3);
  group.add(campLight, arenaLight, beaconLight);

  // ---------------------------------------------------------------- merge static geometry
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
  buckets.forEach((geos, k) => mergeInto(geos, mats[k], k === 'grass' || k === 'dirt' || k === 'stone' || k === 'cobble', k !== 'grass' && k !== 'dirt'));
  solidBuckets.forEach((geos, m) => mergeInto(geos, m, false, m !== smoke));

  // StoryDirector reads this array every frame, so it is kept in sync with the visible props
  const live = colliders;
  for (const g of gated) if (props[g.prop].visible) live.push(g.c);

  return {
    group,
    colliders: live,
    bounds: F.bounds,
    props,
    update(t: number) {
      clouds.position.x = (t * 0.6) % 40;
      flameA.scale.y = 1 + Math.sin(t * 9) * 0.12;
      flameB.scale.y = 1 + Math.sin(t * 13 + 1) * 0.18;
      campLight.intensity = 5 + Math.sin(t * 11) * 0.7 + Math.sin(t * 5.3) * 0.4;
      arenaLight.intensity = 3 + Math.sin(t * 2.2) * 0.6;
      beaconLight.intensity = 4 + Math.sin(t * 1.7) * 0.8;
      beaconGlow.emissiveIntensity = 2.2 + Math.sin(t * 1.7) * 0.6;
      if (keyProp.visible) {
        keyModel.position.y = 2.0 + Math.sin(t * 2.2) * 0.15;
        keyModel.rotation.y = t * 1.2;
      }
      if (potion.visible) potion.position.y = Math.sin(t * 2.4) * 0.08;
      for (const g of gated) {
        const on = props[g.prop].visible;
        const idx = live.indexOf(g.c);
        if (on && idx < 0) live.push(g.c);
        if (!on && idx >= 0) live.splice(idx, 1);
      }
    },
    dispose() {
      disposeItemModel(keyModel);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
      chestKit.dispose();
    },
  };
}
