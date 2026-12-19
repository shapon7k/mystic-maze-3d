/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { beachProps, buoySites, lighthouseSite, radioTowerSite, treesInCell, type Tree } from '../world';
import { PropBuilder } from './islandProps';
import { WATER_Y } from './islandGround';

/**
 * THE ISLAND'S NATURE AND LANDMARKS (session S9 of Docs/city-map-plan.md): what `src/world/nature.ts` lists, drawn.
 *
 *  - FOREST: one `InstancedMesh` per streamed 40 m cell (a three-part conifer of 12 + 14 + 14 triangles, tinted per tree), built and freed with the
 *    ground cell. Trunk colliders (0.9 m boxes) exist only for the trees within COLLIDER_RADIUS of the hero and are pushed into / spliced out of the
 *    shared `village.colliders` array (identity kept).
 *  - SET PIECES, built once: the Hilltop radio tower (red / white, blinking red beacon), the lighthouse on its islet (pulsing lamp), the beach
 *    (umbrellas, towels, a lifeguard hut) and 6 buoys that bob on the sea. Each is one small merged mesh, so it is one draw call.
 */

/** Trunk colliders exist for trees this close to the hero (metres). */
export const COLLIDER_RADIUS = 28;
/** Half size of a trunk collider. */
export const TRUNK_HALF = 0.45;

interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  top?: number;
}

export interface IslandNature {
  group: THREE.Group;
  /** Minimap landmarks of the set pieces. */
  landmarks: { id: string; label: string; x: number; z: number; icon: string }[];
  buildCell(cx: number, cz: number): void;
  freeCell(cx: number, cz: number): void;
  /** Called every frame with the hero's position: keeps the trunk colliders of the trees around him. */
  focus(x: number, z: number): void;
  update(t: number): void;
  /** Number of trunk colliders now in the array (tests). */
  trunkColliders(): number;
  dispose(): void;
}

function treeGeometry(): THREE.BufferGeometry {
  const b = new PropBuilder();
  b.cyl(0, 0, 0.38, 0.3, 0, 2.2, 0x6b4a2b, 6);
  b.cyl(0, 0, 2.3, 0, 1.8, 5.2, 0x3f7f3a, 7);
  b.cyl(0, 0, 1.7, 0, 3.9, 7.2, 0x4a8f42, 7);
  return b.build();
}

function radioTowerGeometry(): THREE.BufferGeometry {
  const b = new PropBuilder();
  b.box(-2.2, 2.2, 0, 0.6, -2.2, 2.2, 0x777a80); // base slab
  let y = 0.6;
  const bands = [
    [1.9, 1.5, 0xd8d8d8],
    [1.5, 1.1, 0xd23a32],
    [1.1, 0.8, 0xd8d8d8],
    [0.8, 0.5, 0xd23a32],
  ] as const;
  for (const [r0, r1, hex] of bands) {
    b.cyl(0, 0, r0, r1, y, y + 8, hex, 4);
    y += 8;
  }
  b.box(-1.2, 1.2, y, y + 0.4, -1.2, 1.2, 0x555960); // platform with the dishes
  b.box(-1.0, 0, y + 0.4, y + 1.6, -0.3, 0.3, 0xeeeeee);
  b.box(0.2, 0.9, y + 0.4, y + 1.2, -0.8, 0.8, 0xeeeeee);
  b.cyl(0, 0, 0.12, 0.06, y + 0.4, y + 6, 0x999ca3, 4); // mast
  return b.build();
}

/** Height of the radio tower (to the top of the mast): 0.6 + 4 x 8 + 6.4. */
const TOWER_TOP = 0.6 + 32 + 6.4;

function lighthouseGeometry(): THREE.BufferGeometry {
  const b = new PropBuilder();
  b.cyl(0, 0, 4.2, 3.6, 0, 1, 0x8a8f96, 12); // rock base
  b.cyl(0, 0, 3.4, 2.7, 1, 9, 0xf2f2ee, 12);
  b.cyl(0, 0, 2.7, 2.4, 9, 14, 0xd23a32, 12);
  b.cyl(0, 0, 2.4, 2.1, 14, 18, 0xf2f2ee, 12);
  b.cyl(0, 0, 3.0, 3.0, 18, 18.5, 0x3a3d44, 12); // gallery
  b.cyl(0, 0, 1.6, 1.5, 18.5, 21.5, 0xcfe7ee, 12); // lamp room (glass)
  b.cyl(0, 0, 2.3, 0, 21.5, 24.5, 0xd23a32, 12); // roof
  return b.build();
}

