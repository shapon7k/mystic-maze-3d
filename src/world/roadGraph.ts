/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ROAD_WIDTH, WORLD, type RoadClass, type RoadEdge, type RoadNode } from './worldPlan';
import { RAW_ROADS, type Pt, type RawRoad } from './roadLayout';

/**
 * The road GRAPH of the island (session S3 of Docs/city-map-plan.md): pure data and pure functions, no three.js.
 *
 * `buildRoadGraph()` takes the hand layout (`roadLayout.ts`), cuts every road wherever it touches or crosses another road, and returns
 * nodes (the intersections and the road ends) and edges (the pieces between two nodes, with the class and the curve as a polyline).
 * A bridge is never cut in the middle: it meets other roads only at its two ends.
 *
 * Cells: the same 40 m lattice as the old city: the cell (i, j) covers x 40 i .. 40 i + 40 and z 40 j .. 40 j + 40 (`cellOf`).
 */

export interface RoadGraph {
  nodes: RoadNode[];
  edges: RoadEdge[];
}

const EPS = 0.01;
const ROAD_REACH = 8; // an edge belongs to a cell when its centre line comes this close (7 m = half the widest road, plus 1 m)

const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;
const same = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;

interface Cut {
  /** Position on the raw road: segment index + the fraction inside that segment. */
  s: number;
  p: Pt;
}

/** The meeting of the segments a0-a1 and b0-b1 (touching counts), as fractions along each, or null (parallel segments are never cut). */
function hit(a0: Pt, a1: Pt, b0: Pt, b1: Pt): { u: number; v: number; p: Pt } | null {
  const d1x = a1[0] - a0[0];
  const d1z = a1[1] - a0[1];
  const d2x = b1[0] - b0[0];
  const d2z = b1[1] - b0[1];
  const den = cross(d1x, d1z, d2x, d2z);
  if (Math.abs(den) < 1e-9) return null;
  const ex = b0[0] - a0[0];
  const ez = b0[1] - a0[1];
  let u = cross(ex, ez, d2x, d2z) / den;
  let v = cross(ex, ez, d1x, d1z) / den;
  const tu = EPS / Math.hypot(d1x, d1z);
  const tv = EPS / Math.hypot(d2x, d2z);
  if (u < -tu || u > 1 + tu || v < -tv || v > 1 + tv) return null;
  u = Math.max(0, Math.min(1, u));
  v = Math.max(0, Math.min(1, v));
  // use an exact end point of either segment when the meeting is at one, so both roads get the very same node position
  let p: Pt;
  if (v <= tv) p = [b0[0], b0[1]];
  else if (v >= 1 - tv) p = [b1[0], b1[1]];
  else if (u <= tu) p = [a0[0], a0[1]];
  else if (u >= 1 - tu) p = [a1[0], a1[1]];
  else p = [Math.round((a0[0] + u * d1x) * 100) / 100, Math.round((a0[1] + u * d1z) * 100) / 100];
  return { u, v, p };
}

const nodeKey = (p: Pt) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;

