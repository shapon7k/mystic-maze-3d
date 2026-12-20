import { describe, it, expect } from 'vitest';
import {
  BEACH_BAND, BRIDGE, LAKE_HINT, RAW_ROADS, RIVER_AXIS, RIVER_HALF_WIDTH, ROAD_GATES, ROAD_WIDTH, WORLD, START,
  buildRoadGraph, cellOf, coastDistance, edgeLength, edgePolyline, isLand, nearestNode, nearestRoad, neighbours, pointOnEdge,
  randomWalkNext, roadLengthByClass, roadsInCell, seeded, zoneAt, curve, type RoadEdge,
} from '../src/world';
import { PLACES, placeEntry } from '../src/story/cityPlaces';
import { GARAGE } from '../src/story/garageLayout';
import { CITY_SITES, HELI } from '../src/story/cityConstants';
import { SCHOOL } from '../src/story/SchoolBuilder';

const g = buildRoadGraph();
const rnd = seeded(77);
const randomPoints = (n: number) => Array.from({ length: n }, () => [WORLD.minX + rnd() * WORLD.width, WORLD.minZ + rnd() * WORLD.depth] as [number, number]);

type P = [number, number];
function meet(a0: P, a1: P, b0: P, b1: P): P | null {
  const d1x = a1[0] - a0[0], d1z = a1[1] - a0[1], d2x = b1[0] - b0[0], d2z = b1[1] - b0[1];
  const den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-9) return null;
  const ex = b0[0] - a0[0], ez = b0[1] - a0[1];
  const u = (ex * d2z - ez * d2x) / den;
  const v = (ex * d1z - ez * d1x) / den;
  if (u < -1e-6 || u > 1 + 1e-6 || v < -1e-6 || v > 1 + 1e-6) return null;
  return [a0[0] + u * d1x, a0[1] + u * d1z];
}