/** Height of the lighthouse lamp (the light sits here). */
const LAMP_Y = 20;

function beachGeometry(): THREE.BufferGeometry {
  const b = new PropBuilder();
  for (const p of beachProps()) {
    const c = Math.cos(p.yaw);
    const s = Math.sin(p.yaw);
    if (p.kind === 'umbrella') {
      b.box(p.x - 0.06, p.x + 0.06, 0, 2.3, p.z - 0.06, p.z + 0.06, 0xf1efe8);
      b.cyl(p.x, p.z, 1.45, 0, 2.0, 2.7, p.colour, 8);
    } else if (p.kind === 'towel') {
      // 0.9 x 1.8 m, turned by the yaw
      const hx = Math.abs(0.45 * c) + Math.abs(0.9 * s);
      const hz = Math.abs(0.45 * s) + Math.abs(0.9 * c);
      b.box(p.x - hx, p.x + hx, 0, 0.04, p.z - hz, p.z + hz, p.colour);
    } else {
      // the lifeguard hut: a platform on four legs, a cabin and a red roof
      for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) b.box(p.x + lx - 0.12, p.x + lx + 0.12, 0, 1.7, p.z + lz - 0.12, p.z + lz + 0.12, 0x8a6a45);
      b.box(p.x - 1.4, p.x + 1.4, 1.7, 1.85, p.z - 1.4, p.z + 1.4, 0xf1efe8);
      b.box(p.x - 1.1, p.x + 1.1, 1.85, 3.5, p.z - 1.1, p.z + 1.1, 0xf4f1ea);
      b.box(p.x - 1.5, p.x + 1.5, 3.5, 3.75, p.z - 1.5, p.z + 1.5, p.colour);
    }
  }
  return b.build();
}

function buoyGeometry(): THREE.BufferGeometry {
  const b = new PropBuilder();
  b.cyl(0, 0, 0.5, 0.42, 0, 0.7, 0xd23a32, 8);
  b.cyl(0, 0, 0.42, 0.34, 0.7, 1.2, 0xf1efe8, 8);
  b.cyl(0, 0, 0.34, 0.1, 1.2, 1.7, 0xd23a32, 8);
  return b.build();
}

