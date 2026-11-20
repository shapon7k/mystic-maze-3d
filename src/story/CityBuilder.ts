/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, AabbCollider, Village } from './VillageBuilder';

/**
 * A small GTA-style city: ONE bounded map (x east, z south, walkable bounds +-60 m, a perimeter wall at +-62).
 * Three avenues run each way (centres at -30, 0, +30, 10 m wide, two lanes) and the 16 blocks between them hold
 * blocky towers with lit windows, a park and plazas. Scripted traffic circles the avenues and pedestrians stroll the
 * sidewalks; nothing is simulated beyond that. `map` feeds the minimap, `movers()` the traffic obstacles for `drive`.
 */
export const CITY = { bounds: 60, roads: [-30, 0, 30], roadHalf: 5 } as const;

export type CarParts = { group: THREE.Group; geometries: THREE.BufferGeometry[]; materials: THREE.Material[] };

function colored(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = ng.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  ng.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  ng.deleteAttribute('uv');
  return ng;
}
const cbox = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colored(g, color);
};

/** A blocky car, front toward -Z (heading 0). Dispose `geometries` and `materials` when done. */
export function createCar(color: number): CarParts {
  const body = [
    cbox(1.9, 0.55, 4.2, 0, 0.62, 0, color),
    cbox(1.6, 0.5, 2.1, 0, 1.15, 0.35, color),
    cbox(1.62, 0.34, 1.9, 0, 1.15, 0.35, 0x9fd4ff),
    cbox(0.28, 0.5, 0.5, -0.8, 0.28, -1.35, 0x15151a),
    cbox(0.28, 0.5, 0.5, 0.8, 0.28, -1.35, 0x15151a),
    cbox(0.28, 0.5, 0.5, -0.8, 0.28, 1.35, 0x15151a),
    cbox(0.28, 0.5, 0.5, 0.8, 0.28, 1.35, 0x15151a),
  ];
  const lights = [
    cbox(0.4, 0.2, 0.08, -0.6, 0.7, -2.12, 0xfff2b0),
    cbox(0.4, 0.2, 0.08, 0.6, 0.7, -2.12, 0xfff2b0),
    cbox(0.4, 0.2, 0.08, -0.6, 0.7, 2.12, 0xff3030),
    cbox(0.4, 0.2, 0.08, 0.6, 0.7, 2.12, 0xff3030),
  ];
  const mb = mergeGeometries(body, false)!;
  const ml = mergeGeometries(lights, false)!;
  body.concat(lights).forEach((g) => g.dispose());
  const matB = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  const matL = new THREE.MeshBasicMaterial({ vertexColors: true });
  const meshB = new THREE.Mesh(mb, matB);
  const meshL = new THREE.Mesh(ml, matL);
  meshB.castShadow = true;
  const group = new THREE.Group();
  group.add(meshB, meshL);
  return { group, geometries: [mb, ml], materials: [matB, matL] };
}

