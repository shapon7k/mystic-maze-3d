/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AabbCollider, Village } from './VillageBuilder';
import { createCar, CarParts, CarStyle } from './CarModels';

/** Room half-extents (metres). The roll-up door is in the south wall (z = +GARAGE.hz), the hero enters from there. */
export const GARAGE = { hx: 18, hz: 13, wall: 7 } as const;

/** The cars on display, left to right. */
export const GARAGE_CARS: { style: CarStyle; name: string; desc: string; x: number; z: number; color: number }[] = [
  { style: 'sedan', name: 'City Sedan', desc: 'Comfortable and steady. A good everyday car.', x: -13.5, z: -4, color: 0x2f6fe0 },
  { style: 'sports', name: 'Road Rocket', desc: 'Low and wide. Built for speed.', x: -4.5, z: -4, color: 0xe03a2f },
  { style: 'suv', name: 'Trail SUV', desc: 'Tall and tough. Goes anywhere.', x: 4.5, z: -4, color: 0x2f9e5a },
  { style: 'pickup', name: 'Work Pickup', desc: 'An open bed for hauling anything.', x: 13.5, z: -4, color: 0xf0b429 },
];

/** Paint palette offered at the colour station. */
export const GARAGE_COLORS: number[] = [0xe03a2f, 0xf28c28, 0xf0b429, 0x2f9e5a, 0x2f6fe0, 0x7a3fc2, 0xe85d9e, 0xf2f2f2, 0x2b2b30];

function paint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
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

