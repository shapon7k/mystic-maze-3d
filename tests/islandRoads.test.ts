import { describe, it, expect, vi } from 'vitest';
import { ROAD_WIDTH, WORLD, type RoadClass, type RoadEdge } from '../src/world/worldPlan';
import {
  LAMP_SPACING,
  MARK_WHITE,
  MARK_Y,
  PATCH_Y,
  ROAD_Y,
  cellBounds,
  cellOf,
  inCell,
  rgbOf,
  MARK_YELLOW,
  ribbonSides,
  roadCellData,
  roadLamps,
  samplePolyline,
  triangleCount,
  type RoadMeshData,
} from '../src/story/islandRoadGeometry';
import { ROAD_MATERIAL, buildRoadCell, disposeRoadCell, roadLampSites, type RoadSource } from '../src/story/IslandRoads';
import { drawRoadsOnMap, MAP_BRIDGE_COLOR, MAP_BRIDGE_OUTLINE, MAP_ROAD_STYLE, type MapCtx } from '../src/story/islandMiniMap';

/** Cell (20, 14) is the square x 0..40, z 0..40 of the world. */
const CX = 20;
const CZ = 14;

const edge = (id: number, cls: RoadClass, points: [number, number][], bridge?: RoadEdge['bridge']): RoadEdge => ({ id, a: id * 2, b: id * 2 + 1, cls, points, bridge });

type V = { x: number; y: number; z: number };
function tris(d: RoadMeshData): V[][] {
  const out: V[][] = [];
  for (let i = 0; i < d.indices.length; i += 3) {
    out.push(
      [0, 1, 2].map((k) => {
        const j = d.indices[i + k] * 3;
        return { x: d.positions[j], y: d.positions[j + 1], z: d.positions[j + 2] };
      })
    );
  }
  return out;
}
/** y component of the normal: positive = the triangle faces up. */
const faceY = (t: V[]) => (t[1].z - t[0].z) * (t[2].x - t[0].x) - (t[1].x - t[0].x) * (t[2].z - t[0].z);
function vertsAtY(d: RoadMeshData, y: number) {
  const out: { x: number; z: number; rgb: number[] }[] = [];
  for (let i = 0; i < d.positions.length / 3; i++) {
    if (Math.abs(d.positions[i * 3 + 1] - y) < 1e-9) out.push({ x: d.positions[i * 3], z: d.positions[i * 3 + 2], rgb: [d.colors[i * 3], d.colors[i * 3 + 1], d.colors[i * 3 + 2]] });
  }
  return out;
}
function inTri(px: number, pz: number, t: V[]): boolean {
  const [a, b, c] = t;
  const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (Math.abs(det) < 1e-12) return false;
  const u = ((b.z - c.z) * (px - c.x) + (c.x - b.x) * (pz - c.z)) / det;
  const v = ((c.z - a.z) * (px - c.x) + (a.x - c.x) * (pz - c.z)) / det;
  const w = 1 - u - v;
  return u >= -1e-9 && v >= -1e-9 && w >= -1e-9;
}
/** The data of every cell of the 3 x 3 block starting at cell (cx0, cz0) that is touched by `edges`. */
function dataOfCells(edges: RoadEdge[], cx0: number, cz0: number, n = 3): RoadMeshData[] {
  const out: RoadMeshData[] = [];
  for (let cx = cx0; cx < cx0 + n; cx++) for (let cz = cz0; cz < cz0 + n; cz++) out.push(roadCellData(cx, cz, edges));
  return out;
}

describe('cells', () => {
  it('cell (20, 14) is x 0..40, z 0..40; the low edge belongs to the cell, the high edge to the next', () => {
    expect(cellBounds(CX, CZ)).toEqual({ x0: 0, z0: 0, x1: 40, z1: 40 });
    expect(inCell(CX, CZ, 0, 0)).toBe(true);
    expect(inCell(CX, CZ, 39.99, 39.99)).toBe(true);
    expect(inCell(CX, CZ, 40, 10)).toBe(false);
    expect(cellOf(0, 0)).toEqual([CX, CZ]);
    expect(cellOf(-800, -560)).toEqual([0, 0]);
    expect(cellOf(799.9, 559.9)).toEqual([WORLD.cellsX - 1, WORLD.cellsZ - 1]);
  });
});

