/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { lotCentre } from '../world';
import { PropBuilder } from './islandProps';
import { baseLayout, portYards, FENCE_THICK, type Box, type Crane } from './islandPortBasePlan';

/**
 * THE PORT YARDS AND THE MILITARY BASE, drawn (session S9): what islandPortBasePlan.ts lists, as merged meshes (the containers, the cranes, the base)
 * built once. Their colliders (the container runs, the crane legs, the fence pieces and the base buildings) join the shared collider array for good:
 * about 60 boxes in all, far from the start, so a hero elsewhere never meets them but the loop over the array stays short.
 */

interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  top?: number;
}

export interface IslandPortBase {
  group: THREE.Group;
  landmarks: { id: string; label: string; x: number; z: number; icon: string }[];
  /** How many colliders this part added to the array (tests). */
  colliderCount(): number;
  dispose(): void;
}

const asCollider = (b: Box): Collider => ({ minX: b.x0, maxX: b.x1, minZ: b.z0, maxZ: b.z1 });

/** The gantry crane: four legs, a cross beam, a boom out over the water and a cabin behind. Local frame: u along the edge, v out to sea. */
function addCrane(b: PropBuilder, c: Crane, colliders: Collider[]) {
  const au = { x: -c.nz, z: c.nx };
  const at = (u: number, v: number): [number, number] => [c.x + au.x * u + c.nx * v, c.z + au.z * u + c.nz * v];
  const box = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, hex: number) => {
    const p = [at(u0, v0), at(u1, v1)];
    b.box(Math.min(p[0][0], p[1][0]), Math.max(p[0][0], p[1][0]), y0, y1, Math.min(p[0][1], p[1][1]), Math.max(p[0][1], p[1][1]), hex);
  };
  const YELLOW = 0xe8b21d;
  for (const [u, v] of [[-4, -2.5], [4, -2.5], [-4, 2.5], [4, 2.5]]) {
    box(u - 0.6, u + 0.6, v - 0.6, v + 0.6, 0, 14, YELLOW);
    const p = [at(u - 0.8, v - 0.8), at(u + 0.8, v + 0.8)];
    colliders.push({ minX: Math.min(p[0][0], p[1][0]), maxX: Math.max(p[0][0], p[1][0]), minZ: Math.min(p[0][1], p[1][1]), maxZ: Math.max(p[0][1], p[1][1]) });
  }
  box(-5, 5, -3.5, 3.5, 14, 16, 0xd9a21a); // cross beam
  box(-0.7, 0.7, -3, 22, 15, 16.6, YELLOW); // boom
  box(-1.6, 1.6, -6, -3, 14.5, 17.5, 0x555a61); // cabin (counterweight)
  box(-0.15, 0.15, 20, 20.3, 8, 15, 0x333a40); // the hoist rope
}

export function createIslandPortBase(colliders: Collider[]): IslandPortBase {
  const group = new THREE.Group();
  group.name = 'PortBase';
  const geos: THREE.BufferGeometry[] = [];
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mine: Collider[] = [];
  const landmarks: IslandPortBase['landmarks'] = [];
  const add = (b: PropBuilder, name: string) => {
    if (b.triangles === 0) return;
    const g = b.build();
    geos.push(g);
    const m = new THREE.Mesh(g, material);
    m.name = name;
    group.add(m);
  };

  const yards = portYards();
  if (yards.length) {
    const cont = new PropBuilder();
    const cranes = new PropBuilder();
    for (const y of yards) {
      for (const c of y.containers) cont.box(c.x0, c.x1, 0, c.h, c.z0, c.z1, c.colour);
      for (const r of y.runs) mine.push(asCollider(r));
      if (y.crane) addCrane(cranes, y.crane, mine);
    }
    add(cont, 'port containers');
    add(cranes, 'port cranes');
    const [px, pz] = lotCentre(yards[0].lot);
    landmarks.push({ id: 'port', label: 'Port', x: px, z: pz, icon: '\u2693' });
  }

  const base = baseLayout();
  if (base) {
    const bp = new PropBuilder();
    for (const w of base.walls) {
      bp.box(w.x0, w.x1, 0, w.h, w.z0, w.z1, w.colour);
      mine.push(asCollider(w));
    }
    for (const b of base.buildings) {
      bp.box(b.x0, b.x1, 0, b.h, b.z0, b.z1, b.colour);
      mine.push(asCollider(b));
    }
    // the two gate posts (red), on the line of the fence
    const f = base.fence;
    const t = FENCE_THICK;
    for (const a of [base.gate.a, base.gate.b]) {
      if (base.gate.side === 'n') bp.box(a - 0.4, a + 0.4, 0, 3.2, f.z0 - 0.2, f.z0 + t + 0.2, 0xd23a32);
      else if (base.gate.side === 's') bp.box(a - 0.4, a + 0.4, 0, 3.2, f.z1 - t - 0.2, f.z1 + 0.2, 0xd23a32);
      else if (base.gate.side === 'w') bp.box(f.x0 - 0.2, f.x0 + t + 0.2, 0, 3.2, a - 0.4, a + 0.4, 0xd23a32);
      else bp.box(f.x1 - t - 0.2, f.x1 + 0.2, 0, 3.2, a - 0.4, a + 0.4, 0xd23a32);
    }
    add(bp, 'military base');
    const [bx, bz] = lotCentre(base.lot);
    landmarks.push({ id: 'base', label: 'Military Base', x: bx, z: bz, icon: '\u{1F6E1}' });
  }
  colliders.push(...mine);

  return {
    group,
    landmarks,
    colliderCount: () => mine.length,
    dispose() {
      for (const c of mine) {
        const i = colliders.indexOf(c);
        if (i >= 0) colliders.splice(i, 1);
      }
      geos.forEach((g) => g.dispose());
      material.dispose();
    },
  };
}
