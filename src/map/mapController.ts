/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WORLD } from '../world';
import { clampView, fitView, mapScale, mapToWorld, worldToMap, type MapView } from '../world/mapCoords';

/**
 * THE MAP'S CONTROLS (session S10): pan, zoom (wheel and pinch), the limits, and the waypoint. All pure functions on `MapView` (src/world/mapCoords.ts),
 * so the React screen (WorldMap.tsx) only forwards pointer events and the tests can run it without a browser.
 */

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 8;

/** The view that shows the whole island in a `width` x `height` box. */
export function initialView(width: number, height: number): MapView {
  return fitView(width, height);
}

/** The view limits: the centre stays within 120 m of the island rectangle and the zoom within ZOOM_MIN .. ZOOM_MAX. */
export function limitView(v: MapView): MapView {
  return clampView({ ...v, zoom: Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, v.zoom)) });
}

/** Drags the map by (dx, dy) screen pixels: the point under the finger stays under it. */
export function panBy(v: MapView, dx: number, dy: number): MapView {
  const [cx, cz] = mapToWorld(v.width / 2 - dx, v.height / 2 - dy, v);
  return limitView({ ...v, centreX: cx, centreZ: cz });
}

/** Zooms by `factor` keeping the world point under (mx, my) where it is (the mouse wheel and the pinch centre). */
export function zoomAt(v: MapView, mx: number, my: number, factor: number): MapView {
  const zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, v.zoom * factor));
  if (zoom === v.zoom) return limitView(v);
  const [wx, wz] = mapToWorld(mx, my, v);
  const next: MapView = { ...v, zoom };
  // after the zoom the world point (wx, wz) would be somewhere else; move the centre so it is back under (mx, my)
  const [bx, by] = worldToMap(wx, wz, next);
  return panBy(next, mx - bx, my - by);
}

/** A pinch from two finger positions to two others: zoom by the change of distance, pan by the move of the middle. */
export function pinch(v: MapView, from: [[number, number], [number, number]], to: [[number, number], [number, number]]): MapView {
  const d0 = Math.hypot(from[0][0] - from[1][0], from[0][1] - from[1][1]) || 1;
  const d1 = Math.hypot(to[0][0] - to[1][0], to[0][1] - to[1][1]) || 1;
  const m0: [number, number] = [(from[0][0] + from[1][0]) / 2, (from[0][1] + from[1][1]) / 2];
  const m1: [number, number] = [(to[0][0] + to[1][0]) / 2, (to[0][1] + to[1][1]) / 2];
  return panBy(zoomAt(v, m0[0], m0[1], d1 / d0), m1[0] - m0[0], m1[1] - m0[1]);
}

/** Centres the view on a world point (the "find me" button), optionally at a zoom. */
export function centreOn(v: MapView, x: number, z: number, zoom = v.zoom): MapView {
  return limitView({ ...v, centreX: x, centreZ: z, zoom });
}

/** The view must keep a picture of this many pixels per world pixel at most: tells how sharp the offscreen picture is (1 = exact). */
export function pictureScale(v: MapView, pictureWidth: number): number {
  return mapScale(v) / (pictureWidth / WORLD.width);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The waypoint: one point the player sets on the map. The minimap shows it and the world draws a beam over it (IslandBuilder.ts).
// ---------------------------------------------------------------------------------------------------------------------------------

export interface Waypoint {
  x: number;
  z: number;
}

let waypoint: Waypoint | null = null;
const listeners = new Set<(w: Waypoint | null) => void>();

export const getWaypoint = (): Waypoint | null => waypoint;

export function setWaypoint(w: Waypoint | null) {
  waypoint = w ? { x: w.x, z: w.z } : null;
  listeners.forEach((fn) => fn(waypoint));
}

export function subscribeWaypoint(fn: (w: Waypoint | null) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** How near (m) the hero must come for the waypoint to count as reached. */
export const WAYPOINT_REACHED = 10;

/**
 * The tap on the map: sets the waypoint at the tapped place, or removes it when the tap is on the waypoint itself (within `radiusM` metres).
 * Returns the new waypoint (null = removed). A tap outside the island rectangle does nothing.
 */
export function toggleWaypoint(current: Waypoint | null, x: number, z: number, radiusM = 14): Waypoint | null {
  if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return current;
  if (current && Math.hypot(current.x - x, current.z - z) <= radiusM) return null;
  return { x, z };
}

/** A scale bar for the view: a round number of metres (1, 2 or 5 x 10^n) and how many pixels it is long (at most `maxPx`). */
export function scaleBar(v: MapView, maxPx = 120): { metres: number; pixels: number } {
  const s = mapScale(v);
  const raw = maxPx / s;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  let metres = pow;
  for (const m of [1, 2, 5]) if (m * pow <= raw) metres = m * pow;
  return { metres, pixels: metres * s };
}