describe('samplePolyline', () => {
  it('splits long sides into pieces of at most 4 m and keeps the corner points', () => {
    const p = samplePolyline([[0, 0], [10, 0], [10, 10]], 4);
    expect(p.length).toBe(7);
    expect(p[0]).toEqual([0, 0]);
    expect(p[p.length - 1]).toEqual([10, 10]);
    expect(p).toContainEqual([10, 0]);
    for (let i = 1; i < p.length; i++) expect(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])).toBeLessThanOrEqual(4 + 1e-9);
  });
  it('ignores a repeated point', () => {
    expect(samplePolyline([[0, 0], [0, 0], [8, 0]], 4).length).toBe(3);
  });
});

describe('ribbons', () => {
  it('a straight avenue is a flat strip of the class width, all faces up, in either direction', () => {
    for (const pts of [[[0, 20], [40, 20]], [[40, 20], [0, 20]]] as [number, number][][]) {
      const d = roadCellData(CX, CZ, [edge(1, 'avenue', pts)]);
      const road = vertsAtY(d, ROAD_Y);
      expect(road.length).toBe(10 * 4); // 10 pieces of 4 m, 4 vertices each
      expect(Math.min(...road.map((v) => v.z))).toBeCloseTo(20 - ROAD_WIDTH.avenue / 2, 9);
      expect(Math.max(...road.map((v) => v.z))).toBeCloseTo(20 + ROAD_WIDTH.avenue / 2, 9);
      for (const t of tris(d)) expect(faceY(t)).toBeGreaterThan(0);
    }
  });

  it('the width follows the class (10 / 14 / 8 / 6 m)', () => {
    for (const cls of ['avenue', 'highway', 'street', 'service'] as RoadClass[]) {
      const road = vertsAtY(roadCellData(CX, CZ, [edge(2, cls, [[0, 20], [40, 20]])]), ROAD_Y);
      const zs = road.map((v) => v.z);
      expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(ROAD_WIDTH[cls], 9);
    }
  });

  it('a curve keeps its width (mitred corners): a quarter circle of radius 100, highway', () => {
    const pts: [number, number][] = [];
    for (let deg = 0; deg <= 90; deg += 5) pts.push([100 * Math.cos((deg * Math.PI) / 180), 100 * Math.sin((deg * Math.PI) / 180)]);
    const datas = dataOfCells([edge(3, 'highway', pts)], CX, CZ);
    let lo = Infinity;
    let hi = -Infinity;
    for (const d of datas) {
      for (const v of vertsAtY(d, ROAD_Y)) {
        const r = Math.hypot(v.x, v.z);
        lo = Math.min(lo, r);
        hi = Math.max(hi, r);
      }
      for (const t of tris(d)) expect(faceY(t)).toBeGreaterThan(0);
    }
    expect(lo).toBeGreaterThan(92.8);
    expect(hi).toBeLessThan(107.1);
    expect(hi - lo).toBeGreaterThan(14 - 0.3); // about 14 m wide
  });

  it('ribbonSides: the two sides are one width apart and the mitre of a right-angle corner is longer than half the width', () => {
    const { l, r } = ribbonSides([[0, 0], [10, 0], [10, 10]], 10);
    expect(Math.hypot(l[0][0] - r[0][0], l[0][1] - r[0][1])).toBeCloseTo(10, 9);
    expect(Math.hypot(l[1][0] - r[1][0], l[1][1] - r[1][1])).toBeGreaterThan(10);
    expect(Math.hypot(l[1][0] - r[1][0], l[1][1] - r[1][1])).toBeLessThan(10 * 1.5); // limited, no spike
  });
});

describe('bridges', () => {
  it('a bridge edge is not drawn here (S6 draws the deck): no road, no patch, no paint', () => {
    const d = roadCellData(CX, CZ, [edge(4, 'avenue', [[0, 20], [40, 20]], { height: 6, rampLength: 24 })]);
    expect(d.indices.length).toBe(0);
    expect(d.positions.length).toBe(0);
  });
});

