/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GfxBox, GfxFaceInfo, r3 } from './gfxCore';

/** Material shown as a readable label: name, else texture file name, else colour. */
export function materialLabel(m: THREE.Material | undefined | null): string {
  if (!m) return '?';
  if (m.name) return m.name;
  const map = (m as THREE.MeshStandardMaterial).map;
  if (map && map.name) return map.name;
  const c = (m as THREE.MeshStandardMaterial).color;
  return c ? `color #${c.getHexString()}` : m.type;
}

export function meshMaterial(mesh: THREE.Mesh, index = 0): THREE.Material | undefined {
  const m = mesh.material;
  return Array.isArray(m) ? m[index] ?? m[0] : m;
}

/** A material that writes depth and is opaque: only these can z-fight. */
export function isSolidMaterial(m: THREE.Material | undefined | null): boolean {
  return !!m && m.visible !== false && !m.transparent && m.depthWrite !== false && m.depthTest !== false;
}

export function objectPath(o: THREE.Object3D): string {
  const parts: string[] = [];
  let cur: THREE.Object3D | null = o;
  while (cur && parts.length < 6) {
    parts.push(cur.name || (cur === o ? 'mesh' : cur.type));
    cur = cur.parent;
  }
  return parts.reverse().join(' > ');
}

/** Visible, depth-writing meshes under `root` (props that are hidden are skipped, markers too). */
export function visibleTargets(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    // characters wear thin overlay layers (hat, jacket, sleeves) on purpose: not level geometry
    if (!o.visible || o.userData.gfxDebug || o.name === 'PlayerCharacter') return;
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (mats.some((x) => isSolidMaterial(x))) out.push(m);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  return out;
}

/**
 * World bounding box of the block a triangle belongs to. Merged level geometry is 12 triangles (36
 * vertices) per box; a single BoxGeometry is the whole mesh. Returns null when it does not look like a box.
 */
export function faceBox(mesh: THREE.Mesh, triIndex: number, point?: THREE.Vector3): GfxBox | null {
  const g = mesh.geometry;
  const pos = g.getAttribute('position');
  if (!pos) return null;
  let a = 0;
  let b = pos.count;
  if (!g.index && pos.count % 36 === 0 && pos.count > 36) {
    a = Math.floor(triIndex / 12) * 36;
    b = a + 36;
  }
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = a; i < b; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    box.expandByPoint(v);
  }
  if (point && !box.clone().expandByScalar(0.02).containsPoint(point)) return null;
  const c = box.getCenter(new THREE.Vector3());
  const s = box.getSize(new THREE.Vector3());
  return { center: [r3(c.x), r3(c.y), r3(c.z)], size: [r3(s.x), r3(s.y), r3(s.z)] };
}

const AX = ['x', 'y', 'z'] as const;

/** Face description from a raycast hit. */
export function faceInfoFromHit(hit: THREE.Intersection, rayDir: THREE.Vector3): GfxFaceInfo {
  const mesh = hit.object as THREE.Mesh;
  const n = hit.face ? hit.face.normal.clone().transformDirection(mesh.matrixWorld) : new THREE.Vector3(0, 1, 0);
  if (n.dot(rayDir) > 0) n.negate(); // the side the camera sees
  const ax = Math.abs(n.x) > Math.abs(n.y) && Math.abs(n.x) > Math.abs(n.z) ? 0 : Math.abs(n.y) > Math.abs(n.z) ? 1 : 2;
  const comp = ax === 0 ? n.x : ax === 1 ? n.y : n.z;
  const p = hit.point;
  return {
    material: materialLabel(meshMaterial(mesh, hit.face?.materialIndex ?? 0)),
    path: objectPath(mesh),
    box: hit.faceIndex != null ? faceBox(mesh, hit.faceIndex, p) : null,
    axis: AX[ax],
    side: comp >= 0 ? '+' : '-',
    plane: r3(ax === 0 ? p.x : ax === 1 ? p.y : p.z),
  };
}

export function worldNormal(hit: THREE.Intersection, rayDir: THREE.Vector3): THREE.Vector3 {
  const mesh = hit.object as THREE.Mesh;
  const n = hit.face ? hit.face.normal.clone().transformDirection(mesh.matrixWorld) : new THREE.Vector3(0, 1, 0);
  if (n.dot(rayDir) > 0) n.negate();
  return n;
}
