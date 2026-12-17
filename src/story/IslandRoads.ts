/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { RoadEdge } from '../world/worldPlan';
import { roadCellData, roadLamps, type RoadMeshData } from './islandRoadGeometry';

/**
 * The 3D side of the island roads (S4 of Docs/city-map-plan.md): one merged THREE.Mesh per streaming cell, so a cell costs ONE draw call whatever
 * the number of roads in it. The triangles come from the pure `islandRoadGeometry.ts`.
 *
 * How the island builder (S2, `IslandBuilder.ts`) uses it, when a cell is built / freed:
 *
 *     const roads = buildRoadCell(cx, cz, graph);   // graph = S3's road graph (anything with roadsInCell)
 *     if (roads) cellGroup.add(roads);
 *     ...
 *     disposeRoadCell(roads);                       // when the cell is freed
 *     const lamps = roadLampSites(cx, cz, graph);   // [x, z] for `village.lamps`
 */

/** What S3's road graph offers (`roadsInCell` of src/world/roadGraph.ts). */
export interface RoadSource {
  roadsInCell(cx: number, cz: number): readonly RoadEdge[];
}

/**
 * One material for every cell: flat vertex colours, lit by the scene lights. The small polygon offset keeps the road in front of the ground at a
 * distance (the road is only ROAD_Y = 2 cm above it, which a 24-bit depth buffer cannot always tell apart far away).
 */
export const ROAD_MATERIAL = new THREE.MeshLambertMaterial({
  vertexColors: true,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});

/** The geometry of a cell's road data (sRGB colours are converted to the renderer's colour space). */
export function roadGeometry(data: RoadMeshData): THREE.BufferGeometry {
  const n = data.positions.length / 3;
  const colors = new Float32Array(n * 3);
  const normals = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.setRGB(data.colors[i * 3], data.colors[i * 3 + 1], data.colors[i * 3 + 2], THREE.SRGBColorSpace);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    normals[i * 3 + 1] = 1; // every face of a road points up
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(data.indices);
  return geo;
}

/** The merged road mesh of cell (cx, cz), or null when no road is in it. Positions are world coordinates (the mesh sits at the origin). */
export function buildRoadCell(cx: number, cz: number, source: RoadSource): THREE.Mesh | null {
  const data = roadCellData(cx, cz, source.roadsInCell(cx, cz));
  if (data.indices.length === 0) return null;
  const mesh = new THREE.Mesh(roadGeometry(data), ROAD_MATERIAL);
  mesh.name = `roads_${cx}_${cz}`;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

/** Frees the geometry of a cell's road mesh (the material is shared and stays). Safe to call with null. */
export function disposeRoadCell(mesh: THREE.Mesh | null | undefined) {
  if (!mesh) return;
  mesh.removeFromParent();
  mesh.geometry.dispose();
}

/** Where the street lamps of cell (cx, cz) stand: `[x, z]` beside the avenues and highways. */
export function roadLampSites(cx: number, cz: number, source: RoadSource): [number, number][] {
  return roadLamps(cx, cz, source.roadsInCell(cx, cz));
}
