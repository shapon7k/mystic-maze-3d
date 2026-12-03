/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** A blocky car. Front toward -Z (heading 0), wheels touch y = 0. Dispose `geometries` and `materials` when done. */
export type CarParts = { group: THREE.Group; geometries: THREE.BufferGeometry[]; materials: THREE.Material[] };
export type CarStyle = 'sedan' | 'sports' | 'suv' | 'pickup' | 'gt';
export const CAR_STYLES: CarStyle[] = ['sedan', 'sports', 'suv', 'pickup', 'gt'];

const GLASS = 0x9fd4ff;
const TIRE = 0x15151a;
const RIM = 0x9aa0a8;
const DARK = 0x23262c;
const HEAD = 0xfff2b0;
const TAIL = 0xff3030;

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

/** Collects boxes; `body` is lit, `lights` is unlit (always bright). `rx` tilts a panel around X (glass slopes). */
class Kit {
  body: THREE.BufferGeometry[] = [];
  lights: THREE.BufferGeometry[] = [];
  private make(w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    g.translate(x, y, z);
    return paint(g, c);
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: number, rx = 0) {
    this.body.push(this.make(w, h, d, x, y, z, c, rx));
  }
  lamp(w: number, h: number, d: number, x: number, y: number, z: number, c: number) {
    this.lights.push(this.make(w, h, d, x, y, z, c));
  }
  /** Mirrored pair on both sides (x and -x). */
  pair(fn: (sx: number) => void) {
    fn(-1);
    fn(1);
  }
  wheels(track: number, zf: number, zr: number, r: number) {
    for (const z of [zf, zr]) {
      this.pair((s) => {
        this.box(0.3, r * 2, r * 2, s * track, r, z, TIRE);
        this.box(0.08, r, r, s * (track + 0.15), r, z, RIM);
      });
    }
  }
}

function sedan(k: Kit, c: number) {
  k.box(1.9, 0.5, 4.4, 0, 0.55, 0, c);
  k.box(1.84, 0.1, 1.3, 0, 0.85, -1.55, c); // hood
  k.box(1.84, 0.1, 0.85, 0, 0.85, 1.77, c); // boot
  k.box(1.62, 0.46, 1.5, 0, 1.12, 0.3, GLASS);
  k.box(1.56, 0.03, 0.76, 0, 1.14, -0.425, GLASS, -0.76); // windscreen
  k.box(1.56, 0.03, 0.69, 0, 1.14, 1.075, GLASS, 0.85); // rear glass
  k.box(1.6, 0.08, 1.0, 0, 1.42, 0.35, c); // roof
  for (const z of [-0.42, 0.3, 1.02]) k.pair((s) => k.box(0.1, 0.52, 0.1, s * 0.8, 1.13, z, c));
  k.box(1.92, 0.2, 0.12, 0, 0.42, -2.2, DARK);
  k.box(1.92, 0.2, 0.12, 0, 0.42, 2.2, DARK);
  k.box(1.0, 0.16, 0.04, 0, 0.62, -2.21, 0x1d2025); // grille
  k.pair((s) => {
    k.lamp(0.4, 0.16, 0.06, s * 0.65, 0.66, -2.22, HEAD);
    k.lamp(0.4, 0.14, 0.06, s * 0.65, 0.7, 2.22, TAIL);
  });
  k.wheels(0.88, -1.4, 1.4, 0.36);
}

function sports(k: Kit, c: number) {
  k.box(1.95, 0.4, 4.3, 0, 0.5, 0, c);
  k.box(1.9, 0.1, 1.7, 0, 0.74, -1.2, c); // long hood
  k.box(0.3, 0.012, 1.7, 0, 0.8, -1.2, 0xf2f2f2); // racing stripe
  k.box(1.9, 0.12, 1.1, 0, 0.76, 1.55, c);
  k.box(1.5, 0.34, 1.3, 0, 0.93, 0.5, GLASS);
  k.box(1.46, 0.03, 0.66, 0, 0.94, -0.275, GLASS, -0.576);
  k.box(1.46, 0.03, 0.59, 0, 0.94, 1.2, GLASS, 0.57);
  k.box(1.5, 0.07, 0.9, 0, 1.13, 0.5, c);
  k.box(1.96, 0.06, 0.3, 0, 0.32, -2.2, DARK); // splitter
  k.pair((s) => k.box(0.08, 0.3, 0.1, s * 0.6, 0.88, 2.0, DARK));
  k.box(1.8, 0.08, 0.4, 0, 1.05, 2.0, DARK); // spoiler
  k.pair((s) => k.lamp(0.5, 0.1, 0.06, s * 0.65, 0.62, -2.17, HEAD));
  k.lamp(1.5, 0.08, 0.06, 0, 0.68, 2.17, TAIL);
  k.wheels(0.92, -1.35, 1.35, 0.38);
}

