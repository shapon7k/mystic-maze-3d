/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { buildLots } from '../world';
import type { Lot, Zone } from '../world/worldPlan';

/**
 * THE LOT DEBUG VIEW: `?debug=lots` draws every building lot of the island (src/world/lots.ts) as a coloured, half-transparent rectangle on
 * the ground, so the empty plan of the city can be checked by eye in the game (which block has which lot, where the named sites are). One
 * merged mesh for all lots (about 400 lots = 800 triangles), built once, nothing streams. Off unless the address has `debug=lots`.
 */

/** One colour per district; a lot that holds a named site (school, helipad ...) is drawn lighter. */
export const LOT_ZONE_COLOR: Record<Zone, number> = {
  downtown: 0x4aa3ff,
  industrial: 0xf0a030,
  port: 0x26c6da,
  airport: 0xb0bec5,
  military: 0x8d6e63,
  villas: 0x66bb6a,
  hills: 0x9ccc65,
  mountain: 0xa1887f,
  forest: 0x2e7d32,
  beach: 0xffd54f,
  lighthouse: 0xff7043,
  sea: 0x1565c0,
};

/** Height of the overlay above the ground (m): above the roads (2 cm) and the paint, below a person's feet. */
export const LOT_DEBUG_Y = 0.2;
/** Every rectangle is drawn this much smaller on each side, so neighbouring lots show a line between them. */
export const LOT_DEBUG_INSET = 0.5;

export const debugLotsRequested = (search: string): boolean => new URLSearchParams(search).get('debug') === 'lots';

export interface LotQuads {
  positions: number[];
  colors: number[];
  indices: number[];
}

/** The triangles of the lots: 4 vertices and 2 triangles (facing up) per lot; colours are sRGB 0..1. */
export function lotQuads(lots: readonly Lot[], y = LOT_DEBUG_Y, inset = LOT_DEBUG_INSET): LotQuads {
  const d: LotQuads = { positions: [], colors: [], indices: [] };
  for (const lot of lots) {
    const x0 = lot.x0 + inset;
    const x1 = lot.x1 - inset;
    const z0 = lot.z0 + inset;
    const z1 = lot.z1 - inset;
    if (x1 <= x0 || z1 <= z0) continue;
    const hex = LOT_ZONE_COLOR[lot.zone];
    let r = ((hex >> 16) & 255) / 255;
    let g = ((hex >> 8) & 255) / 255;
    let b = (hex & 255) / 255;
    if (lot.site) {
      r = r * 0.5 + 0.5;
      g = g * 0.5 + 0.5;
      b = b * 0.5 + 0.5;
    }
    const i = d.positions.length / 3;
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) {
      d.positions.push(x, y, z);
      d.colors.push(r, g, b);
    }
    d.indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  return d;
}

/** The overlay mesh of all lots of the island and its disposer. */
export function createDebugLots(lots: readonly Lot[] = buildLots()): { group: THREE.Group; dispose(): void } {
  const q = lotQuads(lots);
  const colors = new Float32Array(q.colors.length);
  const c = new THREE.Color();
  for (let i = 0; i < q.colors.length; i += 3) {
    c.setRGB(q.colors[i], q.colors[i + 1], q.colors[i + 2], THREE.SRGBColorSpace);
    colors[i] = c.r;
    colors[i + 1] = c.g;
    colors[i + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(q.positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(q.indices);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'DebugLots';
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.name = 'DebugLots';
  group.add(mesh);
  return {
    group,
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
}
