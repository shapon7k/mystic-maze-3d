/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BEACH_BAND, DISTRICT_CENTRE, ISLAND, LIGHTHOUSE_ISLET, WORLD, ZONE_NAMES, ZONE_RECTS,
  buildLots, buildRoadGraph, waterBodies, type Lot, type RoadEdge, type WaterBody, type Zone,
} from '../world';
import { drawRoadsOnMap, type MapCtx } from '../story/islandMiniMap';

/**
 * THE 2D WORLD MAP, DRAWN (session S10 of Docs/city-map-plan.md): sea, shallows, land, the district colours, the sand band of the coast, the river and
 * the lake, the roads by class (bridges on top), the lots as small building blocks and the district names. Everything comes from the pure world
 * data (no three.js), and it is drawn ONCE into an offscreen canvas (`MAP_MAX_W` x `MAP_MAX_H` at most) that the map screen then pans and
 * zooms as a picture. Only a few canvas calls are used (`RenderCtx`), so a fake context in the tests can count them.
 */

export const MAP_MAX_W = 2048;
export const MAP_MAX_H = 1434;

/** The part of CanvasRenderingContext2D that is used here (on top of the road part `MapCtx`). */
export interface RenderCtx extends MapCtx {
  fillStyle: string | CanvasGradient | CanvasPattern;
  font: string;
  textAlign: string;
  textBaseline: string;
  fill(): void;
  closePath(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  strokeText(text: string, x: number, y: number): void;
  save(): void;
  restore(): void;
  clip(): void;
}

/** The colours of the map (a darker version of the game's ground colours, so roads and labels read well). */
export const MAP_COLOUR = {
  sea: '#1d4f7a',
  shallows: '#2c78a8',
  sand: '#e4d29f',
  river: '#2f86bd',
  lot: '#4a5160',
  lotLine: 'rgba(15,23,42,0.35)',
  label: '#fef3c7',
  labelOutline: 'rgba(8,12,24,0.9)',
  zone: {
    downtown: '#8d939c',
    industrial: '#a29b8a',
    port: '#7c8a99',
    airport: '#9a9ca2',
    military: '#6e7e58',
    villas: '#7fbf6e',
    hills: '#70a75a',
    mountain: '#948f84',
    forest: '#4f8f45',
    beach: '#e4d29f',
    lighthouse: '#7cb068',
    sea: '#1d4f7a',
  } as Record<Zone, string>,
} as const;

/** Everything the map draws. `worldMapData()` reads it from the world plan. */
export interface MapData {
  land: readonly (readonly [number, number][])[];
  zoneRects: readonly { zone: Zone; rect: readonly [number, number, number, number] }[];
  roads: readonly RoadEdge[];
  water: readonly WaterBody[];
  lots: readonly Lot[];
  labels: readonly { text: string; x: number; z: number }[];
}

let cachedData: MapData | null = null;

/** The map data of the island (cached). */
export function worldMapData(): MapData {
  if (cachedData) return cachedData;
  const names: Zone[] = ['downtown', 'industrial', 'port', 'airport', 'military', 'villas', 'hills', 'mountain', 'forest', 'beach', 'lighthouse'];
  cachedData = {
    land: [ISLAND, LIGHTHOUSE_ISLET],
    zoneRects: ZONE_RECTS,
    roads: buildRoadGraph().edges,
    water: waterBodies(),
    lots: buildLots(),
    labels: names.map((z) => ({ text: ZONE_NAMES[z], x: DISTRICT_CENTRE[z][0], z: DISTRICT_CENTRE[z][1] })),
  };
  return cachedData;
}

/** The size of the offscreen canvas for a world: as big as fits `maxW` x `maxH` with the world's proportions (1600 : 1120). */
export function mapCanvasSize(maxW = MAP_MAX_W, maxH = MAP_MAX_H): { width: number; height: number; scale: number } {
  const scale = Math.min(maxW / WORLD.width, maxH / WORLD.depth);
  return { width: Math.floor(WORLD.width * scale), height: Math.floor(WORLD.depth * scale), scale };
}

function tracePoly(ctx: RenderCtx, poly: readonly [number, number][], px: (x: number, z: number) => [number, number]) {
  ctx.beginPath();
  poly.forEach(([x, z], i) => {
    const [a, b] = px(x, z);
    if (i === 0) ctx.moveTo(a, b);
    else ctx.lineTo(a, b);
  });
  ctx.closePath();
}

/**
 * Draws the whole island into `ctx` (a canvas of `size`, normally from `mapCanvasSize`). The world rectangle fills the canvas: one metre is
 * `size.width / 1600` pixels. Returns how many road edges, lots and labels were drawn (for the tests).
 */
export function renderWorldMap(ctx: RenderCtx, size: { width: number; height: number }, data: MapData = worldMapData()) {
  const s = size.width / WORLD.width;
  const px = (x: number, z: number): [number, number] => [(x - WORLD.minX) * s, (z - WORLD.minZ) * s];
  // the sea, and a lighter shallow band round the coast
  ctx.fillStyle = MAP_COLOUR.sea;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = MAP_COLOUR.shallows;
  ctx.lineWidth = 2 * 46 * s;
  for (const poly of data.land) {
    tracePoly(ctx, poly, px);
    ctx.stroke();
  }
  // the land: forest green, then everything else clipped to it
  for (const poly of data.land) {
    tracePoly(ctx, poly, px);
    ctx.fillStyle = MAP_COLOUR.zone.forest;
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  for (const poly of data.land) {
    poly.forEach(([x, z], i) => {
      const [a, b] = px(x, z);
      if (i === 0) ctx.moveTo(a, b);
      else ctx.lineTo(a, b);
    });
    ctx.closePath();
  }
  ctx.clip();
  const rect = (r: readonly [number, number, number, number], colour: string) => {
    const [x0, z0] = px(r[0], r[2]);
    const [x1, z1] = px(r[1], r[3]);
    ctx.fillStyle = colour;
    ctx.fillRect(x0, z0, x1 - x0, z1 - z0);
  };
  for (const { zone, rect: r } of data.zoneRects) if (zone !== 'port' && zone !== 'airport') rect(r, MAP_COLOUR.zone[zone]);
  // the sand band along the whole coast (BEACH_BAND metres wide, inside the land)
  ctx.strokeStyle = MAP_COLOUR.sand;
  ctx.lineWidth = 2 * BEACH_BAND * s;
  for (const poly of data.land) {
    tracePoly(ctx, poly, px);
    ctx.stroke();
  }
  // the port and the airport have no beach: painted over it
  for (const { zone, rect: r } of data.zoneRects) if (zone === 'port' || zone === 'airport') rect(r, MAP_COLOUR.zone[zone]);
  ctx.restore();
  // the river and the lake
  ctx.fillStyle = MAP_COLOUR.river;
  for (const w of data.water) {
    tracePoly(ctx, w.polygon, px);
    ctx.fill();
  }
  // the roads
  drawRoadsOnMap(ctx, data.roads, { toPx: px, scale: s });
  // the lots, as small building blocks
  ctx.fillStyle = MAP_COLOUR.lot;
  for (const l of data.lots) {
    const [x0, z0] = px(l.x0, l.z0);
    const [x1, z1] = px(l.x1, l.z1);
    ctx.fillRect(x0, z0, Math.max(1, x1 - x0), Math.max(1, z1 - z0));
  }
  // the district names
  ctx.font = `bold ${Math.round(Math.max(11, 20 * s * 1.6))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = MAP_COLOUR.labelOutline;
  ctx.fillStyle = MAP_COLOUR.label;
  for (const lb of data.labels) {
    const [x, y] = px(lb.x, lb.z);
    ctx.strokeText(lb.text, x, y);
    ctx.fillText(lb.text, x, y);
  }
  return { roads: data.roads.length, lots: data.lots.length, labels: data.labels.length };
}