function suv(k: Kit, c: number) {
  k.box(1.95, 0.6, 4.5, 0, 0.7, 0, c);
  k.box(1.9, 0.1, 1.2, 0, 1.03, -1.6, c);
  k.box(1.8, 0.55, 3.0, 0, 1.28, 0.55, GLASS);
  k.box(1.84, 0.1, 3.1, 0, 1.6, 0.55, c);
  for (const z of [-0.9, 0.45, 2.0]) k.pair((s) => k.box(0.12, 0.55, 0.12, s * 0.9, 1.28, z, c));
  k.pair((s) => k.box(0.06, 0.08, 2.6, s * 0.7, 1.69, 0.55, DARK)); // roof rails
  for (const z of [-0.4, 1.5]) k.box(1.5, 0.06, 0.08, 0, 1.69, z, DARK);
  k.box(1.4, 0.3, 0.1, 0, 0.55, -2.28, DARK); // bull bar
  k.box(0.8, 0.8, 0.2, 0, 0.95, 2.35, TIRE); // spare wheel
  k.box(0.3, 0.3, 0.22, 0, 0.95, 2.35, RIM);
  k.pair((s) => {
    k.lamp(0.35, 0.2, 0.06, s * 0.7, 0.85, -2.26, HEAD);
    k.lamp(0.2, 0.45, 0.06, s * 0.8, 0.9, 2.26, TAIL);
  });
  k.wheels(0.92, -1.5, 1.5, 0.42);
}

function pickup(k: Kit, c: number) {
  k.box(1.9, 0.5, 5.0, 0, 0.62, 0, c);
  k.box(1.86, 0.1, 1.4, 0, 0.92, -1.8, c);
  k.box(1.6, 0.5, 1.3, 0, 1.17, -0.35, GLASS);
  k.box(1.64, 0.1, 1.4, 0, 1.47, -0.35, c);
  for (const z of [-0.98, 0.28]) k.pair((s) => k.box(0.1, 0.5, 0.1, s * 0.8, 1.17, z, c));
  k.box(1.7, 0.55, 0.1, 0, 1.15, 0.35, c); // cab back wall
  k.box(1.7, 0.02, 2.0, 0, 0.88, 1.4, DARK); // bed floor
  k.pair((s) => k.box(0.1, 0.35, 2.2, s * 0.9, 1.05, 1.4, c));
  k.box(1.9, 0.35, 0.1, 0, 1.05, 2.45, c); // tailgate
  k.box(0.8, 0.5, 0.8, -0.35, 1.13, 1.0, 0xb0804a); // parcels
  k.box(0.6, 0.4, 0.6, 0.4, 1.08, 1.7, 0xc99a5b);
  k.pair((s) => {
    k.lamp(0.4, 0.16, 0.06, s * 0.65, 0.7, -2.53, HEAD);
    k.lamp(0.12, 0.3, 0.06, s * 0.85, 0.9, 2.53, TAIL);
  });
  k.wheels(0.88, -1.6, 1.55, 0.38);
}

const BUILD: Record<CarStyle, (k: Kit, c: number) => void> = { sedan, sports, suv, pickup, gt: sports }; // the gt style is a glTF model (CityModels.ts); the blocky fallback is the sports car

/** A blocky car in one of 4 styles (2 draw calls). Front toward -Z. */
export function createCar(color: number, style: CarStyle = 'sedan'): CarParts {
  const k = new Kit();
  BUILD[style](k, color);
  const mb = mergeGeometries(k.body, false)!;
  const ml = mergeGeometries(k.lights, false)!;
  k.body.concat(k.lights).forEach((g) => g.dispose());
  const matB = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  const matL = new THREE.MeshBasicMaterial({ vertexColors: true });
  const meshB = new THREE.Mesh(mb, matB);
  meshB.castShadow = true;
  const group = new THREE.Group();
  group.add(meshB, new THREE.Mesh(ml, matL));
  return { group, geometries: [mb, ml], materials: [matB, matL] };
}
