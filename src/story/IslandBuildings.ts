/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { lotsInCell } from '../world';
import { kitChunkGeometry, kitColliders, loadKitModels, type KitPlacement } from './KitCity';
import { ISLAND_KIT_KEYS, planLot } from './islandBuildingPlan';
import { buildPlaces, type PlacesBuild } from './PlacesBuilder';
import { createIslandSpecials, type IslandSpecials } from './IslandSpecials';
import type { AabbCollider } from './VillageBuilder';

/**
 * THE BUILDINGS OF THE ISLAND (session S8 of Docs/city-map-plan.md): the kit buildings on the lots (S7), streamed in the same 40 m cells as the
 * ground and the roads (`buildCell` / `freeCell`), plus the four service places (hospital, police, clothing store, safe house), which are always
 * built at their old coordinates (they lie on island roads, see the S8 Handoff). Which building stands on which lot: islandBuildingPlan.ts (pure).
 *
 * A cell's buildings are ONE merged mesh; its colliders are added to the village's shared `colliders` array and taken out again when the cell is
 * freed. The kit models load in the background: until they are there the colliders already exist (so nothing can walk through a building) and the
 * meshes are added the moment the models arrive (the same way CityBuilder does it).
 */

/** The height of the island's ground plane for buildings and place rings (the ground is flat inland). */
export const ISLAND_CURB = 0.05;

export interface IslandBuildings {
  group: THREE.Group;
  /** The four service places (always built). */
  places: PlacesBuild;
  /** School, House, Park, Plaza, Tower, Shop, Helipad (IslandSpecials.ts). Its `group` is NOT in `group`: the caller adds it to the village group itself (findHouseAt looks at the grandchildren of that group). */
  specials: IslandSpecials;
  /** Builds the buildings of the island cell (cx, cz) (does nothing twice). */
  buildCell(cx: number, cz: number): void;
  freeCell(cx: number, cz: number): void;
  /** Number of cells that have their buildings now. */
  builtCells(): number;
  update(t: number): void;
  dispose(): void;
}

interface Built {
  plan: KitPlacement[];
  colliders: AabbCollider[];
  mesh: THREE.Mesh | null;
}

export function createIslandBuildings(colliders: AabbCollider[]): IslandBuildings {
  const group = new THREE.Group();
  group.name = 'IslandBuildings';
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const places = buildPlaces(ISLAND_CURB);
  group.add(places.group);
  colliders.push(...places.colliders);
  const specials = createIslandSpecials(colliders, ISLAND_CURB);
  const cells = new Map<string, Built>();
  let loaded = false;
  let disposed = false;

  const addMesh = (b: Built) => {
    if (b.mesh || !b.plan.length) return;
    const g = kitChunkGeometry(b.plan, ISLAND_CURB);
    if (!g) return;
    b.mesh = new THREE.Mesh(g, material);
    group.add(b.mesh);
  };
  const dropMesh = (b: Built) => {
    if (!b.mesh) return;
    group.remove(b.mesh);
    b.mesh.geometry.dispose();
    b.mesh = null;
  };

  void loadKitModels([...ISLAND_KIT_KEYS]).then(() => {
    if (disposed) return;
    loaded = true;
    cells.forEach(addMesh);
  });

  return {
    group,
    places,
    specials,
    buildCell(cx, cz) {
      const key = `${cx},${cz}`;
      if (cells.has(key)) return;
      specials.buildCell(cx, cz);
      const plan: KitPlacement[] = [];
      for (const lot of lotsInCell(cx, cz)) plan.push(...planLot(lot));
      const b: Built = { plan, colliders: kitColliders(plan), mesh: null };
      colliders.push(...b.colliders);
      cells.set(key, b);
      if (loaded) addMesh(b);
    },
    freeCell(cx, cz) {
      specials.freeCell(cx, cz);
      const key = `${cx},${cz}`;
      const b = cells.get(key);
      if (!b) return;
      for (const c of b.colliders) {
        const i = colliders.indexOf(c);
        if (i >= 0) colliders.splice(i, 1);
      }
      dropMesh(b);
      cells.delete(key);
    },
    builtCells: () => cells.size,
    update(t) {
      places.update(t);
      specials.update(t);
    },
    dispose() {
      disposed = true;
      specials.dispose();
      cells.forEach((b) => {
        for (const c of b.colliders) {
          const i = colliders.indexOf(c);
          if (i >= 0) colliders.splice(i, 1);
        }
        dropMesh(b);
      });
      cells.clear();
      for (const c of places.colliders) {
        const i = colliders.indexOf(c);
        if (i >= 0) colliders.splice(i, 1);
      }
      places.dispose();
      material.dispose();
    },
  };
}