export function createIslandNature(colliders: Collider[]): IslandNature {
  const group = new THREE.Group();
  group.name = 'Nature';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mats.push(vcMat);
  const landmarks: IslandNature['landmarks'] = [];
  const permanent: Collider[] = [];

  // ---- the forest
  const treeGeo = treeGeometry();
  geos.push(treeGeo);
  const cells = new Map<string, { mesh: THREE.InstancedMesh; trees: Tree[] }>();
  const trunks = new Map<string, Collider>();
  let lastX = Infinity;
  let lastZ = Infinity;
  let dirty = true;

  // ---- the set pieces
  const tower = radioTowerSite();
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3030 });
  mats.push(beaconMat);
  let beacon: THREE.Mesh | null = null;
  if (tower) {
    const g = radioTowerGeometry();
    geos.push(g);
    const m = new THREE.Mesh(g, vcMat);
    m.position.set(tower.x, 0, tower.z);
    m.name = 'radio tower';
    group.add(m);
    const bg = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    geos.push(bg);
    beacon = new THREE.Mesh(bg, beaconMat);
    beacon.position.set(tower.x, TOWER_TOP + 0.3, tower.z);
    group.add(beacon);
    permanent.push({ minX: tower.x - 2.3, maxX: tower.x + 2.3, minZ: tower.z - 2.3, maxZ: tower.z + 2.3 });
    landmarks.push({ id: 'radio', label: 'Radio Tower', x: tower.x, z: tower.z, icon: '\u{1F4E1}' });
  }
  const light = lighthouseSite();
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff1a8 });
  mats.push(lampMat);
  let lamp: THREE.Mesh | null = null;
  if (light) {
    const g = lighthouseGeometry();
    geos.push(g);
    const m = new THREE.Mesh(g, vcMat);
    m.position.set(light.x, 0, light.z);
    m.name = 'lighthouse';
    group.add(m);
    const lg = new THREE.BoxGeometry(1.4, 1.4, 1.4);
    geos.push(lg);
    lamp = new THREE.Mesh(lg, lampMat);
    lamp.position.set(light.x, LAMP_Y, light.z);
    group.add(lamp);
    permanent.push({ minX: light.x - 4.2, maxX: light.x + 4.2, minZ: light.z - 4.2, maxZ: light.z + 4.2 });
    landmarks.push({ id: 'lighthouse', label: 'Lighthouse', x: light.x, z: light.z, icon: '\u{1F5FC}' });
  }
  const props = beachProps();
  if (props.length) {
    const g = beachGeometry();
    geos.push(g);
    const m = new THREE.Mesh(g, vcMat);
    m.name = 'beach props';
    group.add(m);
    for (const p of props) if (p.kind === 'lifeguard') permanent.push({ minX: p.x - 1.5, maxX: p.x + 1.5, minZ: p.z - 1.5, maxZ: p.z + 1.5 });
  }
  const buoyGeo = buoyGeometry();
  geos.push(buoyGeo);
  const buoys = buoySites().map((s, i) => {
    const m = new THREE.Mesh(buoyGeo, vcMat);
    m.position.set(s.x, WATER_Y, s.z);
    m.name = 'buoy ' + i;
    group.add(m);
    return m;
  });
  colliders.push(...permanent);

  return {
    group,
    landmarks,
    buildCell(cx: number, cz: number) {
      const key = `${cx},${cz}`;
      if (cells.has(key)) return;
      const trees = treesInCell(cx, cz);
      if (!trees.length) return;
      const mesh = new THREE.InstancedMesh(treeGeo, vcMat, trees.length);
      const d = new THREE.Object3D();
      const c = new THREE.Color();
      trees.forEach((t, i) => {
        d.position.set(t.x, t.y, t.z);
        d.rotation.set(0, t.yaw, 0);
        d.scale.setScalar(t.scale);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
        mesh.setColorAt(i, c.setScalar(t.tint));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.frustumCulled = false; // small and near; the bounding sphere of an instanced mesh is not trusted
      mesh.name = `trees ${key}`;
      group.add(mesh);
      cells.set(key, { mesh, trees });
      dirty = true;
    },
    freeCell(cx: number, cz: number) {
      const key = `${cx},${cz}`;
      const cell = cells.get(key);
      if (!cell) return;
      group.remove(cell.mesh);
      cell.mesh.dispose();
      cells.delete(key);
      for (const id of [...trunks.keys()]) {
        if (!id.startsWith(key + ':')) continue;
        const i = colliders.indexOf(trunks.get(id)!);
        if (i >= 0) colliders.splice(i, 1);
        trunks.delete(id);
      }
    },
    focus(x: number, z: number) {
      if (!dirty && Math.hypot(x - lastX, z - lastZ) < 3) return;
      lastX = x;
      lastZ = z;
      dirty = false;
      const wanted = new Set<string>();
      for (const [key, cell] of cells) {
        cell.trees.forEach((t, i) => {
          if (Math.hypot(t.x - x, t.z - z) > COLLIDER_RADIUS) return;
          const id = `${key}:${i}`;
          wanted.add(id);
          if (trunks.has(id)) return;
          const c: Collider = { minX: t.x - TRUNK_HALF, maxX: t.x + TRUNK_HALF, minZ: t.z - TRUNK_HALF, maxZ: t.z + TRUNK_HALF };
          trunks.set(id, c);
          colliders.push(c);
        });
      }
      for (const [id, c] of [...trunks]) {
        if (wanted.has(id)) continue;
        const i = colliders.indexOf(c);
        if (i >= 0) colliders.splice(i, 1);
        trunks.delete(id);
      }
    },
    update(t: number) {
      if (beacon) beacon.visible = Math.floor(t * 1.2) % 2 === 0;
      if (lamp) lamp.scale.setScalar(0.8 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.4)));
      buoys.forEach((m, i) => {
        m.position.y = WATER_Y + Math.sin(t * 1.3 + i * 1.7) * 0.08;
        m.rotation.z = Math.sin(t * 0.9 + i) * 0.06;
      });
    },
    trunkColliders: () => trunks.size,
    dispose() {
      cells.forEach((cell) => {
        group.remove(cell.mesh);
        cell.mesh.dispose();
      });
      cells.clear();
      for (const c of [...trunks.values(), ...permanent]) {
        const i = colliders.indexOf(c);
        if (i >= 0) colliders.splice(i, 1);
      }
      trunks.clear();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