export function buildCity(): Village {
  const group = new THREE.Group();
  group.name = 'City';
  const r = rng(77);
  const colliders: AabbCollider[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const statics: THREE.BufferGeometry[] = [];
  const mapRoads: number[][] = [];
  const mapBuildings: number[][] = [];
  const B = CITY.bounds;
  const H = CITY.roadHalf;

  // ---- window textures (tinted per building) ----
  const winCanvas = (lit: boolean): THREE.Texture | null => {
    if (typeof document === 'undefined') return null; // tests / no canvas: plain tinted walls
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (!g) return null;
    g.fillStyle = lit ? '#000' : '#ffffff';
    g.fillRect(0, 0, 64, 64);
    const rr = rng(lit ? 5 : 9);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        const x = 5 + i * 15;
        const y = 8 + j * 28;
        if (lit) {
          if (rr() < 0.4) {
            g.fillStyle = '#ffd98a';
            g.fillRect(x, y, 9, 16);
          }
        } else {
          g.fillStyle = '#35506b';
          g.fillRect(x, y, 9, 16);
        }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    textures.push(t);
    return t;
  };
  const wallTex = winCanvas(false);
  const litTex = winCanvas(true);
  const wallColors = [0xc9b79c, 0xa8b4c0, 0xb9a0a0, 0x9fb59f, 0xd6cdbd, 0x8f98a8];
  const wallMats = wallColors.map((col) => {
    const m = new THREE.MeshStandardMaterial({ map: wallTex ?? undefined, color: col, emissiveMap: litTex ?? undefined, emissive: litTex ? 0xffffff : 0x000000, emissiveIntensity: 0.35, roughness: 0.95 });
    materials.push(m);
    return m;
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x555a60, roughness: 1 });
  materials.push(roofMat);

  const building = (x0: number, z0: number, x1: number, z1: number, h: number, mi: number) => {
    const w = x1 - x0;
    const d = z1 - z0;
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.getAttribute('uv');
    // faces: +x, -x (u along depth), +y, -y, +z, -z (u along width); 4 m x 3.5 m window tile
    for (let f = 0; f < 6; f++) {
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        if (f === 2 || f === 3) continue;
        const along = f < 2 ? d : w;
        uv.setXY(i, uv.getX(i) * (along / 4), uv.getY(i) * (h / 3.5));
      }
    }
    geometries.push(geo);
    const m = new THREE.Mesh(geo, [wallMats[mi], wallMats[mi], roofMat, roofMat, wallMats[mi], wallMats[mi]]);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
    mapBuildings.push([x0, z0, x1, z1]);
    // roof box (water tank / vent)
    statics.push(cbox(Math.min(2.2, w * 0.3), 1.2, Math.min(2.2, d * 0.3), (x0 + x1) / 2, h + 0.6, (z0 + z1) / 2, 0x7a7f86));
  };

  // ---- ground, roads, markings ----
  const ground = new THREE.PlaneGeometry(300, 300);
  ground.rotateX(-Math.PI / 2);
  statics.push(colored(ground, 0x8a8f94));
  const flat = (x0: number, z0: number, x1: number, z1: number, y: number, color: number) => {
    const g = new THREE.BoxGeometry(x1 - x0, 0.04, z1 - z0);
    g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    statics.push(colored(g, color));
  };
  for (const c of CITY.roads) {
    flat(c - H, -B - 2, c + H, B + 2, 0.02, 0x2d2f34); // vertical avenue
    flat(-B - 2, c - H, B + 2, c + H, 0.02, 0x2d2f34); // horizontal avenue
    mapRoads.push([c - H, -B, c + H, B], [-B, c - H, B, c + H]);
    for (let t = -B; t < B; t += 6) {
      if (CITY.roads.some((o) => Math.abs(t + 1.5 - o) < H + 2)) continue; // keep the intersections clear
      flat(c - 0.12, t, c + 0.12, t + 3, 0.05, 0xe9e2b8);
      flat(t, c - 0.12, t + 3, c + 0.12, 0.05, 0xe9e2b8);
    }
  }
  // crosswalks at every intersection
  for (const cx of CITY.roads) {
    for (const cz of CITY.roads) {
      for (let k = -4; k <= 4; k += 1.6) {
        flat(cx + k - 0.4, cz - H - 2.2, cx + k + 0.4, cz - H - 0.4, 0.06, 0xf2f2f2);
        flat(cx + k - 0.4, cz + H + 0.4, cx + k + 0.4, cz + H + 2.2, 0.06, 0xf2f2f2);
        flat(cx - H - 2.2, cz + k - 0.4, cx - H - 0.4, cz + k + 0.4, 0.06, 0xf2f2f2);
        flat(cx + H + 0.4, cz + k - 0.4, cx + H + 2.2, cz + k + 0.4, 0.06, 0xf2f2f2);
      }
    }
  }

  // ---- blocks ----
  const xs = [
    [-B, -30 - H],
    [-30 + H, 0 - H],
    [0 + H, 30 - H],
    [30 + H, B],
  ];
  const parkTrees: [number, number][] = [];
  xs.forEach(([bx0, bx1], i) => {
    xs.forEach(([bz0, bz1], j) => {
      const x0 = bx0 + 2.5;
      const x1 = bx1 - 2.5;
      const z0 = bz0 + 2.5;
      const z1 = bz1 - 2.5;
      // sidewalk slab under the whole block
      flat(bx0, bz0, bx1, bz1, 0.03, 0xb4b6b8);
      if (i === 1 && j === 2) {
        // park
        flat(x0, z0, x1, z1, 0.04, 0x4f9a3a);
        for (let t = 0; t < 7; t++) parkTrees.push([x0 + 2 + r() * (x1 - x0 - 4), z0 + 2 + r() * (z1 - z0 - 4)]);
        statics.push(cbox(3, 0.5, 3, (x0 + x1) / 2, 0.3, (z0 + z1) / 2, 0xa0a4a8)); // fountain base
        statics.push(cbox(1.2, 1.2, 1.2, (x0 + x1) / 2, 1.0, (z0 + z1) / 2, 0x4aa8ff));
        colliders.push({ minX: (x0 + x1) / 2 - 1.5, maxX: (x0 + x1) / 2 + 1.5, minZ: (z0 + z1) / 2 - 1.5, maxZ: (z0 + z1) / 2 + 1.5 });
        return;
      }
      if (i === 2 && j === 1) {
        // plaza
        flat(x0, z0, x1, z1, 0.04, 0xcfc6b0);
        statics.push(cbox(1.2, 6, 1.2, (x0 + x1) / 2, 3, (z0 + z1) / 2, 0xd8d8d8)); // monument
        colliders.push({ minX: (x0 + x1) / 2 - 0.6, maxX: (x0 + x1) / 2 + 0.6, minZ: (z0 + z1) / 2 - 0.6, maxZ: (z0 + z1) / 2 + 0.6 });
        return;
      }
      const wide = x1 - x0;
      const deep = z1 - z0;
      const hMax = 10 + r() * 24;
      if (wide > 22 && r() < 0.6) {
        const cut = x0 + wide * (0.4 + r() * 0.2);
        building(x0, z0, cut - 1, z1, 8 + r() * 22, Math.floor(r() * 6));
        building(cut + 1, z0, x1, z1, 8 + r() * 22, Math.floor(r() * 6));
      } else if (deep > 22 && r() < 0.5) {
        const cut = z0 + deep * (0.4 + r() * 0.2);
        building(x0, z0, x1, cut - 1, 8 + r() * 20, Math.floor(r() * 6));
        building(x0, cut + 1, x1, z1, 8 + r() * 20, Math.floor(r() * 6));
      } else {
        building(x0, z0, x1, z1, hMax, Math.floor(r() * 6));
      }
    });
  });
  // park trees
  for (const [x, z] of parkTrees) {
    statics.push(cbox(0.7, 3, 0.7, x, 1.5, z, 0x5b3f22));
    statics.push(cbox(3.2, 1.6, 3.2, x, 3.4, z, 0x3f8f2f));
    statics.push(cbox(2, 1.4, 2, x, 4.8, z, 0x4aa036));
    colliders.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
  }
  // street lamps along every avenue edge
  const lampHeads: THREE.BufferGeometry[] = [];
  for (const c of CITY.roads) {
    for (let t = -54; t <= 54; t += 18) {
      for (const side of [-1, 1]) {
        for (const [px, pz] of [[c + side * (H + 0.6), t + 9], [t + 9, c + side * (H + 0.6)]] as [number, number][]) {
          if (Math.abs(px) > B - 1 || Math.abs(pz) > B - 1) continue;
          statics.push(cbox(0.2, 4.4, 0.2, px, 2.2, pz, 0x3a3d42));
          lampHeads.push(cbox(0.7, 0.3, 0.7, px, 4.5, pz, 0xfff0b8));
        }
      }
    }
  }
  // perimeter wall
  const wallG = (x0: number, z0: number, x1: number, z1: number) => {
    statics.push(cbox(x1 - x0, 7, z1 - z0, (x0 + x1) / 2, 3.5, (z0 + z1) / 2, 0x4d5057));
    colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };
  wallG(-B - 3, -B - 3, B + 3, -B - 1);
  wallG(-B - 3, B + 1, B + 3, B + 3);
  wallG(-B - 3, -B - 1, -B - 1, B + 1);
  wallG(B + 1, -B - 1, B + 3, B + 1);

  // ---- merge statics ----
  const mergedStatic = mergeGeometries(statics, false)!;
  statics.forEach((g) => g.dispose());
  geometries.push(mergedStatic);
  const matS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  materials.push(matS);
  const sm = new THREE.Mesh(mergedStatic, matS);
  sm.receiveShadow = true;
  sm.castShadow = true;
  group.add(sm);
  const mergedLamps = mergeGeometries(lampHeads, false)!;
  lampHeads.forEach((g) => g.dispose());
  geometries.push(mergedLamps);
  const matLamp = new THREE.MeshBasicMaterial({ vertexColors: true });
  materials.push(matLamp);
  group.add(new THREE.Mesh(mergedLamps, matLamp));

  // ---- scripted traffic ----
  type Lane = { axis: 'x' | 'z'; fixed: number; dir: 1 | -1; speed: number; offset: number; car: THREE.Group };
  const lanes: Lane[] = [];
  const carColors = [0xd33a3a, 0xe8c030, 0x3a7ad3, 0xf0f0f0, 0x2e9e5b, 0xe07a2e, 0x7a4ad3, 0x222831];
  const carParts: CarParts[] = [];
  let ci = 0;
  const addLane = (axis: 'x' | 'z', c: number, dir: 1 | -1, speed: number, offset: number) => {
    const parts = createCar(carColors[ci++ % carColors.length]);
    carParts.push(parts);
    // right-hand traffic: +x drives on the south lane (z + 2.5), +z on the west lane (x - 2.5)
    const lane = axis === 'x' ? c + dir * 2.5 : c - dir * 2.5;
    group.add(parts.group);
    lanes.push({ axis, fixed: lane, dir, speed, offset, car: parts.group });
  };
  addLane('x', -30, 1, 9, 10);
  addLane('x', -30, -1, 11, 70);
  addLane('x', 30, 1, 10, 40);
  addLane('x', 30, -1, 8, 100);
  addLane('z', -30, 1, 10, 30);
  addLane('z', -30, -1, 9, 90);
  addLane('z', 30, 1, 11, 60);
  addLane('z', 30, -1, 8, 15);
  addLane('x', 0, 1, 9, 60);
  addLane('z', 0, -1, 10, 100);
  const SPAN = 2 * (B + 4);
  const movers: { x: number; z: number; r: number }[] = lanes.map(() => ({ x: 0, z: 0, r: 2.2 }));
  const placeCars = (t: number) => {
    lanes.forEach((l, i) => {
      const along = ((((l.offset + t * l.speed) % SPAN) + SPAN) % SPAN) - (B + 4);
      const pos = l.dir * along;
      const x = l.axis === 'x' ? pos : l.fixed;
      const z = l.axis === 'x' ? l.fixed : pos;
      l.car.position.set(x, 0, z);
      // heading h: forward = (-sin h, -cos h); +x -> -PI/2, -x -> PI/2, +z -> PI, -z -> 0
      l.car.rotation.y = l.axis === 'x' ? (l.dir === 1 ? -Math.PI / 2 : Math.PI / 2) : l.dir === 1 ? Math.PI : 0;
      movers[i].x = x;
      movers[i].z = z;
    });
  };

  // ---- pedestrians on the sidewalks ----
  const pedGeos: THREE.BufferGeometry[] = [];
  const pedMats: THREE.Material[] = [];
  type Ped = { g: THREE.Group; legs: THREE.Object3D[]; axis: 'x' | 'z'; fixed: number; speed: number; offset: number };
  const peds: Ped[] = [];
  const shirts = [0xd33a3a, 0x3a7ad3, 0xe8c030, 0x2e9e5b, 0xf0f0f0, 0xb04ad3];
  const skinTones = [0xf0c8a0, 0xc68642, 0x8d5524, 0xe0ac69];
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const mk = (w: number, h: number, d: number, y: number, col: number) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 1 });
      pedGeos.push(geo);
      pedMats.push(mat);
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      return m;
    };
    g.add(mk(0.5, 0.7, 0.25, 1.15, shirts[i % shirts.length]));
    g.add(mk(0.4, 0.4, 0.4, 1.75, skinTones[i % skinTones.length]));
    const legs: THREE.Object3D[] = [];
    for (const sx of [-0.13, 0.13]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 0.8, 0);
      const leg = mk(0.2, 0.8, 0.2, -0.4, 0x2b3a55);
      pivot.add(leg);
      g.add(pivot);
      legs.push(pivot);
    }
    group.add(g);
    const road = CITY.roads[i % 3];
    const side = i % 2 === 0 ? 1 : -1;
    peds.push({ g, legs, axis: i % 4 < 2 ? 'x' : 'z', fixed: road + side * (H + 1.6), speed: 1.1 + r() * 0.6, offset: r() * 100 });
  }
  const movePeds = (t: number) => {
    const len = 2 * (B - 8);
    for (const p of peds) {
      const s = (p.offset + t * p.speed) % (2 * len);
      const fwd = s < len;
      const along = (fwd ? s : 2 * len - s) - (B - 8);
      const x = p.axis === 'x' ? along : p.fixed;
      const z = p.axis === 'x' ? p.fixed : along;
      p.g.position.set(x, 0, z);
      // face the walking direction (model front is +Z at rotation 0)
      const dirv = fwd ? 1 : -1;
      p.g.rotation.y = p.axis === 'x' ? (dirv > 0 ? Math.PI / 2 : -Math.PI / 2) : dirv > 0 ? 0 : Math.PI;
      const sw = Math.sin(t * 6 * p.speed + p.offset) * 0.7;
      p.legs[0].rotation.x = sw;
      p.legs[1].rotation.x = -sw;
    }
  };
  // the courier's own car, parked on the Garage Road (the `drive` beat takes over from it)
  const own = createCar(0x2f6fe0);
  carParts.push(own);
  own.group.position.set(-21, 0, 2.4);
  own.group.rotation.y = Math.PI / 2;
  group.add(own.group);
  placeCars(0);
  movePeds(0);

  return {
    group,
    colliders,
    bounds: B,
    props: { garageCar: own.group },
    map: { roads: mapRoads, buildings: mapBuildings },
    movers: () => movers,
    update(t: number) {
      placeCars(t);
      movePeds(t);
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      carParts.forEach((c) => {
        c.geometries.forEach((g) => g.dispose());
        c.materials.forEach((m) => m.dispose());
      });
      pedGeos.forEach((g) => g.dispose());
      pedMats.forEach((m) => m.dispose());
    },
  };
}
