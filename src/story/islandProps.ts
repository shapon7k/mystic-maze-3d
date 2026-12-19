/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

type V = [number, number, number];

/**
 * A tiny builder for set pieces (session S9): boxes, cylinders and cones collected into ONE flat-shaded, vertex-coloured geometry, so a lighthouse or a
 * container yard is one draw call. Triangles are counter-clockwise seen from outside (front faces); a box has no bottom face.
 */
export class PropBuilder {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly c = new THREE.Color();

  private tri(a: V, b: V, d: V, hex: number, k: number) {
    this.c.setHex(hex).multiplyScalar(k);
    for (const p of [a, b, d]) {
      this.pos.push(p[0], p[1], p[2]);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }

  private quad(a: V, b: V, c: V, d: V, hex: number, k: number) {
    this.tri(a, b, c, hex, k);
    this.tri(a, c, d, hex, k);
  }

  /** An axis-aligned box (no bottom). */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hex: number) {
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], hex, 0.9);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], hex, 0.8);
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], hex, 1.05);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex, 0.85);
    this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], hex, 0.95);
  }

  /** A prism / truncated cone from radius r0 at y0 to r1 at y1 (r1 = 0 makes a cone), with a top cap when r1 > 0. */
  cyl(cx: number, cz: number, r0: number, r1: number, y0: number, y1: number, hex: number, sides = 10) {
    for (let k = 0; k < sides; k++) {
      const a0 = (k / sides) * Math.PI * 2;
      const a1 = ((k + 1) / sides) * Math.PI * 2;
      const p0: V = [cx + r0 * Math.cos(a0), y0, cz + r0 * Math.sin(a0)];
      const p1: V = [cx + r0 * Math.cos(a1), y0, cz + r0 * Math.sin(a1)];
      const q0: V = [cx + r1 * Math.cos(a0), y1, cz + r1 * Math.sin(a0)];
      const q1: V = [cx + r1 * Math.cos(a1), y1, cz + r1 * Math.sin(a1)];
      const shade = 0.82 + 0.18 * Math.cos((a0 + a1) / 2 - 0.8);
      if (r1 > 0) this.quad(p0, q0, q1, p1, hex, shade);
      else this.tri(p0, q0, p1, hex, shade);
      if (r1 > 0) this.tri([cx, y1, cz], q1, q0, hex, 1.08);
    }
  }

  get triangles() {
    return this.pos.length / 9;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.computeVertexNormals();
    return g;
  }
}
