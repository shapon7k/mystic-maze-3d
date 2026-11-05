/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Face, Axis, AXIS_NAME, EMPTY_CTX, GfxBugEntry, GfxContext, GfxFaceInfo, V3, faceNormal, findOverlaps, overlapSamples, overlapPoint, r3, r3v } from './gfxCore';
import { faceBox, isSolidMaterial, materialLabel, meshMaterial, objectPath, visibleTargets } from './gfxThree';

interface Ref {
  mesh: THREE.Mesh;
  tri: number;
  matIndex: number;
}

export interface AuditOptions {
  /** Ignore overlaps whose point fails this test (e.g. outside the walkable area). */
  playable?: (p: V3) => boolean;
  ctx?: Partial<GfxContext>;
  /** Stop after this many findings. */
  max?: number;
}

/** Axis-aligned quads (two triangles each) of every visible solid mesh, in world space. */
export function collectFaces(root: THREE.Object3D): Face<Ref>[] {
  root.updateMatrixWorld(true);
  const faces: Face<Ref>[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (const mesh of visibleTargets(root)) {
    const g = mesh.geometry;
    const pos = g.getAttribute('position');
    if (!pos) continue;
    const index = g.index;
    const triCount = Math.floor((index ? index.count : pos.count) / 3);
    const groups = g.groups;
    const matOf = (t: number) => {
      for (const gr of groups) if (t * 3 >= gr.start && t * 3 < gr.start + gr.count) return gr.materialIndex ?? 0;
      return 0;
    };
    interface Tri { axis: Axis; sign: 1 | -1; plane: number; lo: [number, number]; hi: [number, number]; area: number }
    const tris: (Tri | null)[] = new Array(triCount).fill(null);
    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
      e1.subVectors(b, a);
      e2.subVectors(c, a);
      n.crossVectors(e1, e2);
      const len = n.length();
      if (len < 1e-9) continue;
      n.divideScalar(len);
      const ax: Axis = Math.abs(n.x) > 0.9999 ? 0 : Math.abs(n.y) > 0.9999 ? 1 : Math.abs(n.z) > 0.9999 ? 2 : (3 as Axis);
      if (ax === 3) continue;
      const comp = ax === 0 ? n.x : ax === 1 ? n.y : n.z;
      const get = (v: THREE.Vector3, k: number) => (k === 0 ? v.x : k === 1 ? v.y : v.z);
      const o = ([0, 1, 2] as number[]).filter((k) => k !== ax);
      const lo: [number, number] = [Math.min(get(a, o[0]), get(b, o[0]), get(c, o[0])), Math.min(get(a, o[1]), get(b, o[1]), get(c, o[1]))];
      const hi: [number, number] = [Math.max(get(a, o[0]), get(b, o[0]), get(c, o[0])), Math.max(get(a, o[1]), get(b, o[1]), get(c, o[1]))];
      tris[t] = { axis: ax, sign: comp >= 0 ? 1 : -1, plane: get(a, ax), lo, hi, area: len / 2 };
    }
    // Pair consecutive triangles into rectangles; anything else is skipped (a loose triangle's box lies).
    for (let t = 0; t + 1 < triCount; t += 2) {
      const p = tris[t];
      const q = tris[t + 1];
      if (!p || !q || p.axis !== q.axis || p.sign !== q.sign || Math.abs(p.plane - q.plane) > 1e-4) continue;
      const lo: [number, number] = [Math.min(p.lo[0], q.lo[0]), Math.min(p.lo[1], q.lo[1])];
      const hi: [number, number] = [Math.max(p.hi[0], q.hi[0]), Math.max(p.hi[1], q.hi[1])];
      const rectArea = (hi[0] - lo[0]) * (hi[1] - lo[1]);
      if (Math.abs(rectArea - (p.area + q.area)) > 1e-4 * Math.max(1, rectArea)) continue;
      const mi = matOf(t);
      const mat = meshMaterial(mesh, mi);
      if (!isSolidMaterial(mat)) continue;
      const base = { axis: p.axis, plane: p.plane, u0: lo[0], u1: hi[0], v0: lo[1], v1: hi[1], boxId: mesh.id * 1000003 + Math.floor(t / 12), matId: mat!.uuid, ref: { mesh, tri: t, matIndex: mi } };
      faces.push({ ...base, sign: p.sign });
      if (mat!.side === THREE.DoubleSide) faces.push({ ...base, sign: (p.sign * -1) as 1 | -1 });
    }
  }
  return faces;
}

function infoOf(f: Face<Ref>, point: V3): GfxFaceInfo {
  const mesh = f.ref.mesh;
  return {
    material: materialLabel(meshMaterial(mesh, f.ref.matIndex)),
    path: objectPath(mesh),
    box: faceBox(mesh, f.ref.tri, new THREE.Vector3(point[0], point[1], point[2])),
    axis: AXIS_NAME[f.axis],
    side: f.sign > 0 ? '+' : '-',
    plane: r3(f.plane),
  };
}

/**
 * Static scan of a whole scene: every pair of different surfaces that share (nearly) one plane and are
 * actually visible from the front. No playing needed. Reports as GfxBugEntry (source "audit").
 */
export function auditScene(root: THREE.Object3D, opts: AuditOptions = {}): GfxBugEntry[] {
  const faces = collectFaces(root);
  const overlaps = findOverlaps(faces);
  const targets = visibleTargets(root);
  const rc = new THREE.Raycaster();
  rc.far = 0.2;
  const out: GfxBugEntry[] = [];
  const max = opts.max ?? 500;
  const ctx: GfxContext = { ...EMPTY_CTX, ...opts.ctx };
  const now = new Date().toISOString();
  for (const o of overlaps) {
    if (out.length >= max) break;
    const nrm = faceNormal(o.outer);
    const N = new THREE.Vector3(nrm[0], nrm[1], nrm[2]);
    let seen: V3 | null = null;
    for (const s of overlapSamples(o)) {
      rc.set(new THREE.Vector3(s[0] + N.x * 0.05, s[1] + N.y * 0.05, s[2] + N.z * 0.05), N.clone().negate());
      const hit = rc.intersectObjects(targets, false).find((h) => isSolidMaterial(meshMaterial(h.object as THREE.Mesh, h.face?.materialIndex ?? 0)));
      if (hit && hit.distance > 0.046) {
        seen = s;
        break;
      }
    }
    if (!seen) continue; // hidden behind something
    const centre = overlapPoint(o, 0.5, 0.5);
    if (opts.playable && !opts.playable(centre)) continue;
    out.push({
      id: `audit-${out.length}`,
      time: now,
      source: 'audit',
      kind: o.kind,
      count: 1,
      ctx,
      point: r3v(seen),
      gap: r3(o.gap),
      a: infoOf(o.outer, seen),
      b: infoOf(o.inner, seen),
    });
  }
  return out;
}
