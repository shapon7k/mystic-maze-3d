/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTile, tiledBox, rng, TexKind, AabbCollider, Village } from './VillageBuilder';

/**
 * The Kingdom of Eldoria: one bounded map (x east, z south, walkable bounds +-42) made of four 42 m "chunks":
 *  - NW  The King's Castle: walled courtyard, keep, four corner towers, gate gap at x = -22, z = -11.
 *        A stone forecourt (plaza) lies in front of the gate, centred at (-20, -4).
 *  - NE  The town: four timber houses, a well.
 *  - SW  The farmland: wheat fields, a barn, fences.
 *  - SE  Forest and river: a river along x = 27..31 with a bridge at z = 8, thick forest on both banks.
 * Roads: dirt road from the plaza south along x = -20, and east along z = 8 over the bridge.
 * Far outside the bounds (north-east) a huge voxel mountain carries Malgrath's Dark Castle, so the story can show it.
 *
 * Props: fires (burning kingdom, flickers + lights), darkClouds (storm over the kingdom), portal (Malgrath's dark portal).
 */
export function buildKingdom(): Village {
  const group = new THREE.Group();
  group.name = 'KingdomOfEldoria';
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
    const m = new THREE.MeshStandardMaterial({ map: t ?? undefined, color: t ? 0xffffff : 0x888888, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    materials.push(m);
    mats[k] = m;
  });
  mats.roof.color.setHex(0xa8483a); // red royal roofs
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide, transparent: opacity < 1, opacity });
    materials.push(m);
    return m;
  };
  const water = new THREE.MeshStandardMaterial({ color: 0x3a74d6, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.82 });
  materials.push(water);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  materials.push(white);
  const glass = plain(0xffd98a, 0xffb347, 0.9);
  const doorMat = plain(0x4a2f17);
  const bannerRed = plain(0xc0392b);
  const gold = plain(0xf4c542, 0xf4c542, 0.5);
  const wheat = plain(0xd9b84a);
  const wheatDark = plain(0xc29d35);
  const lanternMat = plain(0xffe29a, 0xffb347, 1.4);
  const darkStone = plain(0x3c3c48);
  const darkCastleStone = plain(0x2b2740);
  const darkRoof = plain(0x1c1830);
  const darkGlow = plain(0x9ad0ff, 0x4aa8ff, 2.2);
  const darkPurple = plain(0xb07cff, 0x8a3dff, 1.8);
  const flameMat = plain(0xffa733, 0xff7a1a, 2);
  const flameCore = plain(0xffe28a, 0xffc94a, 2.2);

  const block = (k: TexKind, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  const solid = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!solidBuckets.has(m)) solidBuckets.set(m, []);
    solidBuckets.get(m)!.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  const wall = (k: TexKind, x0: number, x1: number, z0: number, z1: number, h: number) => {
    block(k, x1 - x0, h, z1 - z0, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };
  const flat = (k: TexKind, w: number, d: number, x: number, y: number, z: number) => block(k, w, 0.06, d, x, y, z);
  const newProp = (name: string, visible: boolean) => {
    const g = new THREE.Group();
    g.visible = visible;
    props[name] = g;
    group.add(g);
    return g;
  };
  const flicker: THREE.Mesh[] = [];
  const flame = (g: THREE.Object3D, x: number, y: number, z: number, s = 1) => {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 0.9 * s, 0.55 * s), flameMat);
    a.position.set(x, y + 0.45 * s, z);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.7 * s, 0.3 * s), flameCore);
    b.position.set(x + 0.08, y + 0.6 * s, z - 0.05);
    geometries.push(a.geometry, b.geometry);
    g.add(a, b);
    flicker.push(a, b);
  };

  // ---------------------------------------------------------------- ground and roads
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  buckets.set('grass', [ground]);

  flat('dirt', 4, 40, -20, 0.03, 23); // road south from the plaza
  flat('dirt', 62, 4, 11, 0.03, 8); // road east over the bridge
  flat('cobble', 18, 14, -20, 0.05, -4); // castle forecourt
  flat('cobble', 24, 24, -22, 0.05, -24); // castle courtyard
  flat('dirt', 3, 8, -22, 0.07, -17); // path from the gate to the keep door
  for (let x = -28; x <= -12; x += 4) flat('stone', 1.6, 1.2, x, 0.08, -4);

  // ---------------------------------------------------------------- NW chunk: the King's Castle
  wall('stone', -35.8, -25, -11.8, -10.2, 8); // south wall, left of the gate
  wall('stone', -19, -8.2, -11.8, -10.2, 8); // south wall, right of the gate
  wall('stone', -35.8, -8.2, -37.8, -36.2, 8); // north wall
  wall('stone', -35.8, -34.2, -37.8, -10.2, 8); // west wall
  wall('stone', -9.8, -8.2, -37.8, -10.2, 8); // east wall
  block('stone', 6.4, 1.6, 1.8, -22, 7.4, -11); // lintel above the gate
  for (const [cx, cz] of [[-35, -37], [-9, -37], [-35, -11], [-9, -11]] as [number, number][]) {
    block('stone', 5, 13, 5, cx, 6.5, cz);
    block('roof', 5.8, 1.3, 5.8, cx, 13.65, cz);
    block('roof', 3.6, 1.3, 3.6, cx, 14.95, cz);
    colliders.push({ minX: cx - 2.5, maxX: cx + 2.5, minZ: cz - 2.5, maxZ: cz + 2.5 });
  }
  for (const gx of [-26.8, -17.2]) {
    block('stone', 3.4, 11, 3.4, gx, 5.5, -11);
    block('roof', 4.2, 1.2, 4.2, gx, 11.6, -11);
    colliders.push({ minX: gx - 1.7, maxX: gx + 1.7, minZ: -12.7, maxZ: -9.3 });
    solid(bannerRed, 1.6, 4.2, 0.12, gx, 6.4, -9.2); // banners
    solid(gold, 0.7, 0.7, 0.14, gx, 7.4, -9.12);
  }
  for (let x = -35; x <= -9; x += 3) {
    if (x < -26 || x > -18) block('stone', 1.2, 1.1, 1.4, x, 8.55, -11);
    block('stone', 1.2, 1.1, 1.4, x, 8.55, -37);
  }
  for (let z = -34; z <= -14; z += 3) {
    block('stone', 1.4, 1.1, 1.2, -35, 8.55, z);
    block('stone', 1.4, 1.1, 1.2, -9, 8.55, z);
  }
  // the keep
  block('stone', 12, 12, 12, -22, 6, -28);
  colliders.push({ minX: -28, maxX: -16, minZ: -34, maxZ: -22 });
  for (let i = 0; i < 5; i++) block('roof', 13.2 - i * 2.6, 1.1, 13.2 - i * 2.6, -22, 12.55 + i * 1.1, -28);
  solid(gold, 0.3, 2.4, 0.3, -22, 19.4, -28);
  solid(bannerRed, 1.5, 1.0, 0.12, -21.2, 19.8, -28);
  solid(doorMat, 3, 4.2, 0.3, -22, 2.1, -21.9);
  for (const dx of [-4, -2.6, 2.6, 4]) solid(glass, 0.9, 1.4, 0.2, -22 + dx, 6.2, -21.95);
  for (const dx of [-3.4, 3.4]) solid(bannerRed, 1.1, 3.4, 0.12, -22 + dx, 3.4, -21.9);
  // torches at the gate and on the forecourt
  const torch = (x: number, z: number) => {
    block('bark', 0.3, 2.4, 0.3, x, 1.2, z);
    solid(lanternMat, 0.5, 0.5, 0.5, x, 2.65, z);
    colliders.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25 });
  };
  for (const [x, z] of [[-24.6, -8.4], [-19.4, -8.4], [-30, 1.5], [-10, 1.5]] as [number, number][]) torch(x, z);

  // ---------------------------------------------------------------- NE chunk: the town
  const house = (cx: number, cz: number, w: number, d: number, h: number) => {
    block('plank', w, h, d, cx, h / 2, cz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) block('bark', 0.5, h + 0.1, 0.5, cx + sx * (w / 2), h / 2, cz + sz * (d / 2));
    block('bark', w + 0.2, 0.35, d + 0.2, cx, h * 0.62, cz);
    for (let i = 0; i < 4; i++) block('roof', w + 1.6 - i * (w / 4.5), 0.95, d + 1.6, cx, h + 0.45 + i * 0.95, cz);
    const fz = cz + d / 2 + 0.03; // door faces south
    solid(doorMat, 1.3, 2.2, 0.12, cx, 1.1, fz);
    solid(glass, 1.0, 1.0, 0.1, cx - w / 3, 2.2, fz);
    solid(glass, 1.0, 1.0, 0.1, cx + w / 3, 2.2, fz);
    colliders.push({ minX: cx - w / 2 - 0.3, maxX: cx + w / 2 + 0.3, minZ: cz - d / 2 - 0.3, maxZ: cz + d / 2 + 0.3 });
  };
  house(6, 1, 8, 7, 4.2);
  house(18, 1, 8, 7, 4.6);
  house(6, -14, 8, 8, 4.4);
  house(19, -15, 9, 8, 4.8);
  // well
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    block('cobble', 0.9, 0.9, 0.9, 12.5 + Math.cos(ang) * 1.3, 0.45, -7 + Math.sin(ang) * 1.3);
  }
  solid(water, 1.8, 0.1, 1.8, 12.5, 0.6, -7);
  block('bark', 0.3, 2.4, 0.3, 11.3, 1.9, -7);
  block('bark', 0.3, 2.4, 0.3, 13.7, 1.9, -7);
  block('roof', 3.6, 0.5, 2.4, 12.5, 3.3, -7);
  colliders.push({ minX: 11, maxX: 14, minZ: -8.5, maxZ: -5.5 });

  // ---------------------------------------------------------------- SW chunk: farmland
  for (const [fx, fz] of [[-8, 20], [-8, 35]] as [number, number][]) {
    block('dirt', 12, 0.08, 12, fx, 0.04, fz);
    for (let r = 0; r < 5; r++) solid(r % 2 ? wheat : wheatDark, 0.9, 1.0, 10.4, fx - 4.4 + r * 2.2, 0.55, fz);
    block('plank', 12.4, 0.8, 0.2, fx, 0.4, fz - 6.2);
    block('plank', 12.4, 0.8, 0.2, fx, 0.4, fz + 6.2);
    block('plank', 0.2, 0.8, 12.4, fx + 6.2, 0.4, fz);
    colliders.push({ minX: fx - 6.3, maxX: fx + 6.3, minZ: fz - 6.3, maxZ: fz - 6.1 }, { minX: fx - 6.3, maxX: fx + 6.3, minZ: fz + 6.1, maxZ: fz + 6.3 }, { minX: fx + 6.1, maxX: fx + 6.3, minZ: fz - 6.3, maxZ: fz + 6.3 });
  }
  // barn
  block('plank', 10, 6, 8, -32, 3, 24);
  for (let i = 0; i < 5; i++) block('roof', 11.6 - i * 2.2, 0.95, 9.6, -32, 6.45 + i * 0.95, 24);
  solid(doorMat, 3.4, 4, 0.14, -32, 2, 28.08);
  block('bark', 3.8, 0.3, 0.2, -32, 4.2, 28.1);
  colliders.push({ minX: -37.3, maxX: -26.7, minZ: 19.7, maxZ: 28.3 });
  // hay bales
  for (const [x, z] of [[-27.5, 31], [-26.2, 31.4], [-27, 32.4]] as [number, number][]) solid(wheat, 1.2, 1.0, 1.2, x, 0.5, z);

  // ---------------------------------------------------------------- SE chunk: river, bridge, forest
  for (const [z0, z1] of [[-42, 6.5], [9.5, 42]] as [number, number][]) {
    solid(water, 4, 0.2, z1 - z0, 29, 0.02, (z0 + z1) / 2);
    colliders.push({ minX: 27, maxX: 31, minZ: z0, maxZ: z1 });
  }
  block('plank', 6.4, 0.3, 3, 29, 0.25, 8); // bridge deck
  for (const sz of [-1.4, 1.4]) block('bark', 6.4, 0.7, 0.25, 29, 0.8, 8 + sz);
  // trees
  const tree = (x: number, z: number, hgt: number) => {
    block('bark', 0.9, hgt, 0.9, x, hgt / 2, z);
    block('leaves', 4.2, 2.2, 4.2, x, hgt + 0.6, z);
    block('leaves', 3.0, 1.6, 3.0, x, hgt + 2.4, z);
    block('leaves', 1.8, 1.2, 1.8, x, hgt + 3.8, z);
    colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
  };
  const tr = rng(2026);
  const treeSpots: [number, number][] = [];
  for (let i = 0; i < 26; i++) treeSpots.push([8 + tr() * 15, 15 + tr() * 25]); // SE forest
  for (let i = 0; i < 22; i++) treeSpots.push([33 + tr() * 8, -40 + tr() * 80]); // east bank
  for (const [x, z] of [[-40, 4], [-38, 14], [1, 28], [-40, 38], [1, 40], [-14, 8]] as [number, number][]) treeSpots.push([x, z]); // farmland edge
  for (const [x, z] of [[-4, -8], [3, -26], [2, -34]] as [number, number][]) treeSpots.push([x, z]); // town edge
  for (const [x, z] of treeSpots) {
    if (Math.abs(x - 29) < 4.2) continue; // keep the river clear
    if (Math.abs(z - 8) < 3.5 && x > 4) continue; // keep the east road clear
    tree(x, z, 4.4 + tr() * 2.2);
  }
  // lamp posts along the roads
  const lamp = (x: number, z: number) => {
    block('bark', 0.3, 3.4, 0.3, x, 1.7, z);
    block('bark', 1.1, 0.25, 0.25, x + 0.45, 3.35, z);
    solid(lanternMat, 0.5, 0.7, 0.5, x + 0.9, 3.0, z);
    colliders.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25 });
  };
  lamp(-17.6, 12);
  lamp(-22.4, 24);
  lamp(2, 5.8);
  lamp(16, 10.2);

  // ---------------------------------------------------------------- distant mountain with Malgrath's Dark Castle
  const MX = 52;
  const MZ = -76;
  for (let i = 0; i < 11; i++) {
    const s = 62 - i * 3.6;
    solid(darkStone, s, 4, s, MX, i * 4 + 2, MZ);
    block('grass', s * 0.98, 0.3, s * 0.98, MX, i * 4 + 4.05, MZ);
  }
  const top = 44;
  solid(darkCastleStone, 22, 3, 22, MX, top + 1.5, MZ); // castle terrace
  solid(darkCastleStone, 14, 16, 14, MX, top + 11, MZ); // keep
  for (let i = 0; i < 3; i++) solid(darkRoof, 15.4 - i * 4.4, 1.4, 15.4 - i * 4.4, MX, top + 19.7 + i * 1.4, MZ);
  for (const [dx, dz] of [[-10, -10], [10, -10], [-10, 10], [10, 10]] as [number, number][]) {
    solid(darkCastleStone, 4.4, 20, 4.4, MX + dx, top + 13, MZ + dz);
    solid(darkRoof, 5.2, 1.4, 5.2, MX + dx, top + 23.7, MZ + dz);
    solid(darkGlow, 0.9, 1.6, 0.3, MX + dx, top + 16, MZ + dz + (dz > 0 ? 2.3 : -2.3));
  }
  // the tall tower where the Princess is locked in
  solid(darkCastleStone, 6, 30, 6, MX - 3, top + 18, MZ - 2);
  solid(darkRoof, 7, 1.6, 7, MX - 3, top + 33.8, MZ - 2);
  solid(darkRoof, 4, 2.4, 4, MX - 3, top + 35.8, MZ - 2);
  solid(darkGlow, 1.6, 2.2, 0.3, MX - 3, top + 28, MZ - 2 + 3.1);
  solid(darkGlow, 1.6, 2.2, 0.3, MX - 3, top + 24, MZ - 2 + 3.1);
  solid(darkGlow, 1.4, 2, 0.3, MX - 3 + 3.1, top + 28, MZ - 2);
  for (const dx of [-3, 0, 3]) solid(darkGlow, 1.2, 2, 0.3, MX + dx * 1.4, top + 12, MZ + 7.1); // keep windows
  const crystalGlow = new THREE.PointLight(0x8a5cff, 30, 120, 1.1);
  crystalGlow.position.set(MX - 3, top + 26, MZ + 6);
  group.add(crystalGlow);
  // forest at the foot of the mountain and ring of far hills
  for (let i = 0; i < 30; i++) {
    const a = tr() * Math.PI * 2;
    const r = 44 + tr() * 8;
    const x = MX + Math.cos(a) * r;
    const z = MZ + Math.sin(a) * r;
    block('bark', 0.9, 5, 0.9, x, 2.5, z);
    block('leaves', 4.2, 2.2, 4.2, x, 5.6, z);
    block('leaves', 2.4, 1.6, 2.4, x, 7.4, z);
  }
  const hr = rng(77);
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2;
    const dist = 80 + hr() * 14;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    if (Math.hypot(x - MX, z - MZ) < 62) continue;
    const w = 14 + hr() * 14;
    const h = 8 + hr() * 14;
    block('grass', w, h, w, x, h / 2 - 1, z);
  }

  // ---------------------------------------------------------------- clouds
  const clouds = new THREE.Group();
  const cr = rng(7);
  const makeClouds = (m: THREE.Material, count: number, y0: number, ySpread: number, spread: number) => {
    const g = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const cg: THREE.BufferGeometry[] = [];
      const cx = (cr() - 0.5) * spread;
      const cz = (cr() - 0.5) * spread;
      for (let k = 0; k < 4; k++) cg.push(new THREE.BoxGeometry(7 + cr() * 7, 1.6, 4 + cr() * 4).translate(cx + k * 5, y0 + cr() * ySpread, cz + (cr() - 0.5) * 5));
      const merged = mergeGeometries(cg, false);
      cg.forEach((c) => c.dispose());
      if (merged) {
        geometries.push(merged);
        g.add(new THREE.Mesh(merged, m));
      }
    }
    return g;
  };
  clouds.add(makeClouds(white, 9, 38, 8, 160));
  group.add(clouds);
  const stormMat = plain(0x2a2238, 0x1a1030, 0.4);
  const darkClouds = props.darkClouds = makeClouds(stormMat, 16, 30, 6, 90);
  darkClouds.visible = false;
  group.add(darkClouds);

  // ---------------------------------------------------------------- props: fires and the dark portal
  const fires = newProp('fires', false);
  for (const [x, z, s] of [
    [-27, -2, 1.4], [-13, -2, 1.2], [-21, -9.5, 1.6], [-30, -8, 1], [-12, -8, 1.1], [-20, 2, 1.1],
    [3, -3, 1.2], [9, 4.5, 1], [15, 4.6, 1.3], [21, -3, 1.2], [4, -10, 1.4], [16, -11, 1],
    [-8, 14, 1.1], [-8, 28, 1.3],
  ] as [number, number, number][]) flame(fires, x, 0.1, z, s);
  for (const [x, y, z] of [[6, 5.6, 1], [18, 5.9, 1], [-35, 14.6, -11], [-9, 14.6, -11], [-26.8, 12.6, -11]] as [number, number, number][]) flame(fires, x, y, z, 1.5); // roofs and towers
  const fireLights = [new THREE.PointLight(0xff8a3a, 0, 30, 1.4), new THREE.PointLight(0xff8a3a, 0, 30, 1.4), new THREE.PointLight(0xff8a3a, 0, 30, 1.4)];
  fireLights[0].position.set(-20, 3, -4);
  fireLights[1].position.set(12, 3.5, 0);
  fireLights[2].position.set(-10, 4, -12);
  group.add(...fireLights);

  const portal = newProp('portal', false);
  const portalMat = plain(0x9a6bff, 0x7a3bff, 1.6, 0.7);
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 12, 1.6), portalMat);
  pillar.position.set(-20, 6, -1);
  const ring = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 5.2), darkPurple);
  ring.position.set(-20, 0.2, -1);
  geometries.push(pillar.geometry, ring.geometry);
  portal.add(pillar, ring);
  const portalLight = new THREE.PointLight(0xa070ff, 0, 26, 1.3);
  portalLight.position.set(-20, 3, 0);
  group.add(portalLight);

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
  buckets.forEach((geos, k) => mergeInto(geos, mats[k], k === 'grass' || k === 'dirt' || k === 'cobble' || k === 'stone', k !== 'grass' && k !== 'dirt' && k !== 'cobble'));
  solidBuckets.forEach((geos, m) => mergeInto(geos, m, false, m !== water));

  return {
    group,
    colliders,
    bounds: 42,
    props,
    update(t: number) {
      clouds.position.x = (t * 0.6) % 40;
      darkClouds.position.x = (t * 0.9) % 30;
      const burning = fires.visible;
      flicker.forEach((m, i) => {
        m.scale.y = 1 + Math.sin(t * (9 + (i % 5)) + i) * 0.16;
      });
      fireLights.forEach((l, i) => {
        l.intensity = burning ? 7 + Math.sin(t * 11 + i * 2) * 1 + Math.sin(t * 5.3 + i) * 0.6 : 0;
      });
      portalLight.intensity = portal.visible ? 10 + Math.sin(t * 6) * 2 : 0;
      pillar.rotation.y = t * 1.4;
      ring.rotation.y = -t * 0.9;
      crystalGlow.intensity = 30 + Math.sin(t * 2.2) * 6;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
    },
  };
}
