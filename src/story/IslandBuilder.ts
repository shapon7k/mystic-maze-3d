/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { START, WORLD, RIVER_AXIS, RIVER_HALF_WIDTH, LAKE, coastField, blockedByWater, deckHeightAt, lotOfSite, lotCentre } from '../world';
import { buildBridges } from './IslandBridges';
import type { Village } from './VillageBuilder';
import { buildGroundCell, cellOf, groundHeight, landPolygons } from './islandGround';
import { createSea } from './seaPlane';
import { createVehicle } from './CityModels';
import { buildRoadGraph, roadsInCell } from '../world/roadGraph';
import { buildRoadCell, disposeRoadCell, roadLampSites, type RoadSource } from './IslandRoads';
import { getCarChoice } from './profile';
import { ISLAND_CAR } from './islandPlan';
import { createIslandBuildings, ISLAND_CURB } from './IslandBuildings';
import { islandBuildingRects } from './islandBuildingPlan';
import { specialRects } from './islandSpecialParts';
import { createWaypointBeam } from './IslandWaypoint';
import { createIslandTraffic } from './IslandTraffic';
import { createIslandLife } from './IslandLife';
import { createIslandNature } from './IslandNature';
import { createIslandPortBase } from './IslandPortBase';
import { createIslandAirport } from './IslandAirport';
import { hillHeight, MOUNTAIN_BLOCK } from '../world/terrain';

/**
 * THE ISLAND (session S2 of Docs/city-map-plan.md): a `Village` for the new 1600 x 1120 m island (src/world/), used when an episode says
 * `world: 'island'` (the flag `?world=island`, see src/world/flag.ts). Ground coloured by district, the sea all around, a coast the hero and
 * the cars cannot cross, the roads and bridges (S3/S4), the kit buildings on the lots and the four service places (S8), since S5 the TRAFFIC
 * (14 cars on the road graph, islandTrafficSim.ts) and a few CITIZENS (6 people on the sidewalks, islandLifeSim.ts), and since S9 the NATURE: the
 * hills of the Mountains district (islandGround.ts), the forest (instanced trees per cell), the set pieces (radio tower, lighthouse, beach, buoys:
 * IslandNature.ts) and the port yards (containers, cranes) and the military base (fence, gate, three buildings: IslandPortBase.ts). The old city's
 * fixed places (corner cash, Courier Depot) are off (`cityLayout: false`); the Downtown Circuit street race lies on the new Downtown avenues and is on.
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

/**
 * The road graph in the island's cell numbers: the graph's cell (i, j) starts at x = 40 i, z = 40 j; the island's cell (cx, cz) starts at
 * (minX + 40 cx, minZ + 40 cz), so the two differ by the whole number minX / 40 = -20 (x) and minZ / 40 = -14 (z).
 */
export const ROAD_SOURCE: RoadSource = {
  roadsInCell: (cx, cz) => roadsInCell(cx + WORLD.minX / WORLD.cell, cz + WORLD.minZ / WORLD.cell),
};

/** The island's map markers of the hand-built places (the four service places are marked too; the Downtown Circuit marker comes from OpenWorld). */
const SPECIAL_LANDMARKS = [
  { id: 'school', label: 'School', site: 'school', icon: '\u{1F3EB}' },
  { id: 'helipad', label: 'Helipad', site: 'helipad', icon: '\u{1F681}' },
  { id: 'hospital', label: 'Hospital', site: 'hospital', icon: '\u{1F3E5}' },
  { id: 'police', label: 'Police Station', site: 'police', icon: '\u{1F693}' },
  { id: 'clothes', label: 'Clothing Store', site: 'clothes', icon: '\u{1F455}' },
  { id: 'safehouse', label: 'Safe House', site: 'safehouse', icon: '\u{1F3E0}' },
].flatMap((l) => {
  const lot = lotOfSite(l.site);
  if (!lot) return [];
  const [x, z] = lotCentre(lot);
  return [{ id: l.id, label: l.label, x, z, icon: l.icon }];
});