/** Builds the graph from the hand layout. Deterministic. */
function build(roads: readonly RawRoad[]): RoadGraph {
  const cuts: Cut[][] = roads.map((r) => [
    { s: 0, p: r.points[0] },
    { s: r.points.length - 1, p: r.points[r.points.length - 1] },
  ]);
  for (let i = 0; i < roads.length; i++) {
    for (let j = i + 1; j < roads.length; j++) {
      const A = roads[i].points;
      const B = roads[j].points;
      for (let a = 0; a < A.length - 1; a++) {
        for (let b = 0; b < B.length - 1; b++) {
          const h = hit(A[a], A[a + 1], B[b], B[b + 1]);
          if (!h) continue;
          // a bridge keeps its two ends only (anything that crosses its middle is reported by the tests, not hidden)
          if (!roads[i].bridge) cuts[i].push({ s: a + h.u, p: h.p });
          if (!roads[j].bridge) cuts[j].push({ s: b + h.v, p: h.p });
        }
      }
    }
  }

  const nodes: RoadNode[] = [];
  const nodeAt = new Map<string, number>();
  const nodeFor = (p: Pt): number => {
    const k = nodeKey(p);
    let id = nodeAt.get(k);
    if (id === undefined) {
      id = nodes.length;
      nodes.push({ id, x: p[0], z: p[1] });
      nodeAt.set(k, id);
    }
    return id;
  };

  const edges: RoadEdge[] = [];
  roads.forEach((road, ri) => {
    const pts = road.points;
    const list = cuts[ri].slice().sort((p, q) => p.s - q.s);
    const uniq: Cut[] = [];
    for (const c of list) if (!uniq.length || !same(uniq[uniq.length - 1].p, c.p)) uniq.push(c);
    for (let k = 0; k < uniq.length - 1; k++) {
      const c0 = uniq[k];
      const c1 = uniq[k + 1];
      const line: Pt[] = [[c0.p[0], c0.p[1]]];
      for (let i = Math.floor(c0.s) + 1; i < c1.s - 1e-9 && i < pts.length; i++) {
        if (i > c0.s + 1e-9 && !same(line[line.length - 1], pts[i])) line.push([pts[i][0], pts[i][1]]);
      }
      if (!same(line[line.length - 1], c1.p)) line.push([c1.p[0], c1.p[1]]);
      if (line.length < 2) continue;
      const a = nodeFor(line[0]);
      const b = nodeFor(line[line.length - 1]);
      if (a === b) continue;
      const edge: RoadEdge = { id: edges.length, a, b, cls: road.cls, points: line };
      if (road.bridge) edge.bridge = { ...road.bridge };
      edges.push(edge);
    }
  });
  return { nodes, edges };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The graph, its indexes and the helpers
// ---------------------------------------------------------------------------------------------------------------------------------

interface Index {
  graph: RoadGraph;
  adj: { edge: RoadEdge; other: number }[][];
  cells: Map<number, RoadEdge[]>;
  lengths: number[];
}

let cache: Index | null = null;

const cellKey = (cx: number, cz: number) => (cx + 4096) * 8192 + (cz + 4096);

/** The cell number of a coordinate (40 m lattice, as in the old city). */
export function cellOf(v: number): number {
  return Math.floor(v / WORLD.cell);
}

function segHitsRect(a: Pt, b: Pt, x0: number, z0: number, x1: number, z1: number): boolean {
  // Liang-Barsky clip of the segment against the rectangle
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const p = [-dx, dx, -dz, dz];
  const q = [a[0] - x0, x1 - a[0], a[1] - z0, z1 - a[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return true;
}

function index(): Index {
  if (cache) return cache;
  const graph = build(RAW_ROADS);
  const adj: { edge: RoadEdge; other: number }[][] = graph.nodes.map(() => []);
  const lengths: number[] = [];
  const cells = new Map<number, RoadEdge[]>();
  for (const e of graph.edges) {
    adj[e.a].push({ edge: e, other: e.b });
    adj[e.b].push({ edge: e, other: e.a });
    let len = 0;
    const seen = new Set<number>();
    for (let i = 0; i < e.points.length - 1; i++) {
      const a = e.points[i];
      const b = e.points[i + 1];
      len += Math.hypot(b[0] - a[0], b[1] - a[1]);
      const c0 = cellOf(Math.min(a[0], b[0]) - ROAD_REACH);
      const c1 = cellOf(Math.max(a[0], b[0]) + ROAD_REACH);
      const r0 = cellOf(Math.min(a[1], b[1]) - ROAD_REACH);
      const r1 = cellOf(Math.max(a[1], b[1]) + ROAD_REACH);
      for (let cx = c0; cx <= c1; cx++) {
        for (let cz = r0; cz <= r1; cz++) {
          const k = cellKey(cx, cz);
          if (seen.has(k)) continue;
          const x0 = cx * WORLD.cell - ROAD_REACH;
          const z0 = cz * WORLD.cell - ROAD_REACH;
          if (!segHitsRect(a, b, x0, z0, x0 + WORLD.cell + 2 * ROAD_REACH, z0 + WORLD.cell + 2 * ROAD_REACH)) continue;
          seen.add(k);
          let list = cells.get(k);
          if (!list) cells.set(k, (list = []));
          list.push(e);
        }
      }
    }
    lengths[e.id] = len;
  }
  cache = { graph, adj, cells, lengths };
  return cache;
}

/** The whole road graph (built once, then cached). Do not change the returned arrays. */
export function buildRoadGraph(): RoadGraph {
  return index().graph;
}

/** Length of an edge in metres (along its polyline). */
export function edgeLength(edge: RoadEdge): number {
  return index().lengths[edge.id];
}

/** Total road length per class, in metres. */
export function roadLengthByClass(): Record<RoadClass, number> {
  const out: Record<RoadClass, number> = { avenue: 0, highway: 0, street: 0, service: 0 };
  for (const e of index().graph.edges) out[e.cls] += index().lengths[e.id];
  return out;
}

/** The edges that touch a node, with the node at the other end. */
export function neighbours(node: number): { edge: RoadEdge; node: number }[] {
  return (index().adj[node] ?? []).map(({ edge, other }) => ({ edge, node: other }));
}

/**
 * The edges whose centre line comes within 8 m of the cell (cx, cz) (so a road ribbon of any class that reaches into the cell is included).
 * The cell (i, j) covers x 40 i .. 40 i + 40 and z 40 j .. 40 j + 40.
 */
export function roadsInCell(cx: number, cz: number): RoadEdge[] {
  return index().cells.get(cellKey(cx, cz)) ?? [];
}

/** The polyline of an edge with a point at least every `step` metres (the original corners and curve points are kept). */
export function edgePolyline(edge: RoadEdge, step = 4): Pt[] {
  const out: Pt[] = [[edge.points[0][0], edge.points[0][1]]];
  for (let i = 0; i < edge.points.length - 1; i++) {
    const a = edge.points[i];
    const b = edge.points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** The point of an edge at the fraction t (0 = node a, 1 = node b) of its length, and the direction of travel from a to b there. */
export function pointOnEdge(edge: RoadEdge, t: number): { x: number; z: number; dx: number; dz: number } {
  const total = edgeLength(edge);
  let want = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < edge.points.length - 1; i++) {
    const a = edge.points[i];
    const b = edge.points[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (want <= l || i === edge.points.length - 2) {
      const f = l === 0 ? 0 : Math.min(1, want / l);
      return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, dx: l === 0 ? 1 : (b[0] - a[0]) / l, dz: l === 0 ? 0 : (b[1] - a[1]) / l };
    }
    want -= l;
  }
  const e = edge.points[edge.points.length - 1];
  return { x: e[0], z: e[1], dx: 1, dz: 0 };
}

export interface NearestRoad {
  edge: RoadEdge;
  /** Where on the edge: 0 at node a, 1 at node b (fraction of its length). */
  t: number;
  /** Distance from the point to the centre line, in metres. */
  dist: number;
}

function nearestOnEdge(e: RoadEdge, x: number, z: number, total: number): { t: number; dist: number } {
  let best = Infinity;
  let bestAlong = 0;
  let along = 0;
  for (let i = 0; i < e.points.length - 1; i++) {
    const a = e.points[i];
    const b = e.points[i + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const d = Math.hypot(x - (a[0] + u * dx), z - (a[1] + u * dz));
    const len = Math.sqrt(l2);
    if (d < best) {
      best = d;
      bestAlong = along + u * len;
    }
    along += len;
  }
  return { t: total === 0 ? 0 : bestAlong / total, dist: best };
}

/** The road centre line closest to (x, z). Searches ring by ring around the cell, so it is cheap close to a road and still exact far away. */
export function nearestRoad(x: number, z: number): NearestRoad {
  const ix = index();
  const cx = cellOf(x);
  const cz = cellOf(z);
  let best = null as NearestRoad | null;
  const maxRing = Math.ceil(Math.max(WORLD.cellsX, WORLD.cellsZ) / 2) + 6;
  for (let ring = 0; ring <= maxRing; ring++) {
    for (let i = cx - ring; i <= cx + ring; i++) {
      for (let j = cz - ring; j <= cz + ring; j++) {
        if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) !== ring) continue;
        for (const e of ix.cells.get(cellKey(i, j)) ?? []) {
          const r = nearestOnEdge(e, x, z, ix.lengths[e.id]);
          if (!best || r.dist < best.dist) best = { edge: e, t: r.t, dist: r.dist };
        }
      }
    }
    // everything not looked at yet is at least ring * 40 m away
    if (best && best.dist <= ring * WORLD.cell) break;
  }
  if (!best) {
    // far outside the island (or an empty layout): look at every edge
    for (const e of ix.graph.edges) {
      const r = nearestOnEdge(e, x, z, ix.lengths[e.id]);
      if (!best || r.dist < best.dist) best = { edge: e, t: r.t, dist: r.dist };
    }
  }
  return best!;
}

/** The nearest NODE (intersection or road end) to a point. Linear search (the graph has a few hundred nodes): use it for set-up, not per frame. */
export function nearestNode(x: number, z: number): RoadNode {
  const nodes = index().graph.nodes;
  let best = nodes[0];
  let bd = Infinity;
  for (const n of nodes) {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

/**
 * Where a car or a walker goes next at `node`, having come along the edge `from` (null = no edge yet). Never turns back unless the road
 * is a dead end. Wider roads are chosen more often (weight = width). `rnd` gives numbers in [0, 1) (so a test can use a seeded one).
 * Returns null only for a node without any road.
 */
export function randomWalkNext(node: number, from: number | null, rnd: () => number): { edge: RoadEdge; to: number } | null {
  const all = index().adj[node] ?? [];
  if (all.length === 0) return null;
  const options = all.filter((o) => o.edge.id !== from);
  const list = options.length > 0 ? options : all;
  let total = 0;
  for (const o of list) total += ROAD_WIDTH[o.edge.cls];
  let pick = rnd() * total;
  for (const o of list) {
    pick -= ROAD_WIDTH[o.edge.cls];
    if (pick < 0) return { edge: o.edge, to: o.other };
  }
  const last = list[list.length - 1];
  return { edge: last.edge, to: last.other };
}
