import { describe, it, expect } from 'vitest';
import { WORLD, buildLots, lotCentre, lotOfSite, ZONE_NAMES } from '../src/world';
import { fitView, mapScale, mapToWorld, worldToMap } from '../src/world/mapCoords';
import { MAP_MAX_H, MAP_MAX_W, mapCanvasSize, renderWorldMap, worldMapData, type RenderCtx } from '../src/map/mapRender';
import { SAME_PLACE, SITE_MARKERS, buildMarkers, markerAt, placeMarkers } from '../src/map/mapMarkers';
import {
  ZOOM_MAX, ZOOM_MIN, centreOn, getWaypoint, initialView, limitView, panBy, pinch, scaleBar, setWaypoint, subscribeWaypoint, toggleWaypoint, zoomAt,
} from '../src/map/mapController';

const near = (a: [number, number], b: [number, number], tol = 1e-6) => {
  expect(a[0]).toBeCloseTo(b[0], -Math.log10(tol));
  expect(a[1]).toBeCloseTo(b[1], -Math.log10(tol));
};

describe('2D map (S10): the picture', () => {
  it('the offscreen picture is at most 2048 x 1434 and keeps the proportions of the world', () => {
    const s = mapCanvasSize();
    expect(s.width).toBeLessThanOrEqual(MAP_MAX_W);
    expect(s.height).toBeLessThanOrEqual(MAP_MAX_H);
    expect(s.width / s.height).toBeCloseTo(WORLD.width / WORLD.depth, 2);
    const small = mapCanvasSize(512, 512);
    expect(small.width).toBe(512);
    expect(small.height).toBe(Math.floor(WORLD.depth * (512 / WORLD.width)));
  });

  function recorder() {
    const log: { op: string; args: unknown[]; fill: unknown; stroke: unknown }[] = [];
    const state: Record<string, unknown> = { fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '', font: '', textAlign: '', textBaseline: '' };
    const ctx = new Proxy(state, {
      get(t, k: string) {
        if (k in t) return t[k];
        return (...args: unknown[]) => {
          log.push({ op: k, args, fill: t.fillStyle, stroke: t.strokeStyle });
        };
      },
      set(t, k: string, v) {
        t[k] = v;
        return true;
      },
    }) as unknown as RenderCtx;
    return { ctx, log };
  }

  it('draws the sea first over the whole canvas, then the land, the roads, the lots and the district names', () => {
    const size = mapCanvasSize(1024, 717);
    const { ctx, log } = recorder();
    const res = renderWorldMap(ctx, size);
    expect(log[0].op).toBe('fillRect');
    expect(log[0].args).toEqual([0, 0, size.width, size.height]);
    expect(log[0].fill).toBe('#1d4f7a');
    expect(log.filter((l) => l.op === 'clip')).toHaveLength(1);
    expect(log.filter((l) => l.op === 'save')).toHaveLength(log.filter((l) => l.op === 'restore').length);
    expect(res.lots).toBe(buildLots().length);
    expect(res.roads).toBe(worldMapData().roads.length);
    const texts = log.filter((l) => l.op === 'fillText').map((l) => l.args[0]);
    for (const z of ['downtown', 'industrial', 'port', 'airport', 'military', 'villas', 'hills', 'mountain', 'forest', 'beach', 'lighthouse'] as const) expect(texts).toContain(ZONE_NAMES[z]);
    expect(texts).not.toContain('Sea');
  });

  it('every coordinate it draws is a finite number and the lots lie inside the picture', () => {
    const size = mapCanvasSize(1024, 717);
    const { ctx, log } = recorder();
    renderWorldMap(ctx, size);
    for (const l of log) for (const a of l.args) if (typeof a === 'number') expect(Number.isFinite(a), l.op).toBe(true);
    const lotsDrawn = log.filter((l) => l.op === 'fillRect' && l.fill === '#4a5160');
    expect(lotsDrawn).toHaveLength(buildLots().length);
    for (const l of lotsDrawn) {
      const [x, y, w, h] = l.args as number[];
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(size.width + 1);
      expect(y + h).toBeLessThanOrEqual(size.height + 1);
    }
  });

  it('the river and the lake are filled with the water colour', () => {
    const { ctx, log } = recorder();
    renderWorldMap(ctx, mapCanvasSize(1024, 717));
    expect(log.filter((l) => l.op === 'fill' && l.fill === '#2f86bd')).toHaveLength(2);
  });
});