describe('one piece of road is in exactly one cell', () => {
  const diag = [edge(5, 'avenue', [[20, 20], [100, 60]])];
  const datas = dataOfCells(diag, CX, CZ);
  it('every 4 m piece is drawn once across the cells (no double geometry)', () => {
    const pieces = samplePolyline(diag[0].points).length - 1;
    const quads = datas.reduce((n, d) => n + vertsAtY(d, ROAD_Y).length / 4, 0);
    expect(quads).toBe(pieces);
  });
  it('every point of the road centre line is covered by a road triangle of some cell', () => {
    const all = datas.flatMap((d) => tris(d).filter((t) => t.every((v) => Math.abs(v.y - ROAD_Y) < 1e-9)));
    const len = Math.hypot(80, 40);
    for (let s = 0; s <= len; s += 1) {
      const x = 20 + (80 * s) / len;
      const z = 20 + (40 * s) / len;
      expect(
        all.some((t) => inTri(x, z, t)),
        `point ${x.toFixed(1)}, ${z.toFixed(1)}`
      ).toBe(true);
    }
  });
});

describe('intersections', () => {
  it('four avenues that meet get ONE round patch (radius 5 m); a patch is drawn at every road end that is inside the cell', () => {
    const edges = [
      edge(6, 'avenue', [[20, 20], [0, 20]]),
      edge(7, 'avenue', [[20, 20], [40, 20]]),
      edge(8, 'avenue', [[20, 20], [20, 0]]),
      edge(9, 'avenue', [[20, 20], [20, 40]]),
    ];
    const d = roadCellData(CX, CZ, edges);
    const patch = vertsAtY(d, PATCH_Y);
    expect(patch.length).toBe(3 * 13); // (20,20), (0,20) and (20,0); the ends at x = 40 and z = 40 belong to the next cells
    expect(patch.filter((v) => Math.abs(Math.hypot(v.x - 20, v.z - 20) - 5) < 1e-9).length).toBe(12);
  });
});

describe('lane markings', () => {
  it('an avenue has white dashes, 3 m paint and 3 m gap, none inside the intersections at the ends', () => {
    const d = roadCellData(CX, CZ, [edge(10, 'avenue', [[0, 20], [40, 20]])]);
    const paint = vertsAtY(d, MARK_Y);
    expect(paint.length).toBeGreaterThan(0);
    const white = rgbOf(MARK_WHITE);
    for (const v of paint) {
      expect(Math.abs(v.z - 20)).toBeLessThanOrEqual(0.075 + 1e-9);
      expect(v.rgb[0]).toBeCloseTo(white[0], 9);
      const m = ((v.x % 6) + 6) % 6; // paint only where x mod 6 is in [0, 3]
      expect(m <= 3 + 1e-9 || m >= 6 - 1e-9).toBe(true);
    }
    expect(Math.min(...paint.map((v) => v.x))).toBeGreaterThanOrEqual(6 - 1e-9);
    expect(Math.max(...paint.map((v) => v.x))).toBeLessThanOrEqual(33 + 1e-9);
  });

  it('a highway has a solid yellow centre line', () => {
    const d = roadCellData(CX, CZ, [edge(11, 'highway', [[0, 20], [40, 20]])]);
    const paint = vertsAtY(d, MARK_Y);
    const yellow = rgbOf(MARK_YELLOW);
    for (const v of paint) expect(v.rgb[0]).toBeCloseTo(yellow[0], 9);
    expect(Math.min(...paint.map((v) => v.x))).toBeCloseTo(8, 9);
    expect(Math.max(...paint.map((v) => v.x))).toBeCloseTo(32, 9);
    // solid: every 4 m between 8 and 32 has paint
    for (let x = 9; x < 32; x += 2) expect(paint.some((v) => Math.abs(v.x - x) < 2.01)).toBe(true);
  });

  it('a service road has no paint', () => {
    expect(vertsAtY(roadCellData(CX, CZ, [edge(12, 'service', [[0, 20], [40, 20]])]), MARK_Y).length).toBe(0);
  });
});

