/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Small box helpers with vertex colours (the same ones CityBuilder keeps inside `buildCity`), for the hand-built places of the island
 * (IslandSpecials.ts). Every geometry is non-indexed with a `color` attribute and no uv, except `wallGeo` (it keeps uv for the window texture).
 */

export function colored(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  if (ng !== g) g.dispose();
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

/** A box w x h x d centred on (x, y, z). */
export const cbox = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colored(g, color);
};

/** A thin flat slab (4 cm) with its middle at height y. */
export const flatGeo = (x0: number, z0: number, x1: number, z1: number, y: number, color: number) => {
  const g = new THREE.BoxGeometry(x1 - x0, 0.04, z1 - z0);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  return colored(g, color);
};

/** Four window walls (no top / bottom) with vertex tint; 4 m x 3.5 m window tile; the bottom of the wall is at y = `base`. */
export const wallGeo = (x0: number, z0: number, x1: number, z1: number, h: number, color: number, base = 0) => {
  const w = x1 - x0;
  const d = z1 - z0;
  const box = new THREE.BoxGeometry(w, h, d);
  const uv = box.getAttribute('uv');
  for (let f = 0; f < 6; f++) {
    if (f === 2 || f === 3) continue;
    const along = f < 2 ? d : w;
    for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, uv.getX(f * 4 + k) * (along / 4), uv.getY(f * 4 + k) * (h / 3.5));
  }
  box.translate((x0 + x1) / 2, base + h / 2, (z0 + z1) / 2);
  const ni = box.toNonIndexed();
  box.dispose();
  const keep = [0, 1, 4, 5];
  const out = new THREE.BufferGeometry();
  const col = new THREE.Color(color);
  for (const name of ['position', 'normal', 'uv']) {
    const a = ni.getAttribute(name);
    const sz = a.itemSize;
    const arr = new Float32Array(keep.length * 6 * sz);
    keep.forEach((f, n) => {
      for (let v = 0; v < 6; v++) for (let c = 0; c < sz; c++) arr[(n * 6 + v) * sz + c] = a.array[(f * 6 + v) * sz + c] as number;
    });
    out.setAttribute(name, new THREE.BufferAttribute(arr, sz));
  }
  const carr = new Float32Array(keep.length * 6 * 3);
  for (let i = 0; i < keep.length * 6; i++) {
    carr[i * 3] = col.r;
    carr[i * 3 + 1] = col.g;
    carr[i * 3 + 2] = col.b;
  }
  out.setAttribute('color', new THREE.BufferAttribute(carr, 3));
  ni.dispose();
  return out;
};
