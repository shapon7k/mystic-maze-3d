/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTile, imageTile, tiledBox, rng, TexKind, AabbCollider, Village } from './VillageBuilder';
import craftFrontUrl from '../assets/blocks/crafting_front.png';
import craftSideUrl from '../assets/blocks/crafting_side.png';
import craftTopUrl from '../assets/blocks/crafting_top.png';
import planksUrl from '../assets/blocks/planks.png';

/**
 * The Minecraft wilderness for "Day 1": grass, oak trees, a river, a rocky mountain with coal, and a build
 * site. Layout (x east, z south): start at the south edge, oak at (-6, 10), animals around (9, 19),
 * build site at (2, 2) with the door facing south, river at x < -22, mountain at x > 12, z < -12.
 *
 * Things that appear during the story are named props: table, table2, furnace, torches, house, door,
 * doorOpen, bed, oak (the tree that gets chopped).
 */
export function buildWild(): Village {
  const group = new THREE.Group();
  group.name = 'MinecraftWild';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<TexKind, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Object3D> = {};
  /** colliders that only exist while their prop is visible */
  const gated: { c: AabbCollider; prop: string }[] = [];

  const mats = {} as Record<TexKind, THREE.MeshStandardMaterial>;
  const kinds: TexKind[] = ['grass', 'dirt', 'plank', 'bark', 'leaves', 'stone', 'roof', 'coal', 'wool', 'cobble'];
  kinds.forEach((k, i) => {
    const t = paintTile(k, i + 1);
    if (t) textures.push(t);
    const m = new THREE.MeshStandardMaterial({ map: t ?? undefined, color: t ? 0xffffff : 0x888888, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    materials.push(m);
    mats[k] = m;
  });
  const plain = (color: number, emissive = 0, ei = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide });
    materials.push(m);
    return m;
  };
  const water = new THREE.MeshStandardMaterial({ color: 0x3a74d6, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.8 });
  materials.push(water);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  materials.push(white);
  const flameMat = plain(0xffb347, 0xff9a2e, 1.6);
  const bedRed = plain(0xc0392b);

  /** world-fixed box that is merged with all others of the same texture */
  const block = (k: TexKind, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  /** box inside a named prop group */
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
  // crafting table: front/side/top/bottom tiles on a unit cube (+x -x +y -y +z -z)
  const craftTiles = [craftSideUrl, craftTopUrl, planksUrl, craftFrontUrl].map((u) => imageTile(u));
  craftTiles.forEach((t) => t && textures.push(t));
  const craftMat = (t: THREE.Texture | null) => {
    const m = new THREE.MeshStandardMaterial({ map: t ?? undefined, color: t ? 0xffffff : 0xb08548, roughness: 1, metalness: 0 });
    materials.push(m);
    return m;
  };
  const craftMats = [craftMat(craftTiles[0]), craftMat(craftTiles[0]), craftMat(craftTiles[1]), craftMat(craftTiles[2]), craftMat(craftTiles[3]), craftMat(craftTiles[3])];
  const craftingTable = (g: THREE.Group, x: number, y: number, z: number) => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, craftMats);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
  };
  const newProp = (name: string, visible: boolean, x = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.visible = visible;
    props[name] = g;
    group.add(g);
    return g;
  };

  // ---- ground and river ----
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  if (!buckets.has('grass')) buckets.set('grass', []);
  buckets.get('grass')!.push(ground);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(9, 130).rotateX(-Math.PI / 2), water);
  river.position.set(-26.5, 0.06, 0);
  geometries.push(river.geometry);
  group.add(river);
  colliders.push({ minX: -31, maxX: -22, minZ: -50, maxZ: 50 });
  // sandy-dirt banks
  block('dirt', 1.6, 0.05, 130, -21.2, 0.03, 0);
  block('dirt', 1.6, 0.05, 130, -31.8, 0.03, 0);

  // ---- trees ----
  const tree = (x: number, z: number, h: number, collide = true) => {
    block('bark', 0.9, h, 0.9, x, h / 2, z);
    block('leaves', 4.0, 2.0, 4.0, x, h + 0.5, z);
    block('leaves', 2.6, 1.6, 2.6, x, h + 2.2, z);
    block('leaves', 1.4, 1.0, 1.4, x, h + 3.4, z);
    if (collide) colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
  };
  const spots: [number, number, number][] = [
    [-14, 20, 4.8], [-12, 2, 5], [-16, -10, 5.5], [-10, -22, 5], [-8, 30, 5], [16, 30, 5.2], [28, 18, 5.5],
    [24, 4, 5], [-4, -16, 4.8], [4, -26, 5.4], [-18, 34, 5.8], [32, 32, 5.5], [34, -4, 5.2], [-12, -32, 5.6],
  ];
  spots.forEach(([x, z, h]) => tree(x, z, h));

  // the oak that Steve punches: a prop so it can vanish once the wood is collected
  const oak = newProp('oak', true, -6, 10);
  pbox(oak, 'bark', 0.9, 5, 0.9, 0, 2.5, 0);
  pbox(oak, 'leaves', 4.2, 2.0, 4.2, 0, 5.5, 0);
  pbox(oak, 'leaves', 2.8, 1.6, 2.8, 0, 7.2, 0);
  pbox(oak, 'leaves', 1.5, 1.0, 1.5, 0, 8.4, 0);
  gated.push({ c: { minX: -6.8, maxX: -5.2, minZ: 9.2, maxZ: 10.8 }, prop: 'oak' });

  // ---- rocky mountain with coal ----
  const mx0 = 14;
  for (let tier = 0; tier < 6; tier++) {
    const inset = tier * 2.2;
    const w = 22 - inset * 1.4;
    const d = 26 - inset * 1.4;
    block('stone', w, 2.0, d, mx0 + 11 + inset * 0.2, 1 + tier * 2.0, -26);
  }
  colliders.push({ minX: mx0, maxX: mx0 + 26, minZ: -40, maxZ: -13 });
  for (const [cz, cy] of [[-20, 1.2], [-22.3, 2.6], [-25, 1.1], [-19, 3.4], [-28, 2.2]] as [number, number][]) {
    block('coal', 0.5, 1.0, 1.0, mx0 + 0.25 - 0.1, cy, cz);
  }
  // loose cobblestone around the base
  for (const [x, z] of [[11.5, -17], [12.2, -24], [11.2, -28], [13, -14.5]] as [number, number][]) block('cobble', 0.8, 0.5, 0.8, x, 0.25, z);

  // ---- animals live in Mobs; a fenced-off flower patch is just decoration ----
  for (const [x, z] of [[2, 22], [-2, 25], [5, 27], [12, 24], [14, 12]] as [number, number][]) {
    block('leaves', 0.5, 0.25, 0.5, x, 0.12, z);
  }

  // ---- crafting table (by the oak) ----
  const table = newProp('table', false, -9.2, 12);
  craftingTable(table, 0, 0.5, 0);
  gated.push({ c: { minX: -9.8, maxX: -8.6, minZ: 11.4, maxZ: 12.6 }, prop: 'table' });

  // ---- the first house: a 7x7 shell at (2, 2), door in the south wall ----
  const hx = 2;
  const hz = 2;
  const house = newProp('house', false, hx, hz);
  const wallH = 3.6;
  pbox(house, 'dirt', 7, 0.2, 7, 0, 0.1, 0); // floor
  pbox(house, 'plank', 7, wallH, 0.4, 0, wallH / 2, -3.3); // north
  pbox(house, 'plank', 0.4, wallH, 7, -3.3, wallH / 2, 0); // west
  pbox(house, 'plank', 0.4, wallH, 7, 3.3, wallH / 2, 0); // east
  // south wall with a 1.2m door gap at x = 0
  pbox(house, 'plank', 2.9, wallH, 0.4, -2.05, wallH / 2, 3.3);
  pbox(house, 'plank', 2.9, wallH, 0.4, 2.05, wallH / 2, 3.3);
  pbox(house, 'plank', 1.2, 1.4, 0.4, 0, wallH - 0.7, 3.3);
  pbox(house, plain(0xffd98a, 0xffb347, 0.8), 0.9, 0.9, 0.5, -3.3, 2.2, -1.6); // windows
  pbox(house, plain(0xffd98a, 0xffb347, 0.8), 0.9, 0.9, 0.5, 3.3, 2.2, 1.6);
  for (let i = 0; i < 3; i++) pbox(house, 'roof', 8.2 - i * 2.4, 0.9, 8.2 - i * 2.4, 0, wallH + 0.45 + i * 0.9, 0);
  // collision: four wall slabs (the door gap stays open)
  const hc = (x0: number, x1: number, z0: number, z1: number) => gated.push({ c: { minX: hx + x0, maxX: hx + x1, minZ: hz + z0, maxZ: hz + z1 }, prop: 'house' });
  hc(-3.6, 3.6, -3.6, -3.0);
  hc(-3.6, -3.0, -3.6, 3.6);
  hc(3.0, 3.6, -3.6, 3.6);
  hc(-3.6, -0.6, 3.0, 3.6);
  hc(0.6, 3.6, 3.0, 3.6);

  const door = newProp('door', false, hx, hz);
  pbox(door, 'roof', 1.2, 2.2, 0.16, 0, 1.1, 3.3);
  const doorOpen = newProp('doorOpen', false, hx, hz);
  pbox(doorOpen, 'roof', 0.16, 2.2, 1.2, -0.55, 1.1, 3.9);
  // the closed door seals the gap
  const doorBlock = { minX: hx - 0.6, maxX: hx + 0.6, minZ: hz + 3.0, maxZ: hz + 3.6 };
  gated.push({ c: doorBlock, prop: 'door' });

  const furnace = newProp('furnace', false, hx, hz);
  pbox(furnace, 'cobble', 1, 1, 1, 2.4, 0.7, -2.6);
  pbox(furnace, plain(0x1a1a1a), 0.6, 0.35, 0.05, 2.4, 0.6, -2.08);
  const table2 = newProp('table2', false, hx, hz);
  craftingTable(table2, 0.9, 0.7, -2.6);
  const bed = newProp('bed', false, hx, hz);
  pbox(bed, 'wool', 1.1, 0.35, 2.0, -2.2, 0.5, -1.8);
  pbox(bed, bedRed, 1.1, 0.2, 1.1, -2.2, 0.75, -1.3);
  pbox(bed, 'plank', 1.1, 0.3, 0.2, -2.2, 0.45, -2.85);

  const torches = newProp('torches', false);
  const torchSpots: [number, number][] = [[hx - 1.6, hz + 4.6], [hx + 1.6, hz + 4.6], [hx - 4.6, hz + 1], [hx + 4.6, hz + 1], [hx - 0.5, hz - 0.8], [hx + 2.5, hz + 2.2]];
  for (const [x, z] of torchSpots) {
    pbox(torches, 'bark', 0.14, 0.9, 0.14, x, 0.45, z);
    pbox(torches, flameMat, 0.2, 0.2, 0.2, x, 1.0, z);
  }
  // only two real lights (cheap): one at the door, one inside the house
  const lightDoor = new THREE.PointLight(0xffa24a, 0, 16, 1.5);
  lightDoor.position.set(hx, 1.6, hz + 5);
  const lightIn = new THREE.PointLight(0xffb55a, 0, 12, 1.6);
  lightIn.position.set(hx, 2.4, hz);
  group.add(lightDoor, lightIn);

  // ---- "The Lost Princess" extras (all hidden until an episode shows them) ----
  // broken / repaired plank bridge over the river at z = -4
  const bridgeBroken = newProp('bridgeBroken', false);
  pbox(bridgeBroken, 'plank', 3.6, 0.3, 2.2, -23.2, 0.2, -4);
  pbox(bridgeBroken, 'plank', 3.6, 0.3, 2.2, -29.8, 0.2, -4);
  pbox(bridgeBroken, 'plank', 0.8, 0.2, 1.6, -25.4, -0.1, -3.2);
  const bridge = newProp('bridge', false);
  pbox(bridge, 'plank', 10, 0.3, 2.2, -26.5, 0.2, -4);
  pbox(bridge, 'bark', 0.25, 0.9, 0.25, -21.8, 0.7, -2.95);
  pbox(bridge, 'bark', 0.25, 0.9, 0.25, -31.2, 0.7, -2.95);
  pbox(bridge, 'bark', 10, 0.12, 0.12, -26.5, 1.1, -2.95);

  // a small walled cave room at the foot of the mountain (back wall is the mountain itself)
  const cave = newProp('cave', false);
  const caveRock = plain(0x3d3d46);
  const cx0 = 18, cx1 = 34, cz1 = -1;
  // south wall with a 2.4m gap at x = 26
  pbox(cave, caveRock, 6.8, 5, 1, 26 - 1.2 - 3.4, 2.5, cz1);
  pbox(cave, caveRock, 6.8, 5, 1, 26 + 1.2 + 3.4, 2.5, cz1);
  pbox(cave, caveRock, 2.4, 2.3, 1, 26, 3.85, cz1);
  pbox(cave, caveRock, 1, 5, 12, cx0, 2.5, -7);
  pbox(cave, caveRock, 1, 5, 12, cx1, 2.5, -7);
  pbox(cave, plain(0x23232b), 16, 0.12, 12, 26, 0.06, -7); // dark floor
  const cc = (x0: number, x1: number, z0: number, z1: number) => gated.push({ c: { minX: x0, maxX: x1, minZ: z0, maxZ: z1 }, prop: 'cave' });
  cc(cx0 - 0.6, cx0 + 0.6, -13, cz1 + 0.6);
  cc(cx1 - 0.6, cx1 + 0.6, -13, cz1 + 0.6);
  cc(cx0, 24.8, cz1 - 0.6, cz1 + 0.6);
  cc(27.2, cx1, cz1 - 0.6, cz1 + 0.6);
  // spike trap tiles
  const traps = newProp('traps', false);
  for (const [x, z] of [[24, -5], [28, -5], [26, -8.5]] as [number, number][]) {
    pbox(traps, plain(0x8a8a92), 0.9, 0.12, 0.9, x, 0.18, z);
    for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) pbox(traps, plain(0xb8b8c4), 0.1, 0.45, 0.1, x + dx, 0.4, z + dz);
  }
  // magic crystals
  const crystalMat = plain(0xb06bff, 0x9a4dff, 1.4);
  for (const [i, x, z] of [[1, 21, -10], [2, 31, -10.5], [3, 27, -4.2]] as [number, number, number][]) {
    const c = newProp('crystal' + i, false, x, z);
    pbox(c, crystalMat, 0.5, 1.0, 0.5, 0, 0.9, 0).rotation.y = 0.7;
    pbox(c, 'cobble', 0.9, 0.4, 0.9, 0, 0.2, 0);
  }
  const lightCave = new THREE.PointLight(0xb08cff, 0, 22, 1.4);
  lightCave.position.set(26, 3, -6);
  group.add(lightCave);

  // ---- distant hills + clouds ----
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

  // ---- merge static blocks per texture ----
  buckets.forEach((geos, k) => {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.receiveShadow = k === 'grass' || k === 'dirt' || k === 'stone';
    mesh.castShadow = k !== 'grass' && k !== 'dirt';
    group.add(mesh);
  });

  // StoryDirector reads this array every frame, so we keep it in sync with the visible props
  const live = colliders;

  for (const g of gated) if (props[g.prop].visible) live.push(g.c);

  return {
    group,
    colliders: live,
    bounds: 42,
    props,
    update(t: number) {
      clouds.position.x = (t * 0.6) % 40;
      const lit = props.torches.visible ? 1 : 0;
      lightDoor.intensity = lit * (4 + Math.sin(t * 11) * 0.6);
      lightCave.intensity = props.cave.visible ? 7 + Math.sin(t * 7) * 0.8 : 0;
      lightIn.intensity = lit * (props.house.visible ? 3 + Math.sin(t * 9 + 1) * 0.5 : 0);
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
      textures.forEach((t) => t.dispose());
    },
  };
}