describe('a cell is cheap and well formed', () => {
  const dense = [
    edge(20, 'avenue', [[0, 10], [40, 10]]),
    edge(21, 'avenue', [[0, 30], [40, 30]]),
    edge(22, 'avenue', [[10, 0], [10, 40]]),
    edge(23, 'avenue', [[30, 0], [30, 40]]),
    edge(24, 'highway', [[0, 0], [40, 40]]),
    edge(25, 'street', [[0, 20], [40, 20]]),
    edge(26, 'service', [[20, 0], [20, 40]]),
    edge(27, 'street', [[0, 5], [40, 35]]),
  ];
  it('a crowded cell stays under 1500 triangles; the arrays are consistent', () => {
    const d = roadCellData(CX, CZ, dense);
    expect(triangleCount(d)).toBeGreaterThan(100);
    expect(triangleCount(d)).toBeLessThan(1500);
    expect(d.indices.length % 3).toBe(0);
    expect(d.colors.length).toBe(d.positions.length);
    const n = d.positions.length / 3;
    for (const i of d.indices) {
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(n);
    }
    for (const t of tris(d)) expect(faceY(t)).toBeGreaterThan(0);
  });
  it('the same edges always give the same arrays', () => {
    expect(roadCellData(CX, CZ, dense)).toEqual(roadCellData(CX, CZ, dense));
  });
  it('a cell that no road touches is empty', () => {
    expect(roadCellData(0, 0, dense).indices.length).toBe(0);
  });
});

describe('street lamps', () => {
  it('one avenue piece of 40 m has one lamp, 6.5 m from the centre line', () => {
    const lamps = roadLamps(CX, CZ, [edge(1, 'avenue', [[0, 20], [40, 20]])]);
    expect(lamps.length).toBe(1);
    expect(lamps[0][0]).toBeCloseTo(12, 9);
    expect(Math.abs(lamps[0][1] - 20)).toBeCloseTo(ROAD_WIDTH.avenue / 2 + 1.5, 9);
  });
  it('a long avenue gets a lamp every 24 m, alternating sides, each lamp in exactly one cell', () => {
    const e = edge(2, 'avenue', [[0, 20], [100, 20]]);
    const all = [CX, CX + 1, CX + 2].flatMap((cx) => roadLamps(cx, CZ, [e]));
    expect(all.map((l) => l[0]).sort((a, b) => a - b)).toEqual([12, 36, 60, 84]);
    expect(LAMP_SPACING).toBe(24);
    const sides = all.sort((a, b) => a[0] - b[0]).map((l) => Math.sign(l[1] - 20));
    expect(sides).toEqual([1, -1, 1, -1].map((s) => s * Math.sign(sides[0]) * 1));
  });
  it('a highway has lamps further out; streets, service roads and bridges have none', () => {
    const hw = roadLamps(CX, CZ, [edge(3, 'highway', [[0, 20], [40, 20]])]);
    expect(Math.abs(hw[0][1] - 20)).toBeCloseTo(ROAD_WIDTH.highway / 2 + 1.5, 9);
    expect(roadLamps(CX, CZ, [edge(4, 'street', [[0, 20], [40, 20]])]).length).toBe(0);
    expect(roadLamps(CX, CZ, [edge(5, 'service', [[0, 20], [40, 20]])]).length).toBe(0);
    expect(roadLamps(CX, CZ, [edge(6, 'avenue', [[0, 20], [40, 20]], { height: 6, rampLength: 24 })]).length).toBe(0);
  });
});

