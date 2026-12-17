/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { START, WORLD, coastField } from '../world';
import type { Village } from './VillageBuilder';
import { buildGroundCell, cellOf, heightFromCoast, landPolygons } from './islandGround';
import { createSea } from './seaPlane';
import { createVehicle } from './CityModels';
import { getCarChoice } from './profile';
import { ISLAND_CAR } from './islandPlan';

/**
 * THE ISLAND (session S2 of Docs/city-map-plan.md): a `Village` for the new 1600 x 1120 m island (src/world/), used when an episode says
 * `world: 'island'` (the flag `?world=island`, see src/world/flag.ts). For now it has only the SURFACE: flat ground coloured by district, the sea
 * all around, a coast the hero and the cars cannot cross, and one parked car at the start. Roads (S3/S4), buildings (S5/S6), people, cars and
 * the real places come in the next sessions; the old city's fixed places (corner cash, Courier Depot, race track) are off (`cityLayout: false`).
 *
 * Streaming: the ground is built in 40 m cells in a 7 x 7 square around the hero (at most 2 new cells a frame after the first call) and freed
 * when he moves away, like CityBuilder does. A cell that is only open deep sea is not built at all.
 */

/** Cells (each side) around the hero that stay built: 3 = a 7 x 7 square, 280 m. */
export const ISLAND_VIEW = 3;
/** The hero and the cars stay this far (metres) from the shore line: the sea is not walkable and not driveable. */
export const COAST_MARGIN = 1.2;
/** New ground cells built per `focus` call after the first one. */
const CELLS_PER_FRAME = 2;

export function buildIsland(): Village {
  const field = coastField();
  const group = new THREE.Group();
  group.name = 'Island';
  const groundGroup = new THREE.Group();
  group.add(groundGroup);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const sea = createSea();
  group.add(sea.group);

  const cells = new Map<string, THREE.Mesh | null>();
  let fx: number = START.x;
  let fz: number = START.z;

  /** The coast test everything uses: true when (x, z) is in the sea or closer than COAST_MARGIN to the shore, or off the world. */
  const blockedAt = (x: number, z: number): boolean => {
    if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return true;
    return field.at(x, z) < COAST_MARGIN;
  };

  const focus = (x: number, z: number) => {
    fx = x;
    fz = z;
    const [hx, hz] = cellOf(x, z);
    const want: { key: string; cx: number; cz: number; d: number }[] = [];
    for (let cz = hz - ISLAND_VIEW; cz <= hz + ISLAND_VIEW; cz++) {
      for (let cx = hx - ISLAND_VIEW; cx <= hx + ISLAND_VIEW; cx++) {
        if (cx < 0 || cz < 0 || cx >= WORLD.cellsX || cz >= WORLD.cellsZ) continue;
        const key = `${cx},${cz}`;
        if (cells.has(key)) continue;
        want.push({ key, cx, cz, d: Math.hypot(cx - hx, cz - hz) });
      }
    }
    want.sort((a, b) => a.d - b.d);
    const first = cells.size === 0;
    for (const w of want.slice(0, first ? want.length : CELLS_PER_FRAME)) {
      const mesh = buildGroundCell(w.cx, w.cz, material);
      cells.set(w.key, mesh);
      if (mesh) groundGroup.add(mesh);
    }
    // free the far cells
    for (const [key, mesh] of cells) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - hx) <= ISLAND_VIEW + 1 && Math.abs(cz - hz) <= ISLAND_VIEW + 1) continue;
      if (mesh) {
        groundGroup.remove(mesh);
        mesh.geometry.dispose();
      }
      cells.delete(key);
    }
  };

  // the player's car, parked next to the start (the `roam` beat takes over from it; the Lobby's car choice paints it)
  const choice = getCarChoice();
  const parts = createVehicle(choice.color, choice.style);
  const own = parts.group;
  own.userData.carStyle = choice.style;
  own.userData.carColor = choice.color;
  own.position.set(ISLAND_CAR.at[0], 0, ISLAND_CAR.at[1]);
  own.rotation.y = ISLAND_CAR.yaw;
  group.add(own);

  focus(START.x, START.z);
  sea.follow(START.x, START.z, 0);

  const polygons = landPolygons();
  return {
    group,
    colliders: [],
    bounds: WORLD.maxX,
    props: { garageCar: own },
    cityLayout: false,
    heightAt: (x, z) => heightFromCoast(field.at(x, z)),
    blockedAt,
    map: { roads: [], buildings: [], land: polygons },
    landmarks: [],
    focus,
    update(t: number) {
      sea.follow(fx, fz, t);
    },
    dispose() {
      cells.forEach((m) => m?.geometry.dispose());
      cells.clear();
      material.dispose();
      sea.dispose();
      parts.geometries.forEach((g) => g.dispose());
      parts.materials.forEach((m) => m.dispose());
    },
  };
}
