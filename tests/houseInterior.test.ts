import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { houseColliders, houseFloors, prepareHouseTemplate } from '../src/story/HouseInterior';

/** Flood fill over the colliders of one house (hero radius 0.45, 0.1 m cells) around the model origin (0, 0), turned by `yaw`. */
function walk(yaw: number) {
  const cols = houseColliders(0, 0, yaw);
  const N = 0.1;
  const R = 0.45;
  const L = 14;
  const S = Math.round((2 * L) / N);
  const blocked = new Uint8Array(S * S);
  for (const c of cols) {
    for (let i = Math.max(0, Math.floor((c.minX - R + L) / N)); i <= Math.min(S - 1, Math.floor((c.maxX + R + L) / N)); i++) {
      for (let j = Math.max(0, Math.floor((c.minZ - R + L) / N)); j <= Math.min(S - 1, Math.floor((c.maxZ + R + L) / N)); j++) blocked[j * S + i] = 1;
    }
  }
  const cell = (x: number, z: number) => Math.floor((z + L) / N) * S + Math.floor((x + L) / N);
  // model space (lx, lz) -> world (the same rotation as the colliders use)
  const w = (lx: number, lz: number): [number, number] => [lx * Math.cos(yaw) + lz * Math.sin(yaw), -lx * Math.sin(yaw) + lz * Math.cos(yaw)];
  const seen = new Uint8Array(S * S);
  const start = cell(...w(1.9, 11.5)); // the street side of the garden, in front of the gate
  const q = [start];
  seen[start] = 1;
  for (let h = 0; h < q.length; h++) {
    const k = q[h];
    const i = k % S;
    const j = (k / S) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= S || b >= S || seen[b * S + a] || blocked[b * S + a]) continue;
      seen[b * S + a] = 1;
      q.push(b * S + a);
    }
  }
  return { reach: (lx: number, lz: number) => !!seen[cell(...w(lx, lz))], free: (lx: number, lz: number) => !blocked[cell(...w(lx, lz))] };
}

describe('walk-in UK house', () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    it(`the street leads through the gate, the path and the door into the rooms (yaw ${Math.round((yaw * 180) / Math.PI)})`, () => {
      const m = walk(yaw);
      expect(m.reach(1.9, 9.5), 'garden gate').toBe(true);
      expect(m.reach(1.9, 6), 'path').toBe(true);
      expect(m.reach(1.9, 4.0), 'door').toBe(true);
      expect(m.reach(1.9, 3.0), 'hall').toBe(true);
      expect(m.reach(0.0, 0.5), 'middle of the room').toBe(true);
      expect(m.reach(-1.0, -2.5), 'back of the room').toBe(true);
      expect(m.reach(2.0, -0.6), 'beside the dining table').toBe(true);
    });

    it(`the walls and the garden wall stay solid (yaw ${Math.round((yaw * 180) / Math.PI)})`, () => {
      const m = walk(yaw);
      for (const [x, z] of [[-3.5, 0], [3.5, 0], [0, -4.05], [-2, 4.0], [3.0, 4.0], [-5, 9], [5, 9]] as [number, number][]) expect(m.free(x, z), `${x},${z}`).toBe(false);
      expect(m.reach(-3.5, 0)).toBe(false);
    });
  }

  it('gives the player the floor height inside and on the step', () => {
    const f = houseFloors(0, 0, 0);
    expect(f[0].y).toBe(0.4);
    expect(f[1].y).toBe(0.3);
    expect(f[1].minX).toBeLessThan(0);
    expect(f[1].maxZ).toBeGreaterThan(3.5);
  });
});

describe('prepareHouseTemplate', () => {
  /** A stand-in with the structure of uk_house.glb: a brick mesh with the solid front sheet, a door and a knob. */
  const template = () => {
    const root = new THREE.Group();
    const mat = (name: string) => {
      const m = new THREE.MeshStandardMaterial();
      m.name = name;
      return m;
    };
    const front = [-3.5, 0.3, 4, 3.5, 0.3, 4, 3.5, 5.7, 4, -3.5, 5.7, 4];
    const back = [-3.5, 0.3, -4, -3.5, 5.7, -4, 3.5, 5.7, -4, 3.5, 0.3, -4];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...front, ...back], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const brick = new THREE.Mesh(g, mat('brick'));
    const door = new THREE.Mesh(new THREE.BoxGeometry(1, 2.1, 0.1).translate(1.9, 1.45, 4.05), mat('door'));
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.28, 0.05).translate(2, 1.54, 4.12), mat('gold'));
    root.add(brick, door, knob);
    return { root, brick, door, knob };
  };

  it('cuts the doorway, opens the door, shows the walls from inside and furnishes the room', () => {
    const { root, brick, door } = template();
    const idxBefore = brick.geometry.index!.count;
    const res = prepareHouseTemplate(root);
    expect(brick.geometry.index!.count).toBe(idxBefore - 6); // the front sheet is gone
    expect((brick.material as THREE.Material).side).toBe(THREE.DoubleSide);
    const walls = root.children.filter((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).material === brick.material && o !== brick) as THREE.Mesh[];
    expect(walls).toHaveLength(1); // three sheets around the opening
    expect(walls[0].geometry.getAttribute('position').count).toBe(12);
    // the open door no longer stands in the doorway: its far edge has swung out to the street side of the wall
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(door);
    expect(box.min.z).toBeGreaterThan(3.9);
    expect(box.max.z).toBeGreaterThan(4.8);
    expect(res.geometries.length).toBe(2);
    expect(res.materials.length).toBe(1);
  });

  it('prepares a template only once', () => {
    const { root } = template();
    prepareHouseTemplate(root);
    const kids = root.children.length;
    const again = prepareHouseTemplate(root);
    expect(root.children.length).toBe(kids);
    expect(again.geometries).toHaveLength(0);
  });
});
