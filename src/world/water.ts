/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LAKE_HINT, RIVER_AXIS, RIVER_HALF_WIDTH } from './roadLayout';
import { buildRoadGraph } from './roadGraph';
import { ROAD_WIDTH, type RoadClass, type WaterBody } from './worldPlan';

/**
 * River, lake and bridges as pure data (session S6 of Docs/city-map-plan.md; no three.js). Water is a hollow in the ground: the bed is up to
 * 2.5 m (river) / 3 m (lake) below the ground and the water surface sits at `WATER_LEVEL` (-0.5, the same level as the shallows of the sea), so
 * the shore line is where the bed crosses -0.5. Nobody can walk or drive into it (`blockedByWater`) except on a bridge deck (`deckHeightAt`).
 *
 * Bridges come from the road graph (S3): every edge with `bridge`. A deck is a straight ramp up over `rampLength`, level in the middle, a ramp
 * down; the deck is `height` above the ground in the middle and exactly 0 at both ends, so it joins the road without a step.
 */

/** Height of the water surface (m): the sea's shallow plane, which also covers the river and the lake. */
export const WATER_LEVEL = -0.5;
/** Greatest depth of the river bed and of the lake bed below the ground (m). */
export const RIVER_DEPTH = 2.5;
export const LAKE_DEPTH = 3;
/** The river bank: the bed rises from the shore line (0.5 m below the ground) to the ground over this many metres. */
export const BANK_WIDTH = 6;
/** Walking and driving stay this far (m) from the shore of the river and the lake (the same margin as the sea coast). */
export const WATER_MARGIN = 1.2;
/** The lake is a circle (the plan's hint); its water edge is at this radius. */
export const LAKE = { x: LAKE_HINT.x, z: LAKE_HINT.z, radius: LAKE_HINT.radius } as const;

/** Rails on a deck: 0.3 m thick, 1 m high, their inner face 0.25 m outside the road edge. */
export const RAIL_GAP = 0.25;
export const RAIL_THICK = 0.3;
export const RAIL_HEIGHT = 1;
/** The slab of a deck sticks out past the road edge by this much (under the rails), is this thick (m). */
export const DECK_EDGE = 0.6;
export const DECK_THICK = 0.9;

/** Shortest distance from (x, z) to the river axis (m). */
export function riverDistance(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < RIVER_AXIS.length - 1; i++) {
    const [ax, az] = RIVER_AXIS[i];
    const [bx, bz] = RIVER_AXIS[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best) best = d;
  }
  return best;
}

/** Distance from (x, z) to the middle of the lake (m). */
export function lakeDistance(x: number, z: number): number {
  return Math.hypot(x - LAKE.x, z - LAKE.z);
}

/**
 * How far the ground is hollowed out at (x, z), in metres below the ground (0 = nothing). The river bed is 2.5 m deep in the middle (6 m
 * either side of the axis), 0.5 m at the shore (10 m from the axis) and runs out to 0 over the bank; the lake is the same with a 3 m bed.
 */
export function waterBedDepth(x: number, z: number): number {
  let depth = 0;
  const rd = riverDistance(x, z);
  if (rd < RIVER_HALF_WIDTH + BANK_WIDTH) {
    const inner = RIVER_HALF_WIDTH - 4;
    if (rd <= inner) depth = RIVER_DEPTH;
    else if (rd <= RIVER_HALF_WIDTH) depth = RIVER_DEPTH + ((0.5 - RIVER_DEPTH) * (rd - inner)) / 4;
    else depth = (0.5 * (RIVER_HALF_WIDTH + BANK_WIDTH - rd)) / BANK_WIDTH;
  }
  const ld = lakeDistance(x, z);
  if (ld < LAKE.radius + BANK_WIDTH) {
    const inner = LAKE.radius - 6;
    let l: number;
    if (ld <= inner) l = LAKE_DEPTH;
    else if (ld <= LAKE.radius) l = LAKE_DEPTH + ((0.5 - LAKE_DEPTH) * (ld - inner)) / 6;
    else l = (0.5 * (LAKE.radius + BANK_WIDTH - ld)) / BANK_WIDTH;
    if (l > depth) depth = l;
  }
  return depth;
}

/** 'river' / 'lake' when (x, z) is in the water (the bed is at least 0.5 m below the ground), else null. */
export function waterAt(x: number, z: number): 'river' | 'lake' | null {
  if (riverDistance(x, z) <= RIVER_HALF_WIDTH) return 'river';
  if (lakeDistance(x, z) <= LAKE.radius) return 'lake';
  return null;
}

