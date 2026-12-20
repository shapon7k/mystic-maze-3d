import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildLots, isLand, coastDistance, lotOfSite, START, BEACH_BAND } from '../src/world';
import { hillHeight, MOUNTAIN_RECT, MOUNTAIN_BLOCK } from '../src/world/terrain';
import { buildRoadGraph } from '../src/world/roadGraph';
import { buildIsland } from '../src/story/IslandBuilder';
import { islandAirportPlan, PLANE_OFFSET } from '../src/story/islandAirportPlan';
import { AIRPORT, airportColliders, airportRects } from '../src/story/AirportBuilder';
import { AirTraffic, airOffset, airTrafficPose } from '../src/story/AirTraffic';

describe('Island airport (S9)', () => {
  const plan = islandAirportPlan();

  it('the model fits inside the reserved airport lot and on dry, flat land', () => {
    const lot = lotOfSite('airport')!;
    const [x0, z0, x1, z1] = plan.rect;
    expect(x0).toBeGreaterThanOrEqual(lot.x0);
    expect(x1).toBeLessThanOrEqual(lot.x1);
    expect(z0).toBeGreaterThanOrEqual(lot.z0);
    expect(z1).toBeLessThanOrEqual(lot.z1);
    for (let x = x0; x <= x1; x += 8) for (let z = z0; z <= z1; z += 8) {
      expect(isLand(x, z)).toBe(true);
      expect(coastDistance(x, z)).toBeGreaterThan(BEACH_BAND);
      expect(hillHeight(x, z)).toBe(0);
    }
  });

  it('no road crosses the airport and the lot is the only one there', () => {
    const [x0, z0, x1, z1] = plan.rect;
    for (const e of buildRoadGraph().edges as { points: number[][] }[]) {
      for (let i = 0; i < e.points.length - 1; i++) {
        const [a, b] = [e.points[i], e.points[i + 1]];
        const hit = Math.max(a[0], b[0]) + 6 > x0 && Math.min(a[0], b[0]) - 6 < x1 && Math.max(a[1], b[1]) + 6 > z0 && Math.min(a[1], b[1]) - 6 < z1;
        expect(hit).toBe(false);
      }
    }
    expect(buildLots().filter((l) => l.site === 'airport')).toHaveLength(1);
  });

  it('colliders are the old ones moved: same boxes, shifted by (centre - old centre)', () => {
    const old = airportColliders();
    const dx = plan.centre[0] - AIRPORT.center[0];
    const dz = plan.centre[1] - AIRPORT.center[1];
    expect(plan.colliders).toHaveLength(old.length);
    plan.colliders.forEach((c, i) => {
      expect(c.minX).toBeCloseTo(old[i].minX + dx, 6);
      expect(c.maxZ).toBeCloseTo(old[i].maxZ + dz, 6);
    });
    expect(airportRects()).toEqual(airportRects(AIRPORT.center)); // the old city is unchanged
    expect(plan.rects).toHaveLength(3);
    for (const c of plan.colliders) {
      expect(c.minX).toBeGreaterThan(plan.rect[0] - 1);
      expect(c.maxX).toBeLessThan(plan.rect[2] + 1);
    }
  });

  it('the parked plane stands on the runway side, like the old one', () => {
    expect(plan.plane.x - plan.centre[0]).toBe(PLANE_OFFSET[0]);
    expect(plan.plane.z - plan.centre[1]).toBe(PLANE_OFFSET[1]);
    expect(plan.plane.z).toBeLessThan(plan.rect[3]);
    expect(plan.plane.z).toBeGreaterThan(plan.centre[1]);
  });

  it('AI planes: the old city keeps its path, the island moves the whole circuit with the airport', () => {
    expect(airOffset()).toEqual([0, 0]);
    const off = airOffset({ x: plan.centre[0], z: plan.centre[1] });
    expect(off).toEqual([plan.centre[0], plan.centre[1] - 241]);
    for (const t of [0, 20, 55, 90, 140]) {
      const a = airTrafficPose(t);
      const b = airTrafficPose(t, off);
      expect(b.x - a.x).toBeCloseTo(off[0], 6);
      expect(b.z - a.z).toBeCloseTo(off[1], 6);
      expect(b.y).toBeCloseTo(a.y, 6);
    }
    // the ground part of the circuit (y = 0) rolls along the island runway
    const start = airTrafficPose(0, off);
    expect(start.y).toBe(0);
    expect(Math.abs(start.z - (plan.centre[1] + 31))).toBeLessThan(2);
    const air = new AirTraffic(new THREE.Scene(), 2, off);
    air.update(0.1);
    expect(air.planes[0].position.x).toBeCloseTo(airTrafficPose(0.1, off).x, 0);
    air.dispose();
  });

  it('the island Village carries the airport (centre, parked plane prop, minimap footprints, landmark)', () => {
    const v = buildIsland();
    expect(v.airport).toEqual({ x: plan.centre[0], z: plan.centre[1] });
    expect(v.props.plane).toBeDefined();
    expect(v.props.plane.position.x).toBeCloseTo(plan.plane.x, 6);
    expect(v.props.plane.userData.heading).toBeCloseTo(plan.plane.heading, 6);
    expect(v.landmarks!.some((l) => l.id === 'plane' && Math.hypot(l.x - plan.plane.x, l.z - plan.plane.z) < 1)).toBe(true);
    for (const r of plan.rects) expect(v.map!.buildings.some((b) => b[0] === r[0] && b[1] === r[1])).toBe(true);
    for (const c of plan.colliders) expect(v.colliders.some((k) => k.minX === c.minX && k.maxZ === c.maxZ)).toBe(true);
    v.dispose();
  });
});