describe('2D map (S10): the controls', () => {
  const v0 = () => initialView(900, 560);

  it('the first view shows the whole island, north up', () => {
    const v = v0();
    expect(v.zoom).toBe(1);
    expect(v.rotation).toBe(0);
    const [x, y] = worldToMap(WORLD.minX, WORLD.minZ, v);
    expect(x).toBeGreaterThanOrEqual(-0.01);
    expect(y).toBeGreaterThanOrEqual(-0.01);
    const [x2, y2] = worldToMap(WORLD.maxX, WORLD.maxZ, v);
    expect(x2).toBeLessThanOrEqual(900.01);
    expect(y2).toBeLessThanOrEqual(560.01);
  });

  it('screen and world coordinates round-trip at any pan and zoom', () => {
    for (const z of [1, 2.5, 8]) {
      const v = { ...v0(), zoom: z, centreX: 120, centreZ: -80 };
      for (const [x, zz] of [[0, 0], [-500, 300], [640, -400]]) near(mapToWorld(...worldToMap(x, zz, v), v), [x, zz], 1e-4);
    }
  });

  it('panBy keeps the point under the finger under it', () => {
    const v = { ...v0(), zoom: 3, centreX: 0, centreZ: 0 };
    const [wx, wz] = mapToWorld(300, 200, v);
    const moved = panBy(v, 50, -30);
    near(worldToMap(wx, wz, moved), [350, 170], 1e-4);
  });

  it('zoomAt keeps the point under the cursor where it is and respects the zoom limits', () => {
    const v = { ...v0(), zoom: 2, centreX: 50, centreZ: 20 };
    const [wx, wz] = mapToWorld(640, 120, v);
    const z = zoomAt(v, 640, 120, 1.5);
    expect(z.zoom).toBeCloseTo(3);
    near(worldToMap(wx, wz, z), [640, 120], 1e-3);
    expect(zoomAt(v, 100, 100, 1000).zoom).toBe(ZOOM_MAX);
    expect(zoomAt(v, 100, 100, 0.0001).zoom).toBe(ZOOM_MIN);
  });

  it('the view cannot be dragged away: the centre stays within 120 m of the island', () => {
    let v = v0();
    for (let i = 0; i < 200; i++) v = panBy(v, 400, 400);
    expect(v.centreX).toBeLessThanOrEqual(WORLD.maxX + 120.001);
    expect(v.centreX).toBeGreaterThanOrEqual(WORLD.minX - 120.001);
    expect(v.centreZ).toBeLessThanOrEqual(WORLD.maxZ + 120.001);
    expect(v.centreZ).toBeGreaterThanOrEqual(WORLD.minZ - 120.001);
    expect(limitView({ ...v0(), zoom: 99 }).zoom).toBe(ZOOM_MAX);
    expect(limitView({ ...v0(), zoom: 0.1 }).zoom).toBe(ZOOM_MIN);
  });

  it('a pinch that spreads the fingers zooms in, one that closes them zooms out, and the middle follows the fingers', () => {
    const v = { ...v0(), zoom: 2 };
    const out = pinch(v, [[300, 300], [400, 300]], [[250, 300], [450, 300]]);
    expect(out.zoom).toBeCloseTo(4);
    const inn = pinch(v, [[250, 300], [450, 300]], [[300, 300], [400, 300]]);
    expect(inn.zoom).toBeCloseTo(1);
    const [wx, wz] = mapToWorld(350, 300, v);
    const drag = pinch(v, [[300, 300], [400, 300]], [[330, 320], [430, 320]]); // same distance, moved by (30, 20)
    near(worldToMap(wx, wz, drag), [380, 320], 1e-3);
  });

  it('centreOn puts a world point in the middle', () => {
    const v = centreOn(v0(), 100, -200, 3);
    near(worldToMap(100, -200, v), [450, 280], 1e-4);
    expect(v.zoom).toBe(3);
  });

  it('the scale bar is a round number of metres no longer than the box', () => {
    for (const zoom of [1, 1.7, 3, 8]) {
      const bar = scaleBar({ ...v0(), zoom }, 120);
      expect(bar.pixels).toBeLessThanOrEqual(120.0001);
      expect(bar.pixels).toBeGreaterThan(30);
      const lead = bar.metres / Math.pow(10, Math.floor(Math.log10(bar.metres)));
      expect([1, 2, 5]).toContain(Math.round(lead));
      expect(bar.pixels).toBeCloseTo(bar.metres * mapScale({ ...v0(), zoom }), 4);
    }
    expect(fitView(900, 560).zoom).toBe(1);
  });
});

