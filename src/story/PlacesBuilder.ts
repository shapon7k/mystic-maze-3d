/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLACES, PLACE_RADIUS, placeBuilding, placeEntry, type Place } from './cityPlaces';

/**
 * The buildings and entry rings of the four City places (cityPlaces.ts): Hospital, Police Station, Clothing Store, Safe House.
 * Simple blocky buildings, one merged mesh (light on a phone); each has a glowing ring in front of its door that shows where to stand.
 * They are always there (4 small meshes), so the minimap can mark them and the player can drive to them from anywhere.
 */

export interface PlacesBuild {
  group: THREE.Group;
  /** Solid footprints of the buildings. */
  colliders: { minX: number; maxX: number; minZ: number; maxZ: number }[];
  /** [x0, z0, x1, z1] of each building, for the minimap. */
  rects: number[][];
  /** Makes the beams of the entry rings bob (call each frame with the time in seconds). */
  update(t: number): void;
  dispose(): void;
}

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
const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colored(g, color);
};

const WHITE = 0xf2f4f7;
const GLASS = 0x8fc7e8;
const DARK = 0x2b2f38;
const RED = 0xe53935;

/** The parts of one building, with its door in the middle of the front (south, +z) face. y = 0 is the pavement. */
function building(p: Place, curb: number): THREE.BufferGeometry[] {
  const { w, d, h } = p.size;
  const b = placeBuilding(p);
  const fz = b.z + d / 2; // the front face
  const parts: THREE.BufferGeometry[] = [];
  const wall = p.id === 'hospital' ? WHITE : p.id === 'police' ? 0x2f4f9e : p.id === 'clothes' ? 0xf3b6d2 : p.id === 'lobby' ? 0xcfc4ec : 0xb98c62;
  parts.push(box(w, h, d, b.x, curb + h / 2, b.z, wall));
  // flat roof (a safe house gets a darker, wider roof)
  const roof = p.id === 'safehouse' ? 0x8e3b2f : 0x6b7078;
  parts.push(box(w + 0.6, 0.5, d + 0.6, b.x, curb + h + 0.25, b.z, roof));
  // the door and two windows on the front face
  parts.push(box(2.4, 3.2, 0.25, b.x, curb + 1.6, fz + 0.05, DARK));
  for (const sx of [-1, 1]) {
    parts.push(box(2.6, 1.8, 0.2, b.x + sx * (w / 2 - 2.6), curb + Math.min(h - 1.6, 3.4), fz + 0.05, GLASS));
    parts.push(box(2.6, 1.8, 0.2, b.x + sx * (w / 2 - 2.6), curb + Math.min(h - 1.6, 3.4), b.z - d / 2 - 0.05, GLASS));
  }
  if (p.id === 'hospital') {
    // a red cross on the front and on the roof
    parts.push(box(0.9, 3.2, 0.2, b.x, curb + h - 2.2, fz + 0.06, RED), box(3.2, 0.9, 0.2, b.x, curb + h - 2.2, fz + 0.06, RED));
    parts.push(box(1, 0.2, 4, b.x, curb + h + 0.6, b.z, RED), box(4, 0.2, 1, b.x, curb + h + 0.6, b.z, RED));
  } else if (p.id === 'police') {
    // a white stripe, a blue / red light bar on the roof
    parts.push(box(w + 0.05, 0.5, d + 0.05, b.x, curb + h * 0.55, b.z, WHITE));
    parts.push(box(1.2, 0.5, 0.8, b.x - 0.7, curb + h + 0.75, b.z, RED), box(1.2, 0.5, 0.8, b.x + 0.7, curb + h + 0.75, b.z, 0x2a6dff));
  } else if (p.id === 'clothes') {
    // a striped awning over the door and a sign band
    for (let i = 0; i < 6; i++) parts.push(box(w / 6, 0.3, 1.8, b.x - w / 2 + (i + 0.5) * (w / 6), curb + 3.9, fz + 0.9, i % 2 ? WHITE : 0xe0559c));
    parts.push(box(w * 0.7, 0.9, 0.2, b.x, curb + h - 0.7, fz + 0.06, 0xe0559c));
  } else if (p.id === 'lobby') {
    // a violet sign band, a balcony over the door and a penthouse on the roof (a flat in a block of flats)
    parts.push(box(w * 0.6, 0.9, 0.2, b.x, curb + h - 0.8, fz + 0.06, 0x8e6bd8));
    parts.push(box(5, 0.25, 1.6, b.x, curb + 4.6, fz + 0.8, 0x5b3fa8), box(5, 0.9, 0.12, b.x, curb + 5.1, fz + 1.55, 0x8e6bd8));
    parts.push(box(w * 0.45, 2.2, d * 0.5, b.x - w * 0.12, curb + h + 1.6, b.z, 0xb3a4e0));
  } else {
    // a chimney
    parts.push(box(1.2, 2, 1.2, b.x + w / 2 - 1.8, curb + h + 1.4, b.z - 1, 0x6e4a3a));
  }
  return parts;
}

export function buildPlaces(curb: number): PlacesBuild {
  const group = new THREE.Group();
  group.name = 'CityPlaces';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const parts: THREE.BufferGeometry[] = [];
  const colliders: PlacesBuild['colliders'] = [];
  const rects: number[][] = [];
  const beams: THREE.Mesh[] = [];
  const bars: { mesh: THREE.Mesh; base: number }[] = [];

  for (const p of PLACES) {
    parts.push(...building(p, curb));
    const b = placeBuilding(p);
    const { w, d } = p.size;
    colliders.push({ minX: b.x - w / 2, maxX: b.x + w / 2, minZ: b.z - d / 2, maxZ: b.z + d / 2 });
    rects.push([b.x - w / 2, b.z - d / 2, b.x + w / 2, b.z + d / 2]);

    // the entry ring and its beam
    const [ex, ez] = placeEntry(p);
    const mat = new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    materials.push(mat);
    const ringG = new THREE.CylinderGeometry(PLACE_RADIUS, PLACE_RADIUS, 0.14, 28, 1, true);
    const beamG = new THREE.BoxGeometry(0.5, 14, 0.5);
    geometries.push(ringG, beamG);
    const ring = new THREE.Mesh(ringG, mat);
    ring.position.set(ex, curb + 0.1, ez);
    const beam = new THREE.Mesh(beamG, mat);
    beam.position.set(ex, curb + 7, ez);
    group.add(ring, beam);
    beams.push(beam);
    bars.push({ mesh: beam, base: curb + 7 });
  }

  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  geometries.push(merged);
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  materials.push(bodyMat);
  const mesh = new THREE.Mesh(merged, bodyMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  return {
    group,
    colliders,
    rects,
    update(t: number) {
      bars.forEach((b, i) => (b.mesh.position.y = b.base + Math.sin(t * 2 + i) * 0.25));
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