describe('Road graph: structure', () => {
  it('ids are the array positions, every edge joins two different known nodes, its ends are the node positions', () => {
    expect(g.nodes.length).toBeGreaterThan(150);
    expect(g.edges.length).toBeGreaterThan(250);
    g.nodes.forEach((n, i) => expect(n.id).toBe(i));
    g.edges.forEach((e, i) => {
      expect(e.id).toBe(i);
      expect(e.a).not.toBe(e.b);
      expect(g.nodes[e.a]).toBeTruthy();
      expect(g.nodes[e.b]).toBeTruthy();
      expect(e.points.length).toBeGreaterThanOrEqual(2);
      expect(e.points[0]).toEqual([g.nodes[e.a].x, g.nodes[e.a].z]);
      expect(e.points[e.points.length - 1]).toEqual([g.nodes[e.b].x, g.nodes[e.b].z]);
      expect(edgeLength(e)).toBeGreaterThan(1);
    });
  });

  it('no two nodes stand on the same spot and no edge is listed twice', () => {
    const seen = new Set<string>();
    for (const n of g.nodes) {
      const k = `${Math.round(n.x)},${Math.round(n.z)}`;
      expect(seen.has(k), k).toBe(false);
      seen.add(k);
    }
    const pairs = new Set<string>();
    for (const e of g.edges) {
      const k = `${Math.min(e.a, e.b)}-${Math.max(e.a, e.b)}`;
      expect(pairs.has(k), k).toBe(false);
      pairs.add(k);
    }
  });

  it('the graph is connected: every node can be reached from the start', () => {
    const seen = new Set<number>([nearestNode(START.x, START.z).id]);
    const todo = [...seen];
    while (todo.length) {
      const n = todo.pop()!;
      for (const o of neighbours(n)) if (!seen.has(o.node)) { seen.add(o.node); todo.push(o.node); }
    }
    expect(seen.size).toBe(g.nodes.length);
  });

  it('neighbours are symmetric', () => {
    for (const n of g.nodes) for (const o of neighbours(n.id)) expect(neighbours(o.node).some((b) => b.edge.id === o.edge.id && b.node === n.id)).toBe(true);
  });

  it('every road class exists and the total length per class is in a sane range (metres)', () => {
    const len = roadLengthByClass();
    expect(len.avenue).toBeGreaterThan(9000);
    expect(len.avenue).toBeLessThan(16000);
    expect(len.highway).toBeGreaterThan(2500);
    expect(len.highway).toBeLessThan(5000);
    expect(len.street).toBeGreaterThan(1500);
    expect(len.street).toBeLessThan(3500);
    expect(len.service).toBeGreaterThan(600);
    expect(len.service).toBeLessThan(2000);
  });

  it('Downtown is the old 40 m grid: avenues on every multiple of 40 (every old site stays valid)', () => {
    for (let x = -200; x <= 320; x += 40) for (let z = -160; z <= 160; z += 40) {
      const n = nearestNode(x, z);
      expect([n.x, n.z]).toEqual([x, z]);
      expect(neighbours(n.id).length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('Road graph: on land, no unmarked crossings', () => {
  it('every road point is on land and at least BEACH_BAND (14 m) inland, on flat ground', () => {
    for (const e of g.edges) {
      for (const [x, z] of edgePolyline(e, 4)) {
        expect(isLand(x, z), `edge ${e.id} at ${x.toFixed(0)},${z.toFixed(0)}`).toBe(true);
        expect(coastDistance(x, z), `edge ${e.id} at ${x.toFixed(0)},${z.toFixed(0)}`).toBeGreaterThanOrEqual(BEACH_BAND);
      }
    }
  });

  it('roads stay off the sea and the lighthouse islet (the sandy Beach district itself may have a road: it is flat and inland)', () => {
    for (const e of g.edges) for (const [x, z] of edgePolyline(e, 12)) expect(['sea', 'lighthouse']).not.toContain(zoneAt(x, z));
  });

  it('two edges meet only at a node they share (no crossing without a node, no overlap)', () => {
    const segs: { e: RoadEdge; a: P; b: P }[] = [];
    for (const e of g.edges) for (let i = 0; i < e.points.length - 1; i++) segs.push({ e, a: e.points[i], b: e.points[i + 1] });
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        const s = segs[i];
        const t = segs[j];
        if (s.e === t.e) continue;
        const p = meet(s.a, s.b, t.a, t.b);
        if (!p) continue;
        const ns = [g.nodes[s.e.a], g.nodes[s.e.b]];
        const ok = ns.some((n) => Math.hypot(n.x - p[0], n.z - p[1]) < 0.05 && (t.e.a === n.id || t.e.b === n.id));
        expect(ok, `edges ${s.e.id} and ${t.e.id} cross at ${p[0].toFixed(1)},${p[1].toFixed(1)}`).toBe(true);
      }
    }
  });

  it('a road never curls back on itself inside one edge (no self crossing)', () => {
    for (const e of g.edges) {
      for (let i = 0; i < e.points.length - 1; i++) {
        for (let j = i + 2; j < e.points.length - 1; j++) {
          expect(meet(e.points[i], e.points[i + 1], e.points[j], e.points[j + 1]), `edge ${e.id}`).toBeNull();
        }
      }
    }
  });

  it('curves are smooth: no turn sharper than 60 degrees between two neighbouring points of a street or highway', () => {
    for (const e of g.edges) {
      if (e.cls === 'avenue' || e.cls === 'service') continue;
      for (let i = 1; i < e.points.length - 1; i++) {
        const a = e.points[i - 1], b = e.points[i], c = e.points[i + 1];
        const ang = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
        const turn = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
        expect(turn, `edge ${e.id} point ${i}`).toBeLessThan(Math.PI / 3);
      }
    }
  });
});

describe('Road graph: the river and the lake', () => {
  const crossings = (e: RoadEdge) => {
    let c = 0;
    for (let i = 0; i < e.points.length - 1; i++) for (let k = 0; k < RIVER_AXIS.length - 1; k++) if (meet(e.points[i], e.points[i + 1], RIVER_AXIS[k], RIVER_AXIS[k + 1])) c++;
    return c;
  };

  it('every edge that crosses the river axis is a bridge, and every bridge crosses it exactly once', () => {
    for (const e of g.edges) {
      if (e.bridge) expect(crossings(e), `bridge ${e.id}`).toBe(1);
      else expect(crossings(e), `edge ${e.id} (${e.cls}) crosses the river without a bridge`).toBe(0);
    }
  });

  it('there are 5 bridges: three over the avenues and the ring north, the ring south and the coastal road', () => {
    const bridges = g.edges.filter((e) => e.bridge);
    expect(bridges.length).toBe(5);
    expect(bridges.filter((e) => e.cls === 'avenue').length).toBe(2);
    expect(bridges.filter((e) => e.cls === 'highway').length).toBe(3);
  });

  it('a bridge is long enough for its deck and both ramps, straight, centred on the river, and has a node only at each end', () => {
    for (const e of g.edges.filter((b) => b.bridge)) {
      const len = edgeLength(e);
      expect(len).toBeGreaterThanOrEqual(2 * RIVER_HALF_WIDTH + 2 * BRIDGE.rampLength);
      expect(e.bridge).toEqual({ height: BRIDGE.height, rampLength: BRIDGE.rampLength });
      expect(e.points.length).toBe(2);
      const mid = pointOnEdge(e, 0.5);
      // the river axis is exactly x = 360 in the north and middle part; at the coastal road it leans to x = 373
      let best = Infinity;
      for (let k = 0; k < RIVER_AXIS.length - 1; k++) {
        const a = RIVER_AXIS[k], b = RIVER_AXIS[k + 1];
        if (mid.z >= a[1] && mid.z <= b[1]) best = Math.min(best, Math.abs(mid.x - (a[0] + ((b[0] - a[0]) * (mid.z - a[1])) / (b[1] - a[1]))));
      }
      expect(best).toBeLessThan(1);
    }
  });

  it('no road comes near the lake (radius plus the beach band)', () => {
    for (const e of g.edges) for (const [x, z] of edgePolyline(e, 8)) expect(Math.hypot(x - LAKE_HINT.x, z - LAKE_HINT.z)).toBeGreaterThan(LAKE_HINT.radius + BEACH_BAND);
  });

  it('the river axis itself stays inside the world', () => {
    for (const [x, z] of RIVER_AXIS) {
      expect(x).toBeGreaterThan(WORLD.minX);
      expect(x).toBeLessThan(WORLD.maxX);
      expect(z).toBeGreaterThan(WORLD.minZ);
      expect(z).toBeLessThan(WORLD.maxZ);
    }
  });
});

describe('Road graph: the ring road and the places', () => {
  it('the ring road is a closed loop of highways around Downtown and the Industrial Area', () => {
    const corners: P[] = [[-258, -190], [680, -190], [540, 195], [-200, 195]];
    const hw = g.edges.filter((e) => e.cls === 'highway');
    const ids = corners.map(([x, z]) => nearestNode(x, z).id);
    ids.forEach((id, i) => expect([g.nodes[id].x, g.nodes[id].z]).toEqual(corners[i]));
    const adj = new Map<number, number[]>();
    for (const e of hw) {
      adj.set(e.a, [...(adj.get(e.a) ?? []), e.b]);
      adj.set(e.b, [...(adj.get(e.b) ?? []), e.a]);
    }
    const seen = new Set<number>([ids[0]]);
    const todo = [ids[0]];
    while (todo.length) {
      const n = todo.pop()!;
      for (const m of adj.get(n) ?? []) if (!seen.has(m)) { seen.add(m); todo.push(m); }
    }
    for (const id of ids) expect(seen.has(id)).toBe(true);
    // a loop: every corner has two highway ways out, and the highway edges outnumber the highway nodes
    for (const id of ids) expect((adj.get(id) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(hw.length).toBeGreaterThanOrEqual(seen.size);
  });

  const near = (x: number, z: number) => nearestRoad(x, z).dist;
  it('every old place entry is within 20 m of a road', () => {
    for (const p of PLACES) {
      const [x, z] = placeEntry(p);
      expect(near(x, z), p.id).toBeLessThanOrEqual(20);
    }
  });

  it('the garage, the hero start at the garage, the school, the helipad and every old building site are within 20 m of a road (and on land)', () => {
    const sites: [string, number, number][] = [
      ['garage', GARAGE.center[0], GARAGE.center[1]],
      ['garage start', GARAGE.start[0], GARAGE.start[1]],
      ['school', (SCHOOL.x0 + SCHOOL.x1) / 2, (SCHOOL.z0 + SCHOOL.z1) / 2],
      ['helipad', HELI.pad[0], HELI.pad[1]],
      ['start', START.x, START.z],
    ];
    for (const [name, [i, j]] of Object.entries(CITY_SITES)) sites.push([name, WORLD.cell * i + WORLD.cell / 2, WORLD.cell * j + WORLD.cell / 2] as [string, number, number]);
    for (const [name, x, z] of sites) {
      expect(isLand(x, z), name).toBe(true);
      expect(near(x, z), name).toBeLessThanOrEqual(20 + 1e-6);
    }
  });

  it('the gates of the Port, Airport, Military Base, Villa District, Hilltop and Downtown are nodes, on land, in the right district', () => {
    const zoneOf: Record<string, string> = { port: 'port', airport: 'airport', military: 'military', villas: 'villas', hills: 'hills', downtown: 'downtown' };
    for (const [name, [x, z]] of Object.entries(ROAD_GATES)) {
      const n = nearestNode(x, z);
      expect([n.x, n.z], name).toEqual([x, z]);
      expect(zoneAt(x, z), name).toBe(zoneOf[name]);
    }
  });

  it('the Villa District street passes the old Car Garage and Safe House; Hilltop and the mountain pass are connected', () => {
    expect(near(GARAGE.center[0], GARAGE.center[1])).toBeLessThanOrEqual(12);
    const [sx, sz] = placeEntry(PLACES.find((p) => p.id === 'safehouse')!);
    expect(near(sx, sz)).toBeLessThanOrEqual(6);
    expect(nearestRoad(ROAD_GATES.hills[0], ROAD_GATES.hills[1]).dist).toBe(0);
  });

  it('the raw layout has a name for every road and only known classes', () => {
    const names = new Set<string>();
    for (const r of RAW_ROADS) {
      expect(names.has(r.name), r.name).toBe(false);
      names.add(r.name);
      expect(ROAD_WIDTH[r.cls]).toBeGreaterThan(0);
      expect(r.points.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('Road graph: helpers', () => {
  it('nearestRoad agrees with a brute-force search everywhere (also far out at sea)', () => {
    const brute = (x: number, z: number) => {
      let best = Infinity;
      for (const e of g.edges) for (let i = 0; i < e.points.length - 1; i++) {
        const a = e.points[i], b = e.points[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const l2 = dx * dx + dz * dz;
        const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        best = Math.min(best, Math.hypot(x - (a[0] + u * dx), z - (a[1] + u * dz)));
      }
      return best;
    };
    for (const [x, z] of [...randomPoints(250), [-790, -550], [790, 550], [0, 5000]] as P[]) expect(nearestRoad(x, z).dist).toBeCloseTo(brute(x, z), 6);
  });

  it('nearestRoad on a point of an edge gives distance 0 and the right fraction', () => {
    for (const e of g.edges.filter((_, i) => i % 7 === 0)) {
      for (const t of [0.25, 0.5, 0.75]) {
        const p = pointOnEdge(e, t);
        const r = nearestRoad(p.x, p.z);
        expect(r.dist).toBeLessThan(1e-6);
        if (r.edge.id === e.id) expect(r.t).toBeCloseTo(t, 4);
      }
    }
  });

  it('pointOnEdge gives the ends at 0 and 1 and a unit direction', () => {
    for (const e of g.edges.filter((_, i) => i % 11 === 0)) {
      const a = pointOnEdge(e, 0);
      const b = pointOnEdge(e, 1);
      expect([a.x, a.z]).toEqual(e.points[0]);
      expect(b.x).toBeCloseTo(e.points[e.points.length - 1][0], 6);
      expect(Math.hypot(a.dx, a.dz)).toBeCloseTo(1, 6);
    }
  });

  it('edgePolyline keeps the ends and the curve points, and no gap is longer than the step', () => {
    for (const e of g.edges) {
      for (const step of [2, 4, 10]) {
        const poly = edgePolyline(e, step);
        expect(poly[0]).toEqual(e.points[0]);
        expect(poly[poly.length - 1][0]).toBeCloseTo(e.points[e.points.length - 1][0], 9);
        for (let i = 0; i < poly.length - 1; i++) expect(Math.hypot(poly[i + 1][0] - poly[i][0], poly[i + 1][1] - poly[i][1])).toBeLessThanOrEqual(step + 1e-9);
        for (const p of e.points) expect(poly.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6)).toBe(true);
      }
    }
  });

  it('roadsInCell lists every edge that reaches the cell, and nothing else', () => {
    expect(cellOf(0)).toBe(0);
    expect(cellOf(-0.1)).toBe(-1);
    expect(cellOf(79.9)).toBe(1);
    // the school block (cell 0,0) is ringed by avenues at x = 0 / 40 and z = 0 / 40
    expect(roadsInCell(0, 0).length).toBeGreaterThanOrEqual(4);
    // a cell in the open sea has no road
    expect(roadsInCell(cellOf(-780), cellOf(-540)).length).toBe(0);
    // every point of every edge is in the lists of the cells around it, with the 8 m reach
    for (const e of g.edges.filter((_, i) => i % 5 === 0)) {
      for (const [x, z] of edgePolyline(e, 6)) for (const [dx, dz] of [[0, 0], [7.9, 0], [-7.9, 0], [0, 7.9], [0, -7.9]]) {
        expect(roadsInCell(cellOf(x + dx), cellOf(z + dz)).includes(e), `edge ${e.id}`).toBe(true);
      }
    }
    // and an edge listed in a cell really is near it
    for (let cx = cellOf(WORLD.minX); cx <= cellOf(WORLD.maxX); cx += 3) for (let cz = cellOf(WORLD.minZ); cz <= cellOf(WORLD.maxZ); cz += 3) {
      for (const e of roadsInCell(cx, cz)) {
        const x0 = cx * WORLD.cell - 8.01, z0 = cz * WORLD.cell - 8.01, x1 = x0 + WORLD.cell + 16.02, z1 = z0 + WORLD.cell + 16.02;
        const hit = edgePolyline(e, 1).some(([x, z]) => x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1);
        expect(hit, `cell ${cx},${cz} edge ${e.id}`).toBe(true);
      }
    }
  });

  it('randomWalkNext never turns back except at a dead end, only uses real edges, and is the same with the same random numbers', () => {
    const walk = (seed: number) => {
      const r = seeded(seed);
      let node = nearestNode(START.x, START.z).id;
      let from: number | null = null;
      const trail: number[] = [];
      for (let i = 0; i < 3000; i++) {
        const next = randomWalkNext(node, from, r);
        expect(next).not.toBeNull();
        const { edge, to } = next!;
        expect(edge.a === node || edge.b === node).toBe(true);
        expect(to).toBe(edge.a === node ? edge.b : edge.a);
        const options = neighbours(node).filter((o) => o.edge.id !== from);
        if (options.length > 0) expect(edge.id).not.toBe(from);
        trail.push(edge.id);
        node = to;
        from = edge.id;
      }
      return trail;
    };
    const a = walk(1);
    expect(walk(1)).toEqual(a);
    expect(new Set(a).size).toBeGreaterThan(60);
  });

  it('randomWalkNext turns back at a dead end instead of getting stuck', () => {
    const dead = g.nodes.find((n) => neighbours(n.id).length === 1);
    expect(dead).toBeTruthy();
    const only = neighbours(dead!.id)[0];
    const next = randomWalkNext(dead!.id, only.edge.id, () => 0.5);
    expect(next!.edge.id).toBe(only.edge.id);
    expect(randomWalkNext(dead!.id, null, () => 0.5)!.edge.id).toBe(only.edge.id);
  });

  it('curve() keeps its given points exactly and is deterministic', () => {
    const pts: P[] = [[0, 0], [40, 10], [80, 0], [120, -20]];
    const c = curve(pts);
    for (const p of pts) expect(c.some((q) => q[0] === p[0] && q[1] === p[1])).toBe(true);
    expect(curve(pts)).toEqual(c);
    expect(c.length).toBeGreaterThan(pts.length * 3);
  });
});
