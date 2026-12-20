/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import {
  DECK_EDGE,
  DECK_THICK,
  RAIL_GAP,
  RAIL_HEIGHT,
  RAIL_THICK,
  RIVER_DEPTH,
  bridgePoint,
  bridgeSpans,
  deckProfile,
  type BridgeSpan,
} from '../world';
import { DASH_OFF, DASH_ON, MARK_WHITE, MARK_YELLOW, ROAD_COLOR, rgbOf, emptyRoadData, type RoadMeshData, type Rgb } from './islandRoadGeometry';
import type { AabbCollider } from './VillageBuilder';

/**
 * The 3D bridges (session S6 of Docs/city-map-plan.md): one vertex-coloured mesh per bridge with the concrete slab (a ramp up, level over the
 * water, a ramp down), the asphalt and lane paint on top, two rails and two piers that stand in the river. The shape comes from the pure
 * `bridgeMeshData` (tested without three.js). Walking and driving over a bridge use `deckHeightAt` (src/world/water.ts) for the height, and
 * the rails are wall colliders (`bridgeColliders`), so nobody can fall off the side.
 *
 * Only bridges that run along the x axis get rail colliders (all of the island's do; the test checks it).
 */

const CONCRETE: Rgb = rgbOf(0x9c9a94);
const CONCRETE_DARK: Rgb = rgbOf(0x77756f);
const RAIL: Rgb = rgbOf(0xcfcdc4);
/** Asphalt lies this much above the slab, the paint above that (m). */
const ASPHALT_Y = 0.04;
const PAINT_Y = 0.07;
/** A pier stands this many metres from the middle of the bridge (just outside the 10 m half width of the river) and is this thick. */
const PIER_OFFSET = 12;
const PIER_THICK = 1.6;

type V3 = [number, number, number];

