import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { mergeStaticByMaterial } from '../src/story/mergeModel';
import { WHEEL_LOD, BODY_LOD } from '../src/story/IslandTraffic';
import { DETAIL_LOD } from '../src/story/IslandLife';
import { SHOW } from '../src/story/islandLifeSim';

const box = (mat: THREE.Material, x: number, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  m.position.set(x, y, z);
  return m;
};
const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((m) => (m as THREE.Mesh).isMesh && out.push(m as THREE.Mesh));
  return out;
};
const bounds = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true); // precise: a rotated root makes the loose box differ

describe('mergeStaticByMaterial (S10 B2: fewer draw calls)', () => {
  const red = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x0000ff });

  it('one mesh per material, same look and same place (nested transforms baked in)', () => {
    const root = new THREE.Group();
    root.rotation.y = 0.7;
    root.position.set(5, 0, -3);
    const inner = new THREE.Group();
    inner.position.set(2, 1, 0);
    inner.scale.setScalar(2);
    root.add(box(red, 0), box(red, 3), box(blue, -3), inner);
    inner.add(box(red, 1, 1), box(blue, 0, 2));
    root.updateMatrixWorld(true);
    const before = bounds(root);
    const tris = meshes(root).reduce((n, m) => n + m.geometry.attributes.position.count / 3 / (m.geometry.index ? 1 : 1), 0);
    const r = mergeStaticByMaterial(root);
    expect(r.before).toBe(5);
    expect(r.after).toBe(2);
    expect(meshes(root)).toHaveLength(2);
    expect(r.geometries).toHaveLength(2);
    expect(meshes(root).map((m) => m.material).sort()).toEqual([red, blue].sort());
    root.updateMatrixWorld(true);
    const after = bounds(root);
    for (const k of ['x', 'y', 'z'] as const) {
      expect(after.min[k]).toBeCloseTo(before.min[k], 4);
      expect(after.max[k]).toBeCloseTo(before.max[k], 4);
    }
    expect(tris).toBeGreaterThan(0);
  });

  it('keeps what must move: nodes `keep` says yes to stay separate, and a lone mesh is left alone', () => {
    const root = new THREE.Group();
    const wheel = new THREE.Group();
    wheel.name = 'Wheel_FL';
    wheel.add(box(red, 0, 0, 4));
    root.add(box(red, 0), box(red, 2), wheel, box(blue, 1));
    const r = mergeStaticByMaterial(root, (o) => o.name.startsWith('Wheel_'));
    expect(r.before).toBe(4);
    expect(r.after).toBe(3); // the two red body boxes merged, the wheel and the lone blue box stay
    expect(wheel.children).toHaveLength(1);
    expect(root.children.includes(wheel)).toBe(true);
  });

  it('does not touch the shared material or the original geometry (they belong to the model cache)', () => {
    const root = new THREE.Group();
    const a = box(red, 0);
    const b = box(red, 3);
    root.add(a, b);
    let disposed = 0;
    a.geometry.addEventListener('dispose', () => disposed++);
    b.geometry.addEventListener('dispose', () => disposed++);
    mergeStaticByMaterial(root);
    expect(disposed).toBe(0);
    expect(a.geometry.getAttribute('position').count).toBe(24);
  });
});

describe('level-of-detail distances (S10 B2)', () => {
  it('the detail steps get coarser with the distance and stay inside what is shown', () => {
    expect(WHEEL_LOD).toBeLessThan(BODY_LOD);
    expect(DETAIL_LOD).toBeLessThan(SHOW);
    expect(WHEEL_LOD).toBeGreaterThan(30);
  });
});