describe('Island mountains are a wall (S9)', () => {
  const v = buildIsland();
  const [mx0, mx1, mz0, mz1] = MOUNTAIN_RECT; // [minX, maxX, minZ, maxZ]

  it('every point steeper than the wall height is blocked, every flat one in the district is not', () => {
    let high = 0;
    let flatOpen = 0;
    for (let x = mx0; x <= mx1; x += 5) for (let z = mz0; z <= mz1; z += 5) {
      const h = hillHeight(x, z);
      if (h > MOUNTAIN_BLOCK) {
        high++;
        expect(v.blockedAt!(x, z, 0), `${x},${z} h=${h}`).toBe(true);
      } else if (h === 0 && coastDistanceOk(x, z)) {
        flatOpen++;
        expect(v.blockedAt!(x, z, 0), `${x},${z}`).toBe(false);
      }
    }
    expect(high).toBeGreaterThan(200); // the massif really is blocked in many places
    expect(flatOpen).toBeGreaterThan(50); // and the pass, the roads and the flat foot stay open
  });

  it('the start, the airport and the roads of the mountains are not blocked', () => {
    expect(v.blockedAt!(START.x, START.z, 0)).toBe(false);
    const plan = islandAirportPlan();
    expect(v.blockedAt!(plan.centre[0], plan.centre[1], 0)).toBe(false);
    for (const e of buildRoadGraph().edges as { points: number[][] }[]) {
      for (const [x, z] of e.points) {
        if (x < mx0 || x > mx1 || z < mz0 || z > mz1) continue;
        expect(hillHeight(x, z)).toBe(0);
        if (coastDistanceOk(x, z)) expect(v.blockedAt!(x, z, 0)).toBe(false);
      }
    }
  });

  it('the wall is not too low: the hills peak well above it', () => {
    let peak = 0;
    for (let x = mx0; x <= mx1; x += 5) for (let z = mz0; z <= mz1; z += 5) peak = Math.max(peak, hillHeight(x, z));
    expect(peak).toBeGreaterThan(MOUNTAIN_BLOCK * 2);
  });
});

const coastDistanceOk = (x: number, z: number) => coastDistance(x, z) > 14;