describe('IslandRoads (three.js)', () => {
  const source: RoadSource = { roadsInCell: (cx, cz) => (cx === CX && cz === CZ ? [edge(30, 'avenue', [[0, 20], [40, 20]])] : []) };

  it('one merged mesh per cell, null for a cell without roads', () => {
    expect(buildRoadCell(0, 0, source)).toBeNull();
    const mesh = buildRoadCell(CX, CZ, source)!;
    expect(mesh).not.toBeNull();
    const data = roadCellData(CX, CZ, source.roadsInCell(CX, CZ));
    expect(mesh.geometry.getAttribute('position').count).toBe(data.positions.length / 3);
    expect(mesh.geometry.index!.count).toBe(data.indices.length);
    expect(mesh.material).toBe(ROAD_MATERIAL);
    expect(mesh.name).toBe(`roads_${CX}_${CZ}`);
  });

  it('the material is flat vertex colours with a polygon offset; every normal points up; colours are in range', () => {
    expect(ROAD_MATERIAL.vertexColors).toBe(true);
    expect(ROAD_MATERIAL.polygonOffset).toBe(true);
    const g = buildRoadCell(CX, CZ, source)!.geometry;
    const normal = g.getAttribute('normal');
    const color = g.getAttribute('color');
    for (let i = 0; i < normal.count; i++) {
      expect(normal.getY(i)).toBe(1);
      expect(normal.getX(i)).toBe(0);
      for (const c of [color.getX(i), color.getY(i), color.getZ(i)]) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(1);
      }
    }
  });

  it('disposeRoadCell frees the geometry and takes null; roadLampSites asks the same source', () => {
    const mesh = buildRoadCell(CX, CZ, source)!;
    const spy = vi.spyOn(mesh.geometry, 'dispose');
    disposeRoadCell(mesh);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(() => disposeRoadCell(null)).not.toThrow();
    expect(roadLampSites(CX, CZ, source).length).toBe(1);
    expect(roadLampSites(0, 0, source).length).toBe(0);
  });
});

describe('road minimap drawing', () => {
  function fakeCtx() {
    const strokes: { color: string; width: number; moves: number; lines: number; first: [number, number] | null }[] = [];
    let moves = 0;
    let lines = 0;
    let first: [number, number] | null = null;
    const ctx: MapCtx = {
      strokeStyle: '',
      lineWidth: 0,
      lineCap: '',
      lineJoin: '',
      beginPath() {
        moves = 0;
        lines = 0;
        first = null;
      },
      moveTo(x, y) {
        moves++;
        if (!first) first = [x, y];
      },
      lineTo() {
        lines++;
      },
      stroke() {
        strokes.push({ color: String(ctx.strokeStyle), width: ctx.lineWidth, moves, lines, first });
      },
    };
    return { ctx, strokes };
  }
  const edges = [
    edge(40, 'highway', [[0, 20], [100, 20]]),
    edge(41, 'street', [[0, 0], [100, 0]]),
    edge(42, 'avenue', [[0, 10], [100, 10]]),
    edge(43, 'avenue', [[50, -50], [50, 50]], { height: 6, rampLength: 24 }),
  ];
  const view = { toPx: (x: number, z: number): [number, number] => [x * 0.5, z * 0.5], scale: 0.5 };

  it('one stroke per class, smallest first, then each bridge as a dark outline under a light deck; width = metres x zoom', () => {
    const { ctx, strokes } = fakeCtx();
    drawRoadsOnMap(ctx, edges, view);
    expect(strokes.map((s) => s.width)).toEqual([4, 5, 7, 8, 5]); // street 8 m, avenue 10 m, highway 14 m, bridge outline, bridge deck
    expect(strokes.map((s) => s.color)).toEqual([MAP_ROAD_STYLE.street.color, MAP_ROAD_STYLE.avenue.color, MAP_ROAD_STYLE.highway.color, MAP_BRIDGE_OUTLINE, MAP_BRIDGE_COLOR]);
    expect(strokes[0].first).toEqual([0, 0]);
    expect(strokes[0].moves).toBe(1);
    expect(strokes[0].lines).toBe(1);
    expect(ctx.lineCap).toBe('round');
  });

  it('far away (tiny zoom) a road is still a line of the minimum width', () => {
    const { ctx, strokes } = fakeCtx();
    drawRoadsOnMap(ctx, edges.slice(0, 3), { ...view, scale: 0.01 });
    expect(strokes.map((s) => s.width)).toEqual([MAP_ROAD_STYLE.street.minPx, MAP_ROAD_STYLE.avenue.minPx, MAP_ROAD_STYLE.highway.minPx]);
  });

  it('edges completely outside the visible rectangle are not drawn; nothing is drawn for no edges', () => {
    const a = fakeCtx();
    drawRoadsOnMap(a.ctx, edges, { ...view, bounds: { minX: 200, maxX: 300, minZ: 200, maxZ: 300 } });
    expect(a.strokes.length).toBe(0);
    const b = fakeCtx();
    drawRoadsOnMap(b.ctx, [], view);
    expect(b.strokes.length).toBe(0);
  });
});
