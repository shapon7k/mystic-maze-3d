/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CITY } from './cityConstants';
import type { Race } from './race';

/**
 * The look of the street race (Docs/race.md): checkpoint arches over the avenue, the chequered start / finish line with its gantry, and
 * red-white kerbs on the inside of every corner. One merged mesh with vertex colours (a single draw call), no colliders: the race is driven
 * on the normal avenues and nothing here can stop a car.
 */

const H = CITY.roadHalf;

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

/** A box `w` along local x (turned to point along (ax, az)), `h` high, `d` across, centred on (x, y + h / 2, z). */
function box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, ax = 1, az = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateY(Math.atan2(-az, ax));
  g.translate(x, y + h / 2, z);
  return colored(g, color);
}

export interface RaceDecor {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

export function buildRaceDecor(race: Race): RaceDecor {
  const parts: THREE.BufferGeometry[] = [];
  const corners = race.def.corners;
  const n = corners.length;
  const unit = (a: [number, number], b: [number, number]): [number, number] => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  };

  // checkpoint arches: two posts just off the road edge and a beam across, orange and white
  race.gates.forEach((g, k) => {
    const fx = -Math.sin(g.h);
    const fz = -Math.cos(g.h);
    const lx = -fz;
    const lz = fx;
    const last = k === race.gates.length - 1;
    const reach = H + 1.3;
    for (const side of [-1, 1]) {
      parts.push(box(0.6, last ? 7 : 5.6, 0.6, g.x + lx * reach * side, 0.04, g.z + lz * reach * side, last ? 0xf2f2f2 : 0xff8a2a));
    }
    // the beam, in segments so it can be striped
    const segs = last ? 10 : 4;
    const width = 2 * reach;
    for (let i = 0; i < segs; i++) {
      const u = (i + 0.5) / segs - 0.5;
      const color = last ? (i % 2 === 0 ? 0x111111 : 0xf2f2f2) : i % 2 === 0 ? 0xff8a2a : 0xf5f5f5;
      parts.push(box(width / segs, last ? 1.2 : 0.7, 0.5, g.x + lx * u * width, last ? 6 : 4.9, g.z + lz * u * width, color, lx, lz));
    }
  });

  // the chequered line across the avenue, 2 rows of 1 m tiles
  {
    const g = race.gates[race.gates.length - 1];
    const fx = -Math.sin(g.h);
    const fz = -Math.cos(g.h);
    const lx = -fz;
    const lz = fx;
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 2 * H; i++) {
        const u = i + 0.5 - H;
        const c = (i + row) % 2 === 0 ? 0x111111 : 0xf2f2f2;
        parts.push(box(1, 0.03, 1, g.x + lx * u + fx * (row - 0.5), 0.045, g.z + lz * u + fz * (row - 0.5), c, lx, lz));
      }
    }
  }

  // kerbs on the inside of every corner (corner 0 is the start line, not a corner)
  for (let i = 1; i < n; i++) {
    const c = corners[i];
    const d1 = unit(corners[i - 1], c);
    const d2 = unit(c, corners[(i + 1) % n]);
    for (let k = 0; k < 8; k++) {
      const color = k % 2 === 0 ? 0xd32222 : 0xf2f2f2;
      const a = H + 0.75 + 1.5 * k;
      parts.push(box(1.5, 0.05, 0.6, c[0] - d1[0] * a + d2[0] * (H - 0.3), 0.04, c[1] - d1[1] * a + d2[1] * (H - 0.3), color, d1[0], d1[1]));
      parts.push(box(1.5, 0.05, 0.6, c[0] + d2[0] * a - d1[0] * (H - 0.3), 0.04, c[1] + d2[1] * a - d1[1] * (H - 0.3), color, d2[0], d2[1]));
    }
  }

  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merged, mat));
  return { group, geometries: [merged], materials: [mat] };
}