export function buildIsland(): Village {
  const field = coastField();
  const group = new THREE.Group();
  group.name = 'Island';
  const groundGroup = new THREE.Group();
  groundGroup.name = 'Ground';
  group.add(groundGroup);
  const roadGroup = new THREE.Group(); // the road meshes (S4), one per cell
  roadGroup.name = 'Roads';
  group.add(roadGroup);
  const bridges = buildBridges(); // the bridges stay built (5 meshes); their rails are wall colliders
  group.add(bridges.group);
  const buildings = createIslandBuildings(bridges.colliders); // S8: kit buildings on the lots + the four service places (colliders join the bridge ones)
  group.add(buildings.group);
  group.add(buildings.specials.group); // S8: School, House, Park, Plaza, Tower, Shop, Helipad (a direct child: findHouseAt looks at the grandchildren)
  const nature = createIslandNature(bridges.colliders); // S9: trees per cell, radio tower, lighthouse, beach props, buoys (their colliders join the others)
  group.add(nature.group);
  const portBase = createIslandPortBase(bridges.colliders); // S9: the port yards (containers, cranes) and the military base (fence, gate, buildings)
  group.add(portBase.group);
  const airport = createIslandAirport(bridges.colliders); // S9: the Airport on its lot (model, colliders, the parked propeller plane)
  group.add(airport.group);
  const roadMeshes = new Map<string, THREE.Mesh>();
  const lampSites = new Map<string, [number, number][]>();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const sea = createSea();
  group.add(sea.group);

  /** Ground height at (x, z): the bridge deck on a bridge, else the ground (the beach slopes into the sea, the Mountains district rises). */
  const groundAt = (x: number, z: number): number => {
    const step = buildings.specials.floorAt(x, z); // a house step or floor (S8)
    if (step !== null) return ISLAND_CURB + step;
    const deck = deckHeightAt(x, z);
    return deck !== null ? deck : groundHeight(x, z, field.at(x, z));
  };
  // S5: the citizens, then the traffic (a carjack frightens the people near it)
  const life = createIslandLife({ heightAt: groundAt });
  group.add(life.group);
  const traffic = createIslandTraffic({ heightAt: groundAt, onJack: (x, z) => life.scareNear(x, z) });
  group.add(traffic.group);
  const waypoint = createWaypointBeam(groundAt); // S10: the red beam over the waypoint set on the full map
  group.add(waypoint.group);

  const cells = new Map<string, THREE.Mesh | null>();
  let fx: number = START.x;
  let fz: number = START.z;

  /** The coast test everything uses: true when (x, z) is in the sea or closer than COAST_MARGIN to the shore, or off the world. */
  const blockedAt = (x: number, z: number): boolean => {
    if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return true;
    if (field.at(x, z) < COAST_MARGIN) return true;
    if (hillHeight(x, z) > MOUNTAIN_BLOCK) return true; // S9: the steep mountain (roads, the pass and the lots stay at 0 and open)
    return blockedByWater(x, z); // the river and the lake (a bridge deck is fine)
  };

  const focus = (x: number, z: number) => {
    fx = x;
    fz = z;
    buildings.specials.setHero(x, z);
    traffic.focus(x, z);
    life.focus(x, z);
    waypoint.focus(x, z);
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
      const roads = buildRoadCell(w.cx, w.cz, ROAD_SOURCE);
      if (roads) {
        roadGroup.add(roads);
        roadMeshes.set(w.key, roads);
      }
      const lamps = roadLampSites(w.cx, w.cz, ROAD_SOURCE);
      if (lamps.length) lampSites.set(w.key, lamps);
      buildings.buildCell(w.cx, w.cz);
      nature.buildCell(w.cx, w.cz);
    }
    // free the far cells
    for (const [key, mesh] of cells) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - hx) <= ISLAND_VIEW + 1 && Math.abs(cz - hz) <= ISLAND_VIEW + 1) continue;
      if (mesh) {
        groundGroup.remove(mesh);
        mesh.geometry.dispose();
      }
      buildings.freeCell(cx, cz);
      nature.freeCell(cx, cz);
      disposeRoadCell(roadMeshes.get(key));
      roadMeshes.delete(key);
      lampSites.delete(key);
      cells.delete(key);
    }
    nature.focus(x, z); // the trunk colliders of the trees around the hero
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
    colliders: bridges.colliders,
    bounds: WORLD.maxX,
    props: { garageCar: own, heli: buildings.specials.heli, plane: airport.plane },
    airport: { x: airport.centre[0], z: airport.centre[1] },
    cityLayout: false,
    heightAt: groundAt,
    blockedAt,
    // S5: traffic and citizens on the road graph
    traffic: () => traffic.cars(),
    jackCar: (i: number) => traffic.jack(i),
    movers: () => traffic.movers(),
    peds: () => life.peds(),
    hitPed: (i: number) => life.hit(i),
    setRain: (r: number) => life.setRain(r),
    setQuietZone: (rect) => traffic.setQuiet(rect),
    map: { roads: [], buildings: [...islandBuildingRects(), ...specialRects(), ...buildings.places.rects, ...airport.rects], land: polygons, roadEdges: buildRoadGraph().edges, water: { rivers: [{ points: RIVER_AXIS, width: RIVER_HALF_WIDTH * 2 }], lakes: [{ x: LAKE.x, z: LAKE.z, r: LAKE.radius }] } },
    lamps: (x: number, z: number, r: number) => {
      const out: [number, number][] = [];
      lampSites.forEach((list) => list.forEach((l) => Math.hypot(l[0] - x, l[1] - z) <= r && out.push(l)));
      return out;
    },
    landmarks: [...SPECIAL_LANDMARKS, ...nature.landmarks, ...portBase.landmarks, ...airport.landmarks],
    set sfx(fn: ((name: string, volume?: number) => void) | undefined) {
      buildings.specials.setSfx(fn);
    },
    focus,
    update(t: number) {
      sea.follow(fx, fz, t);
      buildings.update(t);
      nature.update(t);
      life.update(t);
      traffic.update(t);
      waypoint.update(t);
    },
    dispose() {
      cells.forEach((m) => m?.geometry.dispose());
      roadMeshes.forEach((m) => m.geometry.dispose());
      roadMeshes.clear();
      lampSites.clear();
      cells.clear();
      material.dispose();
      sea.dispose();
      buildings.dispose();
      nature.dispose();
      portBase.dispose();
      airport.dispose();
      bridges.dispose();
      traffic.dispose();
      life.dispose();
      waypoint.dispose();
      parts.geometries.forEach((g) => g.dispose());
      parts.materials.forEach((m) => m.dispose());
    },
  };
}