/** One quad with the corners in order around it; the triangles are turned so that the face looks along `normal`. */
function quad(d: RoadMeshData, p: [V3, V3, V3, V3], normal: V3, c: Rgb) {
  const b = d.positions.length / 3;
  for (const v of p) {
    d.positions.push(v[0], v[1], v[2]);
    d.colors.push(c[0], c[1], c[2]);
  }
  const e1: V3 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
  const e2: V3 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
  const n: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const flip = n[0] * normal[0] + n[1] * normal[1] + n[2] * normal[2] < 0;
  if (flip) d.indices.push(b, b + 2, b + 1, b, b + 3, b + 2);
  else d.indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

/** A box between two lateral offsets and two heights over the stretch s0..s1 of the bridge (flat top and bottom; used for piers). */
function pierBox(d: RoadMeshData, sp: BridgeSpan, s0: number, s1: number, lat: number, y0: number, y1: number, c: Rgb) {
  const P = (s: number, l: number, y: number): V3 => {
    const [x, z] = bridgePoint(sp, s, l);
    return [x, y, z];
  };
  const dir: V3 = [sp.dx, 0, sp.dz];
  const side: V3 = [-sp.dz, 0, sp.dx];
  quad(d, [P(s0, -lat, y1), P(s1, -lat, y1), P(s1, lat, y1), P(s0, lat, y1)], [0, 1, 0], c);
  quad(d, [P(s0, -lat, y0), P(s1, -lat, y0), P(s1, lat, y0), P(s0, lat, y0)], [0, -1, 0], c);
  quad(d, [P(s0, -lat, y0), P(s1, -lat, y0), P(s1, -lat, y1), P(s0, -lat, y1)], [-side[0], 0, -side[2]], c);
  quad(d, [P(s0, lat, y0), P(s1, lat, y0), P(s1, lat, y1), P(s0, lat, y1)], side, c);
  quad(d, [P(s0, -lat, y0), P(s0, lat, y0), P(s0, lat, y1), P(s0, -lat, y1)], [-dir[0], 0, -dir[2]], c);
  quad(d, [P(s1, -lat, y0), P(s1, lat, y0), P(s1, lat, y1), P(s1, -lat, y1)], dir, c);
}

/**
 * The triangles of one bridge (positions in world metres, colours sRGB 0..1). The deck follows `deckProfile`; the breakpoints are the two ends
 * and the two ends of the level part, so the slab is exact (a ramp is a straight line).
 */
export function bridgeMeshData(sp: BridgeSpan): RoadMeshData {
  const d = emptyRoadData();
  const L = sp.length;
  const R = Math.min(sp.rampLength, L / 2);
  const stops = [0, R, L - R, L];
  const slabHalf = sp.halfWidth + DECK_EDGE;
  const side: V3 = [-sp.dz, 0, sp.dx];
  const asphalt = rgbOf(ROAD_COLOR[sp.cls]);
  const P = (s: number, l: number, dy = 0): V3 => {
    const [x, z] = bridgePoint(sp, s, l);
    return [x, deckProfile(sp, s) + dy, z];
  };
  for (let i = 0; i < stops.length - 1; i++) {
    const s0 = stops[i];
    const s1 = stops[i + 1];
    if (s1 - s0 < 1e-6) continue;
    // slab: top (kerb strips), the two sides and the underside
    quad(d, [P(s0, -slabHalf), P(s1, -slabHalf), P(s1, slabHalf), P(s0, slabHalf)], [0, 1, 0], CONCRETE);
    quad(d, [P(s0, -slabHalf), P(s1, -slabHalf), P(s1, -slabHalf, -DECK_THICK), P(s0, -slabHalf, -DECK_THICK)], [-side[0], 0, -side[2]], CONCRETE_DARK);
    quad(d, [P(s0, slabHalf), P(s1, slabHalf), P(s1, slabHalf, -DECK_THICK), P(s0, slabHalf, -DECK_THICK)], side, CONCRETE_DARK);
    quad(d, [P(s0, -slabHalf, -DECK_THICK), P(s1, -slabHalf, -DECK_THICK), P(s1, slabHalf, -DECK_THICK), P(s0, slabHalf, -DECK_THICK)], [0, -1, 0], CONCRETE_DARK);
    // asphalt over the road width
    quad(d, [P(s0, -sp.halfWidth, ASPHALT_Y), P(s1, -sp.halfWidth, ASPHALT_Y), P(s1, sp.halfWidth, ASPHALT_Y), P(s0, sp.halfWidth, ASPHALT_Y)], [0, 1, 0], asphalt);
    // rails: inner face, top and outer face of a 0.3 m thick, 1 m high wall on each side
    for (const sign of [-1, 1]) {
      const in0 = sign * (sp.halfWidth + RAIL_GAP);
      const out0 = sign * (sp.halfWidth + RAIL_GAP + RAIL_THICK);
      const inward: V3 = [-side[0] * sign, 0, -side[2] * sign];
      const outward: V3 = [side[0] * sign, 0, side[2] * sign];
      quad(d, [P(s0, in0), P(s1, in0), P(s1, in0, RAIL_HEIGHT), P(s0, in0, RAIL_HEIGHT)], inward, RAIL);
      quad(d, [P(s0, out0), P(s1, out0), P(s1, out0, RAIL_HEIGHT), P(s0, out0, RAIL_HEIGHT)], outward, RAIL);
      quad(d, [P(s0, in0, RAIL_HEIGHT), P(s1, in0, RAIL_HEIGHT), P(s1, out0, RAIL_HEIGHT), P(s0, out0, RAIL_HEIGHT)], [0, 1, 0], RAIL);
    }
  }
  // lane paint: a solid yellow centre line on highways, white dashes on the other classes (dashes follow the ramps)
  if (sp.cls === 'highway') {
    for (let i = 0; i < stops.length - 1; i++) {
      quad(d, [P(stops[i], -0.12, PAINT_Y), P(stops[i + 1], -0.12, PAINT_Y), P(stops[i + 1], 0.12, PAINT_Y), P(stops[i], 0.12, PAINT_Y)], [0, 1, 0], rgbOf(MARK_YELLOW));
    }
  } else {
    for (let s = 0; s + DASH_ON <= L; s += DASH_ON + DASH_OFF) {
      const e = s + DASH_ON;
      // split a dash at the ramp breakpoints so it never cuts through the slab
      const cuts = [s, ...stops.filter((t) => t > s && t < e), e];
      for (let k = 0; k < cuts.length - 1; k++) {
        quad(d, [P(cuts[k], -0.1, PAINT_Y), P(cuts[k + 1], -0.1, PAINT_Y), P(cuts[k + 1], 0.1, PAINT_Y), P(cuts[k], 0.1, PAINT_Y)], [0, 1, 0], rgbOf(MARK_WHITE));
      }
    }
  }
  // two piers, in the river bank on both sides of the water
  for (const sgn of [-1, 1]) {
    const mid = L / 2 + sgn * PIER_OFFSET;
    pierBox(d, sp, mid - PIER_THICK / 2, mid + PIER_THICK / 2, sp.halfWidth, -RIVER_DEPTH - 0.4, deckProfile(sp, mid) - DECK_THICK, CONCRETE_DARK);
  }
  return d;
}

/** The mesh of one bridge, or null for a bridge too short to have a deck. */
export function buildBridge(sp: BridgeSpan, material: THREE.Material): THREE.Mesh {
  const data = bridgeMeshData(sp);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
  g.setIndex(data.indices);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.name = `bridge_${sp.id}`;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** The two rails of a bridge as wall colliders (only for a bridge along the x axis; the others get none). */
export function bridgeColliders(sp: BridgeSpan): AabbCollider[] {
  if (Math.abs(sp.dz) > 1e-6) return [];
  const x0 = Math.min(sp.a[0], sp.b[0]);
  const x1 = Math.max(sp.a[0], sp.b[0]);
  const out: AabbCollider[] = [];
  for (const sign of [-1, 1]) {
    const inner = sp.halfWidth + RAIL_GAP;
    const outer = inner + RAIL_THICK;
    const zc = sp.a[1];
    out.push({ minX: x0, maxX: x1, minZ: zc + Math.min(sign * inner, sign * outer), maxZ: zc + Math.max(sign * inner, sign * outer) });
  }
  return out;
}

/** All bridges of the island: one group and the rail colliders. */
export function buildBridges(): { group: THREE.Group; colliders: AabbCollider[]; dispose(): void } {
  const group = new THREE.Group();
  group.name = 'Bridges';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const colliders: AabbCollider[] = [];
  for (const sp of bridgeSpans()) {
    group.add(buildBridge(sp, material));
    colliders.push(...bridgeColliders(sp));
  }
  return {
    group,
    colliders,
    dispose() {
      group.children.forEach((c) => (c as THREE.Mesh).geometry.dispose());
      material.dispose();
    },
  };
}
