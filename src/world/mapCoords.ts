/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WORLD } from './worldPlan';

/**
 * World metres <-> map pixels (pure). North is -z, so on the map z grows DOWN (as in the reference picture). The same view object serves the
 * small minimap and the full-screen 2D map: `zoom` 1 shows the whole island fitted in the box, `centre` is the world point in the middle of the
 * box, `rotation` (radians) turns the map clockwise on the screen (0 = north up; a rotating minimap uses minus the hero's heading).
 */

export interface MapView {
  /** The box in pixels. */
  width: number;
  height: number;
  zoom: number;
  /** The world point in the middle of the box. */
  centreX: number;
  centreZ: number;
  rotation: number;
}

/** A view that shows the whole island in a box (zoom 1, centred on the island, north up). */
export function fitView(width: number, height: number): MapView {
  return { width, height, zoom: 1, centreX: (WORLD.minX + WORLD.maxX) / 2, centreZ: (WORLD.minZ + WORLD.maxZ) / 2, rotation: 0 };
}

/** Pixels per metre of a view. */
export function mapScale(v: MapView): number {
  return Math.min(v.width / WORLD.width, v.height / WORLD.depth) * v.zoom;
}

export function worldToMap(x: number, z: number, v: MapView): [number, number] {
  const s = mapScale(v);
  const dx = x - v.centreX;
  const dz = z - v.centreZ;
  const c = Math.cos(v.rotation);
  const n = Math.sin(v.rotation);
  return [v.width / 2 + (dx * c - dz * n) * s, v.height / 2 + (dx * n + dz * c) * s];
}

export function mapToWorld(mx: number, my: number, v: MapView): [number, number] {
  const s = mapScale(v);
  const rx = (mx - v.width / 2) / s;
  const rz = (my - v.height / 2) / s;
  const c = Math.cos(v.rotation);
  const n = Math.sin(v.rotation);
  return [v.centreX + rx * c + rz * n, v.centreZ - rx * n + rz * c];
}

/** The simple full-world case: 0..1 across the island (u to the east, v to the south). */
export function worldToUnit(x: number, z: number): [number, number] {
  return [(x - WORLD.minX) / WORLD.width, (z - WORLD.minZ) / WORLD.depth];
}

export function unitToWorld(u: number, v: number): [number, number] {
  return [WORLD.minX + u * WORLD.width, WORLD.minZ + v * WORLD.depth];
}

/** Keeps the view centre inside the island (a pan limit), with `slack` metres of sea allowed. */
export function clampView(v: MapView, slack = 120): MapView {
  return {
    ...v,
    centreX: Math.max(WORLD.minX - slack, Math.min(WORLD.maxX + slack, v.centreX)),
    centreZ: Math.max(WORLD.minZ - slack, Math.min(WORLD.maxZ + slack, v.centreZ)),
    zoom: Math.max(0.5, Math.min(12, v.zoom)),
  };
}
