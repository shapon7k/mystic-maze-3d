/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { lotCentre } from '../world';
import { PropBuilder } from './islandProps';
import { baseLayout, portYards, type Box, type Crane } from './islandPortBase';

/**
 * THE PORT YARDS AND THE MILITARY BASE, drawn (session S9): what islandPortBase.ts lists, as three merged meshes (the containers, the cranes, the base)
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
  box(-1.6, 1.6, -6, -3, 14.5, 17.5, 0x555a61); // cabin
  box(-0.3, 0.3, 20, 22, 11, 15, 0x333;
}