describe('2D map (S10): the waypoint', () => {
  it('a tap sets it, a second tap on it removes it, a tap far from it moves it, a tap off the island does nothing', () => {
    const a = toggleWaypoint(null, 100, -50);
    expect(a).toEqual({ x: 100, z: -50 });
    expect(toggleWaypoint(a, 105, -52)).toBeNull();
    expect(toggleWaypoint(a, 300, 200)).toEqual({ x: 300, z: 200 });
    expect(toggleWaypoint(a, WORLD.maxX + 50, 0)).toBe(a);
    expect(toggleWaypoint(null, 0, WORLD.minZ - 1)).toBeNull();
  });

  it('the shared waypoint tells its listeners and can be removed', () => {
    const seen: (unknown)[] = [];
    const off = subscribeWaypoint((w) => seen.push(w));
    setWaypoint({ x: 10, z: 20 });
    expect(getWaypoint()).toEqual({ x: 10, z: 20 });
    setWaypoint(null);
    expect(getWaypoint()).toBeNull();
    off();
    setWaypoint({ x: 1, z: 1 });
    setWaypoint(null);
    expect(seen).toEqual([{ x: 10, z: 20 }, null]);
  });
});

describe('2D map (S10): the markers', () => {
  it('every named lot with a known site is a place marker, at the centre of its lot', () => {
    const places = placeMarkers();
    for (const site of Object.keys(SITE_MARKERS)) {
      const lot = lotOfSite(site);
      if (!lot) continue;
      const m = places.find((p) => p.id === `site:${site}`);
      expect(m, site).toBeDefined();
      expect([m!.x, m!.z]).toEqual(lotCentre(lot));
    }
    expect(places.find((p) => p.id === 'site:helipad')!.kind).toBe('helipad');
    expect(places.length).toBeGreaterThanOrEqual(10);
  });

  it('the game landmarks win over the lot of the same place, open goals and the waypoint are added, finished goals are not', () => {
    const school = lotCentre(lotOfSite('school')!);
    const ms = buildMarkers(
      [{ id: 'school', label: 'School', x: school[0] + 3, z: school[1], icon: 'S' }],
      [
        { x: 1, z: 2, done: false, current: true, label: 'Go' },
        { x: 3, z: 4, done: true, current: false, label: 'Old' },
        { x: 5, z: 6, done: false, current: false, label: 'Later' },
      ],
      { x: 9, z: 9 },
    );
    expect(ms.filter((m) => m.label === 'School')).toHaveLength(1);
    expect(ms.find((m) => m.id === 'landmark:school')).toBeDefined();
    expect(ms.find((m) => m.id === 'site:school')).toBeUndefined();
    expect(ms.filter((m) => m.kind === 'mission').map((m) => m.id)).toEqual(['goal:current', 'goal:2']);
    expect(ms.find((m) => m.kind === 'waypoint')).toMatchObject({ x: 9, z: 9 });
    expect(SAME_PLACE).toBeGreaterThan(10);
  });

  it('a tap picks the marker under it; a mission or the waypoint wins over a place on top of each other', () => {
    const v = { ...initialView(900, 560), zoom: 2, centreX: 0, centreZ: 0 };
    const ms = [
      { id: 'a', kind: 'place' as const, label: 'A', x: 0, z: 0, icon: '' },
      { id: 'b', kind: 'mission' as const, label: 'B', x: 2, z: 0, icon: '' },
      { id: 'c', kind: 'place' as const, label: 'C', x: 300, z: 0, icon: '' },
    ];
    const [px, py] = worldToMap(0, 0, v);
    expect(markerAt(ms, px, py, v)!.id).toBe('b');
    const [cx, cy] = worldToMap(300, 0, v);
    expect(markerAt(ms, cx + 5, cy, v)!.id).toBe('c');
    expect(markerAt(ms, cx + 100, cy, v)).toBeNull();
  });
});