/** True when (x, z) is in the water or within WATER_MARGIN of the shore. Ignores bridges (see `blockedByWater`). */
export function nearWater(x: number, z: number): boolean {
  return riverDistance(x, z) < RIVER_HALF_WIDTH + WATER_MARGIN || lakeDistance(x, z) < LAKE.radius + WATER_MARGIN;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// bridges
// ---------------------------------------------------------------------------------------------------------------------------------

export interface BridgeSpan {
  /** The id of the bridge edge in the road graph. */
  id: number;
  cls: RoadClass;
  a: [number, number];
  b: [number, number];
  length: number;
  /** Unit vector from a to b. */
  dx: number;
  dz: number;
  /** Half the road width (m); the deck footprint is this plus RAIL_GAP wide on each side. */
  halfWidth: number;
  /** Height of the level part of the deck above the ground (m). */
  height: number;
  rampLength: number;
}

let spans: BridgeSpan[] | null = null;

/** Every bridge of the island (cached): from the bridge edges of the road graph. */
export function bridgeSpans(): readonly BridgeSpan[] {
  if (spans) return spans;
  spans = [];
  for (const e of buildRoadGraph().edges) {
    if (!e.bridge) continue;
    const a = e.points[0];
    const b = e.points[e.points.length - 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    spans.push({
      id: e.id,
      cls: e.cls,
      a: [a[0], a[1]],
      b: [b[0], b[1]],
      length,
      dx: (b[0] - a[0]) / length,
      dz: (b[1] - a[1]) / length,
      halfWidth: ROAD_WIDTH[e.cls] / 2,
      height: e.bridge.height,
      rampLength: e.bridge.rampLength,
    });
  }
  return spans;
}

/** Height of the deck above the ground at distance `s` along the bridge: 0 at both ends, `height` from `rampLength` in. */
export function deckProfile(span: BridgeSpan, s: number): number {
  const t = Math.min(s, span.length - s) / span.rampLength;
  return span.height * Math.max(0, Math.min(1, t));
}

/** Along-bridge and sideways distance of a point from a bridge (s from the `a` end; lateral positive to the right-hand side of a -> b). */
export function bridgeCoords(span: BridgeSpan, x: number, z: number): { s: number; lateral: number } {
  const px = x - span.a[0];
  const pz = z - span.a[1];
  return { s: px * span.dx + pz * span.dz, lateral: px * -span.dz + pz * span.dx };
}

/** The point at distance `s` along the bridge and `lateral` sideways (the inverse of `bridgeCoords`). */
export function bridgePoint(span: BridgeSpan, s: number, lateral: number): [number, number] {
  return [span.a[0] + span.dx * s - span.dz * lateral, span.a[1] + span.dz * s + span.dx * lateral];
}

/** The deck height above the ground at (x, z) when the point is on a bridge deck (inside the rails), else null. */
export function deckHeightAt(x: number, z: number): number | null {
  for (const sp of bridgeSpans()) {
    const { s, lateral } = bridgeCoords(sp, x, z);
    if (s < 0 || s > sp.length || Math.abs(lateral) > sp.halfWidth + RAIL_GAP) continue;
    return deckProfile(sp, s);
  }
  return null;
}

/** True when the hero or a car must not be at (x, z) because of water: in the river or the lake, unless on a bridge deck. */
export function blockedByWater(x: number, z: number): boolean {
  if (!nearWater(x, z)) return false;
  return deckHeightAt(x, z) === null;
}

/** The river and the lake as the shared `WaterBody` data (polygons in metres, `depth` below the ground) for the map and the lots. */
export function waterBodies(): WaterBody[] {
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const n = RIVER_AXIS.length;
  for (let i = 0; i < n; i++) {
    const p = RIVER_AXIS[Math.max(0, i - 1)];
    const q = RIVER_AXIS[Math.min(n - 1, i + 1)];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = -(q[1] - p[1]) / len;
    const nz = (q[0] - p[0]) / len;
    left.push([RIVER_AXIS[i][0] + nx * RIVER_HALF_WIDTH, RIVER_AXIS[i][1] + nz * RIVER_HALF_WIDTH]);
    right.push([RIVER_AXIS[i][0] - nx * RIVER_HALF_WIDTH, RIVER_AXIS[i][1] - nz * RIVER_HALF_WIDTH]);
  }
  const lake: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    lake.push([LAKE.x + Math.cos(a) * LAKE.radius, LAKE.z + Math.sin(a) * LAKE.radius]);
  }
  return [
    { id: 'river', kind: 'river', polygon: [...left, ...right.reverse()], depth: RIVER_DEPTH },
    { id: 'lake', kind: 'lake', polygon: lake, depth: LAKE_DEPTH },
  ];
}
