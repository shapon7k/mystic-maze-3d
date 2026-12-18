/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ROAD_WIDTH, type RoadClass, type RoadEdge } from '../world/worldPlan';

/**
 * Draws the island roads on a 2D canvas (the minimap, later the big map; S4 of Docs/city-map-plan.md). It only needs a few canvas calls
 * (`MapCtx`), so it works with a real CanvasRenderingContext2D and with a fake one in the tests. The size of a road follows its class and the
 * zoom (`view.scale` pixels per metre) and never gets thinner than a pixel or two, so a far-away ring road is still a visible line.
 */

/** The part of CanvasRenderingContext2D that is used here. */
export interface MapCtx {
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
}

export interface RoadMapView {
  /** World metres to canvas pixels. */
  toPx(x: number, z: number): [number, number];
  /** Pixels per metre (zoom). */
  scale: number;
  /** Optional: the world rectangle that is on screen; edges completely outside it are not drawn. */
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export const MAP_ROAD_STYLE: Record<RoadClass, { color: string; minPx: number }> = {
  service: { color: '#6b7385', minPx: 1 },
  street: { color: '#8c95a8', minPx: 1.2 },
  avenue: { color: '#b4bccb', minPx: 1.8 },
  highway: { color: '#e0c36a', minPx: 2.4 },
};
/** Smallest roads first, so the big roads are painted on top at the crossings. */
const ORDER: readonly RoadClass[] = ['service', 'street', 'avenue', 'highway'];

export const MAP_BRIDGE_COLOR = '#f1ead0';
export const MAP_BRIDGE_OUTLINE = '#1b2030';

function visible(e: RoadEdge, b: RoadMapView['bounds']): boolean {
  if (!b) return true;
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const [x, z] of e.points) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return !(x1 < b.minX || x0 > b.maxX || z1 < b.minZ || z0 > b.maxZ);
}

function trace(ctx: MapCtx, edges: readonly RoadEdge[], view: RoadMapView) {
  ctx.beginPath();
  for (const e of edges) {
    e.points.forEach(([x, z], i) => {
      const [px, py] = view.toPx(x, z);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
  }
}

/**
 * One stroke per road class (smallest first), then the bridges: a dark outline under a light deck, so a bridge stands out from the road
 * it carries. Draws nothing for an empty list.
 */
export function drawRoadsOnMap(ctx: MapCtx, edges: readonly RoadEdge[], view: RoadMapView) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cls of ORDER) {
    const list = edges.filter((e) => e.cls === cls && !e.bridge && visible(e, view.bounds));
    if (list.length === 0) continue;
    const style = MAP_ROAD_STYLE[cls];
    ctx.strokeStyle = style.color;
    ctx.lineWidth = Math.max(style.minPx, ROAD_WIDTH[cls] * view.scale);
    trace(ctx, list, view);
    ctx.stroke();
  }
  const bridges = edges.filter((e) => e.bridge && visible(e, view.bounds));
  for (const cls of ORDER) {
    const list = bridges.filter((e) => e.cls === cls);
    if (list.length === 0) continue;
    const deck = Math.max(MAP_ROAD_STYLE[cls].minPx, ROAD_WIDTH[cls] * view.scale);
    ctx.strokeStyle = MAP_BRIDGE_OUTLINE;
    ctx.lineWidth = deck + 3;
    trace(ctx, list, view);
    ctx.stroke();
    ctx.strokeStyle = MAP_BRIDGE_COLOR;
    ctx.lineWidth = deck;
    trace(ctx, list, view);
    ctx.stroke();
  }
}
