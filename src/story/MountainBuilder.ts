/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTile, tiledBox, rng, leafCanopy, TexKind, AabbCollider, Village, tileTint } from './VillageBuilder';

/**
 * The Mountain of Shadows for "The Lost Princess" level 3. One bounded map (x east, z south, bounds +-42)
 * that really climbs: the hero walks up stairs, so the ground has a height (`Village.heightAt`).
 *
 *   z  26..42   Foothill field (height 0): start at (0, 38), dead trees and boulders
 *   z  12..26   Stairway 1 (x -14..-6), height 0 -> 3.5
 *   z   4..12   Ledge 1 (x -14..14), height 3.5
 *   z -10..4    Stairway 2 (x 6..14), height 3.5 -> 7
 *   z -16..-10  Ledge 2 (x -14..14), height 7
 *   z -20..-16  Cave tunnel (x -2..2), height 7
 *   z -40..-20  Crystal Cave (x -14..14), height 7: crystals, spike traps, the Stone Golem at (0, -37.5)
 *
 * Everything else is solid rock: a voxel mountain that rises to the north. Its colliders are generated from the
 * walkable areas, so the hero can never leave the path.
 *
 * Props: cave (glowing mouth + cave lights), traps, crystal1-3.
 */
export function buildMountain(): Village {
  const group = new THREE.Group();
  group.name = 'MountainOfShadows';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<TexKind, THREE.BufferGeometry[]>();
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
  // gloomy tints: withered grass, cold dark rock, pale snow
  mats.grass.color.setHex(0x93a35f);
  mats.leaves.color.setHex(0x84a85a);
  mats.stone.color.setHex(0x6e6c84);
  mats.cobble.color.setHex(0x8c8ca2);
  mats.wool.color.setHex(0xdfe5f2);
  mats.bark.color.setHex(0x7a6a58);
  const plain = (color: number, emissive = 0, ei = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide });
    materials.push(m);
    return m;
  };
  const purple = plain(0xc08cff, 0x9a4dff, 1.6);
  const flame = plain(0xffb347, 0xff9a2e, 1.6);
  const spike = plain(0xb8b8c4);
  const spikeBase = plain(0x8a8a92);
  const caveFloor = plain(0x2c2a38);
  const white = new THREE.MeshBasicMaterial({ color: 0xb4b8cc });
  materials.push(white);

  /** world-fixed box merged with all others of the same texture */
  const block = (k: TexKind, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  /** single (not merged) box in a group */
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

  // ---------------------------------------------------------------- walkable areas and height
  interface Region {
    x0: number; x1: number; z0: number; z1: number;
    h0: number; h1: number;
    /** stairs only: number of steps; they climb from z1 (low end, south) to z0 (high end, north) */
    steps?: number;
  }
  const flat = (x0: number, x1: number, z0: number, z1: number, h: number): Region => ({ x0, x1, z0, z1, h0: h, h1: h });
  const stairs = (x0: number, x1: number, z0: number, z1: number, h0: number, h1: number, steps: number): Region => ({ x0, x1, z0, z1, h0, h1, steps });

  const FIELD = flat(-42, 42, 26, 42, 0);
  const STAIRS1 = stairs(-14, -6, 12, 26, 0, 3.5, 7);
  const LEDGE1 = flat(-14, 14, 4, 12, 3.5);
  const STAIRS2 = stairs(6, 14, -10, 4, 3.5, 7, 7);
  const LEDGE2 = flat(-14, 14, -16, -10, 7);
  const TUNNEL = flat(-2, 2, -20, -16, 7);
  const CAVE = flat(-14, 14, -40, -20, 7);
  const REGIONS = [FIELD, STAIRS1, LEDGE1, STAIRS2, LEDGE2, TUNNEL, CAVE];
  const CAVE_H = 7;

  const inside = (r: Region, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  const heightAt = (x: number, z: number): number => {
    let best = 0;
    for (const r of REGIONS) {
      if (!inside(r, x, z)) continue;
      let h = r.h0;
      if (r.steps) {
        const t = Math.max(0, Math.min(1, (r.z1 - z) / (r.z1 - r.z0)));
        const idx = Math.min(r.steps - 1, Math.floor(t * r.steps));
        h = r.h0 + ((idx + 1) * (r.h1 - r.h0)) / r.steps;
      }
      if (h > best) best = h;
    }
    return best;
  };

  // ---------------------------------------------------------------- ground + walkable surfaces
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  if (!buckets.has('grass')) buckets.set('grass', []);
  buckets.get('grass')!.push(ground);

  // worn dirt trail from the start to the foot of the stairs
  for (const [x, z] of [[0, 38], [-1.5, 35], [-3.5, 32.5], [-6, 30.5], [-8.5, 28.5], [-10, 26.5]] as [number, number][]) block('dirt', 3.4, 0.05, 3.4, x, 0.03, z);

  const stepRun = (r: Region, xc: number, w: number) => {
    const n = r.steps!;
    const run = (r.z1 - r.z0) / n;
    for (let i = 0; i < n; i++) {
      const top = r.h0 + ((i + 1) * (r.h1 - r.h0)) / n;
      block('cobble', w, top, run, xc, top / 2, r.z1 - run * (i + 0.5));
    }
  };
  stepRun(STAIRS1, -10, 8);
  stepRun(STAIRS2, 10, 8);
  block('cobble', 28, 3.5, 8, 0, 1.75, 8); // ledge 1
  block('cobble', 28, 7, 6, 0, 3.5, -13); // ledge 2
  block('cobble', 4, 7, 4, 0, 3.5, -18); // tunnel floor
  // cave floor: dark slab with scattered stone tiles
  const floor = new THREE.Mesh(new THREE.BoxGeometry(28, CAVE_H, 20), caveFloor);
  floor.position.set(0, CAVE_H / 2, -30);
  floor.receiveShadow = true;
  geometries.push(floor.geometry);
  group.add(floor);
  const fr = rng(303);
  for (let i = 0; i < 46; i++) {
    const w = 1 + Math.floor(fr() * 2);
    block('stone', w, 0.04, w, -13 + fr() * 26, CAVE_H + 0.02, -39 + fr() * 18);
  }

  // torch posts along both stairways (static glow, no lights)
  const post = (x: number, z: number, h: number) => {
    block('bark', 0.22, 1.6, 0.22, x, h + 0.8, z);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), flame);
    f.position.set(x, h + 1.8, z);
    geometries.push(f.geometry);
    group.add(f);
  };
  for (const z of [23, 17, 13]) {
    const h = heightAt(-10, z);
    post(-13.5, z, h);
    post(-6.5, z, h);
  }
  for (const z of [1, -4, -8]) {
    const h = heightAt(10, z);
    post(6.5, z, h);
    post(13.5, z, h);
  }

  // ---------------------------------------------------------------- the mountain (solid rock everywhere else)
  const walkable = (cx: number, cz: number) => REGIONS.some((r) => inside(r, cx, cz));
  const rockH = (x: number, z: number) => 3 + Math.max(0, 26 - z) * 0.3 + Math.max(0, Math.abs(x) - 14) * 0.12;
  const mr = rng(2718);
  const CELL = 2;
  const open = new Map<string, AabbCollider>();
  for (let gz = -70; gz < 26; gz += CELL) {
    const rowRuns: [number, number][] = [];
    let runStart: number | null = null;
    for (let gx = -70; gx < 70; gx += CELL) {
      const cx = gx + CELL / 2;
      const cz = gz + CELL / 2;
      const rock = !walkable(cx, cz);
      if (rock) {
        let h = rockH(cx, cz) + Math.round((mr() - 0.5) * 3) * 0.5;
        h = Math.max(3.5, Math.min(30, h));
        block(mr() < 0.22 ? 'cobble' : 'stone', CELL, h, CELL, cx, h / 2, cz);
        if (h > 19) block('wool', CELL, 0.5, CELL, cx, h + 0.25, cz); // snow on the peaks
      }
      // collider runs only inside the walkable square
      const within = cx > -42 && cx < 42 && cz > -42 && cz < 42;
      if (rock && within) {
        if (runStart === null) runStart = gx;
      } else if (runStart !== null) {
        rowRuns.push([runStart, gx]);
        runStart = null;
      }
    }
    if (runStart !== null) rowRuns.push([runStart, 70]);
    for (const [x0, x1] of rowRuns) {
      const key = `${x0},${x1}`;
      const prev = open.get(key);
      if (prev && Math.abs(prev.maxZ - gz) < 1e-6) {
        prev.maxZ = gz + CELL;
      } else {
        const c: AabbCollider = { minX: x0, maxX: x1, minZ: gz, maxZ: gz + CELL };
        open.set(key, c);
        colliders.push(c);
      }
    }
  }

  // cave ceiling, tunnel roof and stalactites
  block('stone', 28, 2, 20, 0, 14, -30);
  block('stone', 4, 2, 4, 0, 12.2, -18);
  const sr = rng(808);
  for (let i = 0; i < 30; i++) {
    const len = 0.8 + sr() * 1.6;
    block('stone', 0.7, len, 0.7, -13 + sr() * 26, 13 - len / 2, -39 + sr() * 18);
  }
  // pillars with purple flames inside the cave
  for (const x of [-12, 12]) {
    for (const z of [-24, -30, -36]) {
      block('cobble', 1.2, 6, 1.2, x, CAVE_H + 3, z);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), purple);
      f.position.set(x - Math.sign(x) * 0.9, CAVE_H + 3.2, z);
      geometries.push(f.geometry);
      group.add(f);
      colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
    }
  }
  // the Golem's dais with a glowing rune ring
  block('cobble', 10, 0.06, 8, 0, CAVE_H + 0.03, -37);
  const ring = new THREE.Group();
  group.add(ring);
  pbox(ring, purple, 10.4, 0.05, 0.25, 0, CAVE_H + 0.08, -33);
  pbox(ring, purple, 0.25, 0.05, 8.4, -5.1, CAVE_H + 0.08, -37);
  pbox(ring, purple, 0.25, 0.05, 8.4, 5.1, CAVE_H + 0.08, -37);

  // ---------------------------------------------------------------- the foothill field
  const tree = (x: number, z: number, h: number, leafy: boolean) => {
    block('bark', 0.9, h, 0.9, x, h / 2, z);
    if (leafy) leafCanopy((cx, cy, cz) => block('leaves', 1, 1, 1, cx, cy, cz), x, z, h);
    else {
      block('bark', 0.6, 0.6, 2.2, x, h - 0.9, z + 1.2); // bare branches
      block('bark', 2.0, 0.6, 0.6, x - 1.1, h - 1.7, z);
    }
    colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
  };
  const treeSpots: [number, number, number, boolean][] = [
    [-32, 30, 5.2, true], [-26, 37, 4.6, false], [-36, 40, 5.5, true], [-20, 32, 4.4, false], [-22, 40, 5, true],
    [14, 33, 4.8, false], [22, 30, 5.4, true], [30, 38, 5, false], [26, 41, 4.6, true], [37, 31, 5.8, false],
    [10, 41, 4.4, true], [-14, 40, 4.6, false],
  ];
  treeSpots.forEach(([x, z, h, leafy]) => tree(x, z, h, leafy));
  const boulder = (x: number, z: number, s: number) => {
    block('stone', s, s * 0.8, s, x, (s * 0.8) / 2, z);
    block('cobble', s * 0.6, s * 0.5, s * 0.6, x + s * 0.2, s * 0.8 + (s * 0.5) / 2, z - s * 0.1);
    colliders.push({ minX: x - s / 2 - 0.1, maxX: x + s / 2 + 0.1, minZ: z - s / 2 - 0.1, maxZ: z + s / 2 + 0.1 });
  };
  boulder(8, 32, 1.8);
  boulder(-4, 30, 1.4);
  boulder(18, 36, 2.4);
  boulder(-28, 33, 2.2);
  boulder(4, 28, 1.2);
  // a signpost at the start of the trail
  block('bark', 0.2, 2.0, 0.2, -3.2, 1.0, 33);
  block('plank', 1.6, 0.7, 0.12, -3.2, 1.7, 33);

  // ---------------------------------------------------------------- props shown by the story
  // the cave mouth glows once Aron has found it
  const cave = newProp('cave', false);
  pbox(cave, purple, 0.3, 4.4, 0.3, -2.3, CAVE_H + 2.2, -15.8);
  pbox(cave, purple, 0.3, 4.4, 0.3, 2.3, CAVE_H + 2.2, -15.8);
  pbox(cave, purple, 4.9, 0.3, 0.3, 0, CAVE_H + 4.5, -15.8);
  pbox(cave, 'cobble', 1.4, 5.6, 0.6, -3.1, CAVE_H + 2.8, -15.9);
  pbox(cave, 'cobble', 1.4, 5.6, 0.6, 3.1, CAVE_H + 2.8, -15.9);
  pbox(cave, 'cobble', 7.6, 1.2, 0.6, 0, CAVE_H + 5.5, -15.9);
  const lightMouth = new THREE.PointLight(0xb08cff, 0, 16, 1.5);
  lightMouth.position.set(0, CAVE_H + 3, -14);
  const lightCave = new THREE.PointLight(0xb08cff, 0, 34, 1.3);
  lightCave.position.set(0, CAVE_H + 5.5, -30);
  group.add(lightMouth, lightCave);

  // spike traps on the cave floor
  const traps = newProp('traps', false);
  for (const [x, z] of [[-2.4, -28.3], [2.4, -28.3], [-5, -34], [5, -34]] as [number, number][]) {
    pbox(traps, spikeBase, 1.1, 0.12, 1.1, x, CAVE_H + 0.06, z);
    for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) pbox(traps, spike, 0.12, 0.5, 0.12, x + dx, CAVE_H + 0.36, z + dz);
  }
  // magic crystals on stone pedestals
  const crystalPos: [number, number, number][] = [[1, -10, -30], [2, 10, -32], [3, 0, -27.5]];
  for (const [i, x, z] of crystalPos) {
    const c = newProp('crystal' + i, false, x, z);
    pbox(c, 'cobble', 1.0, 0.45, 1.0, 0, CAVE_H + 0.22, 0);
    const gem = pbox(c, purple, 0.5, 1.0, 0.5, 0, CAVE_H + 1.1, 0);
    gem.rotation.y = 0.7;
  }

  // ---------------------------------------------------------------- clouds + merge
  const clouds = new THREE.Group();
  const cr = rng(9);
  for (let i = 0; i < 9; i++) {
    const cg: THREE.BufferGeometry[] = [];
    const cx = (cr() - 0.5) * 170;
    const cz = (cr() - 0.5) * 170;
    for (let k = 0; k < 4; k++) cg.push(new THREE.BoxGeometry(8 + cr() * 7, 1.8, 4 + cr() * 4).translate(cx + k * 5, 44 + cr() * 8, cz + (cr() - 0.5) * 5));
    const merged = mergeGeometries(cg, false);
    cg.forEach((g) => g.dispose());
    if (merged) {
      geometries.push(merged);
      clouds.add(new THREE.Mesh(merged, white));
    }
  }
  group.add(clouds);

  buckets.forEach((geos, k) => {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.receiveShadow = true;
    mesh.castShadow = k !== 'grass' && k !== 'dirt';
    group.add(mesh);
  });

  return {
    group,
    colliders,
    bounds: 42,
    props,
    heightAt,
    update(t: number) {
      clouds.position.x = (t * 0.5) % 40;
      const lit = props.cave.visible;
      lightMouth.intensity = lit ? 5 + Math.sin(t * 7) * 0.7 : 0;
      lightCave.intensity = lit ? 8 + Math.sin(t * 5 + 1) * 1.0 : 0;
      for (const [i] of crystalPos) {
        const c = props['crystal' + i];
        if (c.visible) c.children[1].rotation.y = t * 1.3 + i;
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
