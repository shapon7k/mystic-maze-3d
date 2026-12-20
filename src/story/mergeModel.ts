/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * DRAW-CALL SAVER (S10 B2): a glTF model with 20 or 50 small meshes costs 20 or 50 draw calls, however few triangles it has. `mergeStaticByMaterial`
 * bakes all the plain meshes under `root` that share one material into ONE mesh (positions moved into the space of `root`), so the model costs
 * one call per material. Left alone: skinned meshes, instanced meshes, anything under a node `keep` says yes to (wheels that turn, doors that
 * open, a propeller) and meshes whose attributes differ from the rest of their material (they cannot be merged).
 *
 * Call it once on a freshly CLONED model (the clone shares its materials with the cache, so those are not touched; the merged geometries are new
 * and are returned so the owner can dispose them).
 */
export interface MergeResult {
  /** Meshes before and after (for tests and the log). */
  before: number;
  after: number;
  /** The new merged geometries: dispose them with the model. */
  geometries: THREE.BufferGeometry[];
}

export function mergeStaticByMaterial(root: THREE.Object3D, keep: (o: THREE.Object3D) => boolean = () => false): MergeResult {
  root.updateWorldMatrix(true, true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map<THREE.Material, THREE.Mesh[]>();
  let before = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    before++;
    if ((m as THREE.SkinnedMesh).isSkinnedMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material)) return;
    for (let p: THREE.Object3D | null = m; p && p !== root.parent; p = p.parent) if (keep(p)) return;
    const list = groups.get(m.material as THREE.Material);
    if (list) list.push(m);
    else groups.set(m.material as THREE.Material, [m]);
  });
  const geometries: THREE.BufferGeometry[] = [];
  let merged = 0;
  const parent = root;
  for (const [material, meshes] of groups) {
    if (meshes.length < 2) continue;
    const names = Object.keys(meshes[0].geometry.attributes).sort().join(',');
    const same = meshes.filter((m) => Object.keys(m.geometry.attributes).sort().join(',') === names);
    if (same.length < 2) continue;
    const parts = same.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      m.updateWorldMatrix(true, false);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
      return g;
    });
    const geo = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'merged';
    mesh.castShadow = same.some((m) => m.castShadow);
    mesh.receiveShadow = same.some((m) => m.receiveShadow);
    parent.add(mesh);
    for (const m of same) m.removeFromParent(); // the shared original geometry belongs to the cache
    geometries.push(geo);
    merged += same.length - 1;
  }
  return { before, after: before - merged, geometries };
}