/** An indoor car garage: concrete floor, brick walls, four lit turntables with a car each, workbench, tools, tyres, a roll-up door. */
export function buildGarage(): Village {
  const group = new THREE.Group();
  group.name = 'Garage';
  const colliders: AabbCollider[] = [];
  const lit: THREE.BufferGeometry[] = [];
  const unlit: THREE.BufferGeometry[] = [];
  const disposables: { dispose(): void }[] = [];
  const { hx, hz, wall } = GARAGE;

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, glow = false) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    (glow ? unlit : lit).push(paint(g, c));
  };
  const col = (minX: number, maxX: number, minZ: number, maxZ: number) => colliders.push({ minX, maxX, minZ, maxZ });

  // floor: concrete tiles, yellow lane lines
  for (let x = -hx; x < hx; x += 2) {
    for (let z = -hz; z < hz; z += 2) box(2, 0.1, 2, x + 1, -0.1, z + 1, ((x + z) / 2) % 2 === 0 ? 0x6d7076 : 0x65686e);
  }
  for (const x of [-9, 0, 9]) box(0.12, 0.02, 2 * hz - 2, x, 0, 0, 0xe8c030);
  box(2 * hx - 2, 0.02, 0.12, 0, 0, 7, 0xe8c030);
  // walls (brick with a darker plinth and a light stripe) and ceiling
  const wallBox = (w: number, d: number, x: number, z: number) => {
    box(w, wall, d, x, 0, z, 0x9a5b45);
    box(w + (w > d ? 0 : 0.04), 1.1, d + (w > d ? 0.04 : 0), x, 0, z, 0x4a4d54);
    box(w + (w > d ? 0 : 0.06), 0.25, d + (w > d ? 0.06 : 0), x, 3.2, z, 0xd8d2c4);
  };
  wallBox(2 * hx + 1, 1, 0, -hz - 0.5);
  wallBox(2 * hx + 1, 1, 0, hz + 0.5);
  wallBox(1, 2 * hz, -hx - 0.5, 0);
  wallBox(1, 2 * hz, hx + 0.5, 0);
  col(-hx - 1, hx + 1, -hz - 1, -hz);
  col(-hx - 1, hx + 1, hz, hz + 1);
  col(-hx - 1, -hx, -hz - 1, hz + 1);
  col(hx, hx + 1, -hz - 1, hz + 1);
  const ceil = new THREE.PlaneGeometry(2 * hx + 2, 2 * hz + 2);
  ceil.rotateX(Math.PI / 2);
  ceil.translate(0, wall, 0);
  lit.push(paint(ceil, 0x3b3e45));
  for (let x = -hx + 3; x < hx; x += 6) box(0.5, 0.5, 2 * hz, x, wall - 0.5, 0, 0x2c2e34); // ceiling beams
  for (let x = -hx + 3; x < hx; x += 6) for (const z of [-8, 0, 8]) box(1.6, 0.08, 0.4, x, wall - 0.58, z, 0xfff6d8, true); // strip lights

  // roll-up door (south wall, half open: a bright gap above the slats)
  box(8.4, 0.3, 0.5, 0, 5.2, hz - 0.1, 0x30333a);
  for (let i = 0; i < 6; i++) box(8, 0.38, 0.14, 0, 5 - i * 0.45 + 0.02, hz - 0.2, i % 2 ? 0xb8bcc4 : 0xaaaeb6);
  box(8, 1.9, 0.02, 0, 2.2, hz - 0.1, 0xbfe4f8, true); // daylight beyond the door gap
  // neon sign over the display area (north wall)
  box(9.4, 1.5, 0.3, 0, 4.6, -hz + 0.2, 0x1b1d23);
  box(8.8, 0.9, 0.06, 0, 4.9, -hz + 0.38, 0xff3d7f, true);
  for (let i = 0; i < 6; i++) box(0.9, 0.5, 0.05, -3.5 + i * 1.4, 5.1, -hz + 0.44, 0xfff3f8, true); // letter blocks

  // turntables
  const spotLights: THREE.PointLight[] = [];
  const tables: THREE.Group[] = [];
  for (const s of GARAGE_CARS) {
    box(5.6, 0.12, 5.6, s.x, 0, s.z, 0x24262b);
    box(5.0, 0.12, 5.0, s.x, 0.12, s.z, 0xe9e9ee);
    box(4.2, 0.02, 0.18, s.x, 0.24, s.z - 2.45, 0xffd24a, true);
    box(4.2, 0.02, 0.18, s.x, 0.24, s.z + 2.45, 0xffd24a, true);
    col(s.x - 2.7, s.x + 2.7, s.z - 2.7, s.z + 2.7);
    const l = new THREE.PointLight(0xfff0d0, 38, 15, 1.6);
    l.position.set(s.x, wall - 1.2, s.z);
    group.add(l);
    spotLights.push(l);
    const t = new THREE.Group();
    t.position.set(s.x, 0.24, s.z);
    group.add(t);
    tables.push(t);
  }
  // colour station banner on the east of the display area is part of the HUD; here a paint-can rack near the spots
  // workshop corner (west): workbench, tool wall, drums, tyres, lift posts
  box(5, 0.2, 1.4, -13, 1.0, 10.2, 0x8a6a45);
  for (const x of [-15.2, -10.8]) box(0.2, 1.0, 1.2, x, 0, 10.2, 0x3a3d44);
  box(1.0, 0.5, 0.6, -14, 1.2, 10.2, 0xd23b2f);
  box(0.5, 0.35, 0.5, -11.8, 1.2, 10.2, 0x3b7ad9);
  col(-15.6, -10.4, 9.4, 11);
  box(6, 3, 0.2, -12, 1.2, hz - 0.3, 0x8a6a45); // tool wall
  for (let i = 0; i < 8; i++) box(0.12, 0.9, 0.08, -14.4 + i * 0.7, 1.6 + (i % 2) * 0.5, hz - 0.45, i % 3 === 0 ? 0xd23b2f : 0xc8ccd2);
  for (const [x, z] of [[14, 10], [15.2, 10.3], [16.4, 9.9]]) {
    for (let k = 0; k < 3; k++) box(1.1, 0.35, 1.1, x, k * 0.35, z, 0x1b1b20);
  }
  col(13.3, 17, 9.2, 11);
  for (const [x, z] of [[16.5, 4], [16.5, 5.2], [-16.5, -9]]) {
    box(0.9, 1.3, 0.9, x, 0, z, x > 0 ? 0x2f6fe0 : 0xd23b2f);
    box(0.94, 0.12, 0.94, x, 0.6, z, 0x25272c);
    col(x - 0.5, x + 0.5, z - 0.5, z + 0.5);
  }
  for (const x of [-7, 7]) {
    for (const dx of [-1.6, 1.6]) {
      box(0.3, 3.8, 0.3, x + dx, 0, 9.5, 0xf0b429);
      col(x + dx - 0.2, x + dx + 0.2, 9.3, 9.7);
    }
    box(3.5, 0.3, 0.3, x, 3.8, 9.5, 0xf0b429);
  }
  box(3, 0.05, 1.6, 0, 0, 10.4, 0x2d3036); // oil stain
  // paint station (east wall): a shelf of paint cans in the palette colours
  box(0.6, 1.2, 8, hx - 0.5, 0, -4, 0x3a3d44);
  col(hx - 0.9, hx, -8.1, 0.1);
  GARAGE_COLORS.forEach((c, i) => {
    box(0.45, 0.4, 0.45, hx - 0.5, 1.2, -7.4 + i * 0.85, c);
  });

  const litMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const unlitMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const mergedLit = mergeGeometries(lit, false)!;
  const mergedUnlit = mergeGeometries(unlit, false)!;
  lit.concat(unlit).forEach((g) => g.dispose());
  disposables.push(mergedLit, mergedUnlit, litMat, unlitMat);
  group.add(new THREE.Mesh(mergedLit, litMat), new THREE.Mesh(mergedUnlit, unlitMat));
  const amb = new THREE.AmbientLight(0xdfe6ff, 0.9);
  group.add(amb);

  // the cars
  const colors = GARAGE_CARS.map((s) => s.color);
  const parts: CarParts[] = [];
  const placeCar = (i: number) => {
    const old = parts[i];
    if (old) {
      tables[i].remove(old.group);
      old.geometries.forEach((g) => g.dispose());
      old.materials.forEach((m) => m.dispose());
    }
    const p = createCar(colors[i], GARAGE_CARS[i].style);
    p.group.traverse((o) => {
      o.castShadow = false;
    });
    tables[i].add(p.group);
    parts[i] = p;
  };
  GARAGE_CARS.forEach((_, i) => placeCar(i));

  return {
    group,
    colliders,
    bounds: hx,
    props: {},
    heightAt: () => 0,
    garage: {
      spots: GARAGE_CARS.map((s) => ({ style: s.style, name: s.name, desc: s.desc, x: s.x, z: s.z })),
      paint(i, color) {
        if (i < 0 || i >= GARAGE_CARS.length) return;
        colors[i] = color;
        placeCar(i);
      },
      colorOf: (i) => colors[i],
    },
    update(t) {
      tables.forEach((tb, i) => {
        tb.rotation.y = t * 0.45 + i * 1.3;
      });
      spotLights.forEach((l, i) => {
        l.intensity = 38 + Math.sin(t * 1.5 + i) * 1.5;
      });
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      parts.forEach((c) => {
        c.geometries.forEach((g) => g.dispose());
        c.materials.forEach((m) => m.dispose());
      });
    },
  };
}
