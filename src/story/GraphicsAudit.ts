/**
 * Finds likely z-fighting ("blinking" blocks): two axis-aligned faces that lie in the same plane (within a hair),
 * face the same way, overlap, and use different materials. Pure geometry, no WebGL: runs in tests and in the game.
 */
import * as THREE from 'three';

export interface ZFight {
  axis: 'x' | 'y' | 'z';
  sign: 1 | -1;
  /** World coordinate of the shared plane. */
  plane: number;
  /** Overlap rectangle on the other two axes: [min1, max1, min2, max2] (x,z for y-planes; z,y for x-planes; x,y for z-planes). */
  rect: [number, number, number, number];
  /** Centre of the overlap in world space (for "is the player looking at it" checks). */
  center: [number, number, number];
  area: number;
  a: string;
  b: string;
}

interface Face {
  axis: 0 | 1 | 2;
  sign: 1 | -1;
  plane: number;
  r: [number, number, number, number];
  mat: string;
  name: string;
}

const AX = ['x', 'y', 'z'] as const;

export function auditZFight(root: THREE.Object3D, tol = 0.012, minArea = 0.02, limit = 400): ZFight[] {
  root.updateMatrixWorld(true);
  const faces: Face[] = [];
  const seen = new Set<string>();
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();
  root.traverseVisible((o: THREE.Object3D) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!mat || (mat as THREE.Material).transparent) return;
    const pos = m.geometry.getAttribute('position');
    if (!pos) return;
    const idx = m.geometry.getIndex();
    const count = idx ? idx.count : pos.count;
    const matId = (mat as THREE.Material).uuid;
    for (let t = 0; t + 2 < count; t += 3) {
      for (let k = 0; k < 3; k++) {
        const i = idx ? idx.getX(t + k) : t + k;
        v[k].fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      }
      e1.subVectors(v[1], v[0]);
      e2.subVectors(v[2], v[0]);
      n.crossVectors(e1, e2);
      const len = n.length();
      if (len < 1e-6) continue;
      n.divideScalar(len);
      const axis: 0 | 1 | 2 | null = Math.abs(n.x) > 0.999 ? 0 : Math.abs(n.y) > 0.999 ? 1 : Math.abs(n.z) > 0.999 ? 2 : null;
      if (axis === null) continue;
      const sign: 1 | -1 = (axis === 0 ? n.x : axis === 1 ? n.y : n.z) > 0 ? 1 : -1;
      const a1 = axis === 0 ? 2 : axis === 1 ? 0 : 0;
      const a2 = axis === 0 ? 1 : axis === 1 ? 2 : 1;
      const get = (p: THREE.Vector3, a: number) => (a === 0 ? p.x : a === 1 ? p.y : p.z);
      const r: [number, number, number, number] = [
        Math.min(get(v[0], a1), get(v[1], a1), get(v[2], a1)),
        Math.max(get(v[0], a1), get(v[1], a1), get(v[2], a1)),
        Math.min(get(v[0], a2), get(v[1], a2), get(v[2], a2)),
        Math.max(get(v[0], a2), get(v[1], a2), get(v[2], a2)),
      ];
      const plane = get(v[0], axis);
      if (axis === 1 && sign < 0 && plane < 0.06) continue; // undersides at ground level are never seen
      const key = `${axis}${sign}${plane.toFixed(3)}|${r.map((x) => x.toFixed(3)).join(',')}|${matId}`;
      if (seen.has(key)) continue; // the quad's second triangle
      seen.add(key);
      faces.push({ axis, sign, plane, r, mat: matId, name: m.name || (m.parent?.name ?? '') || 'mesh' });
    }
  });

  const out: ZFight[] = [];
  for (let axis = 0; axis < 3 && out.length < limit; axis++) {
    for (const sign of [1, -1] as const) {
      const g = faces.filter((f) => f.axis === axis && f.sign === sign).sort((p, q) => p.plane - q.plane);
      for (let i = 0; i < g.length && out.length < limit; i++) {
        for (let j = i + 1; j < g.length && g[j].plane - g[i].plane <= tol; j++) {
          const A = g[i];
          const B = g[j];
          if (A.mat === B.mat) continue;
          const o1 = Math.min(A.r[1], B.r[1]) - Math.max(A.r[0], B.r[0]);
          const o2 = Math.min(A.r[3], B.r[3]) - Math.max(A.r[2], B.r[2]);
          if (o1 <= 0.01 || o2 <= 0.01 || o1 * o2 < minArea) continue;
          const rect: [number, number, number, number] = [Math.max(A.r[0], B.r[0]), Math.min(A.r[1], B.r[1]), Math.max(A.r[2], B.r[2]), Math.min(A.r[3], B.r[3])];
          const c1 = (rect[0] + rect[1]) / 2;
          const c2 = (rect[2] + rect[3]) / 2;
          const plane = (A.plane + B.plane) / 2;
          const center: [number, number, number] = axis === 0 ? [plane, c2, c1] : axis === 1 ? [c1, plane, c2] : [c1, c2, plane];
          out.push({ axis: AX[axis], sign, plane, rect, center, area: o1 * o2, a: A.name, b: B.name });
          if (out.length >= limit) break;
        }
      }
    }
  }
  return out.sort((p, q) => q.area - p.area);
}
