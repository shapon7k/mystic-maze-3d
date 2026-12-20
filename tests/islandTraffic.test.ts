import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildIsland } from '../src/story/IslandBuilder';
import { OpenWorld } from '../src/story/OpenWorld';
import { CITY } from '../src/story/cityConstants';
import { DOWNTOWN_CIRCUIT } from '../src/story/race';
import { TrafficSim, TRAFFIC_COUNT, LANE, SPAWN_MIN, SPAWN_MAX, DESPAWN, JACK_TIME } from '../src/story/islandTrafficSim';
import { LifeSim, LIFE_COUNT, HIT_TIME, SHOW, SIDEWALK_GAP } from '../src/story/islandLifeSim';
import { createIslandTraffic } from '../src/story/IslandTraffic';
import { ROAD_WIDTH } from '../src/world';
import { buildRoadGraph, nearestRoad, pointOnEdge } from '../src/world/roadGraph';

/** The hero stands in the middle of a Downtown block (x 0..40, z 0..40 has no road in it), so he is never in a lane. */
const HERO: [number, number] = [20, 20];
const bridgeMid = () => {
  const e = buildRoadGraph().edges.find((q) => q.bridge)!;
  return pointOnEdge(e, 0.5);
};

describe('traffic on the road graph (islandTrafficSim.ts)', () => {
  it('fills the pool a few frames after the start, on roads 70 to 170 m from the hero', () => {
    const sim = new TrafficSim({ seed: 1 });
    sim.focus(...HERO);
    for (let i = 0; i < 8; i++) sim.update(i * 0.1);
    const active = sim.cars.filter((c) => c.active);
    expect(active.length).toBe(TRAFFIC_COUNT);
    for (const c of active) {
      const d = Math.hypot(c.x - HERO[0], c.z - HERO[1]);
      expect(d).toBeGreaterThan(SPAWN_MIN - 10);
      expect(d).toBeLessThan(SPAWN_MAX + 10);
    }
  });

  it('a 10 minute run: every car stays on a road in its lane, never in the sea or the river, and nothing piles up', () => {
    const v = buildIsland();
    const sim = new TrafficSim({ seed: 2 });
    sim.focus(...HERO);
    let samples = 0;
    let close = 0;
    let maxWait = 0;
    for (let step = 0; step <= 6000; step++) {
      sim.update(step * 0.1);
      if (step < 50 || step % 5 !== 0) continue;
      const live = sim.cars.filter((c) => c.active);
      expect(live.length).toBe(TRAFFIC_COUNT);
      for (const c of live) {
        const r = nearestRoad(c.x, c.z);
        expect(r.dist).toBeLessThanOrEqual(LANE.highway + 2.5); // in its lane (a little more while it eases round a corner)
        expect(v.blockedAt!(c.x, c.z, 0), `car ${c.id} at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`).toBe(false);
        maxWait = Math.max(maxWait, c.waited);
      }
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          samples++;
          if (Math.hypot(live[i].x - live[j].x, live[i].z - live[j].z) < 2) close++;
        }
      }
    }
    expect(close / samples).toBeLessThan(0.001); // no pile-up
    expect(maxWait).toBeLessThan(15); // no crossing locks up
    v.dispose();
  });

  it('is deterministic for a seed', () => {
    const a = new TrafficSim({ seed: 9 });
    const b = new TrafficSim({ seed: 9 });
    a.focus(...HERO);
    b.focus(...HERO);
    for (let i = 0; i < 600; i++) {
      a.update(i * 0.1);
      b.update(i * 0.1);
    }
    expect(a.cars.every((c, i) => c.x === b.cars[i].x && c.z === b.cars[i].z)).toBe(true);
  });

  it('a car stops in front of the hero standing in its lane', () => {
    const sim = new TrafficSim({ seed: 5 });
    sim.focus(...HERO);
    for (let i = 0; i < 100; i++) sim.update(i * 0.1);
    // a car in the middle of its road (not near the end, where it would turn away from the hero and drive on)
    const c = sim.cars.find((q) => q.active && q.len - q.s > 28)!;
    const hx = c.x - Math.sin(c.h) * 12;
    const hz = c.z - Math.cos(c.h) * 12;
    sim.focus(hx, hz);
    let closest = 99;
    for (let i = 0; i < 80; i++) {
      sim.update(10 + i * 0.1);
      closest = Math.min(closest, Math.hypot(c.x - hx, c.z - hz));
    }
    expect(c.ease).toBeLessThan(0.1);
    expect(closest).toBeGreaterThan(3);
  });

  it('the quiet zone hides the traffic and a carjacked car is out for JACK_TIME seconds', () => {
    const sim = new TrafficSim({ seed: 2 });
    sim.focus(...HERO);
    for (let i = 0; i < 100; i++) sim.update(i * 0.1);
    expect(sim.cars.filter((c) => sim.isLive(c)).length).toBe(TRAFFIC_COUNT);
    sim.setQuiet([-2000, -2000, 2000, 2000]);
    expect(sim.cars.filter((c) => sim.isLive(c)).length).toBe(0);
    sim.setQuiet(null);
    sim.jack(0);
    expect(sim.isLive(sim.cars[0])).toBe(false);
    sim.update(10 + JACK_TIME + 1);
    expect(sim.isLive(sim.cars[0]) || !sim.cars[0].active).toBe(true);
  });

  it('cars drive over the bridges too', () => {
    const mid = bridgeMid();
    const sim = new TrafficSim({ seed: 8 });
    sim.focus(mid.x, mid.z);
    let frames = 0;
    for (let i = 0; i < 12000; i++) {
      sim.update(i * 0.1);
      for (const c of sim.cars) if (c.active && c.edge!.bridge) frames++;
    }
    expect(frames).toBeGreaterThan(0);
  });

  it('when the hero jumps far away the cars follow him (nothing stays behind)', () => {
    const sim = new TrafficSim({ seed: 4 });
    sim.focus(...HERO);
    for (let i = 0; i < 50; i++) sim.update(i * 0.1);
    const mid = bridgeMid();
    sim.focus(mid.x, mid.z);
    for (let i = 50; i < 120; i++) sim.update(i * 0.1);
    expect(sim.cars.every((c) => !c.active || Math.hypot(c.x - mid.x, c.z - mid.z) <= DESPAWN + 15)).toBe(true);
    expect(sim.cars.filter((c) => c.active).length).toBeGreaterThan(8);
  });
});

describe('the traffic cars as meshes (IslandTraffic.ts)', () => {
  it('sit on the ground, and climb onto a bridge deck', () => {
    const v = buildIsland();
    const mid = bridgeMid();
    const tr = createIslandTraffic({ heightAt: v.heightAt!, seed: 3 });
    tr.focus(mid.x, mid.z);
    let maxY = 0;
    for (let i = 0; i < 12000; i++) {
      tr.update(i * 0.1);
      for (const c of tr.sim.cars) {
        if (!tr.sim.isLive(c)) continue;
        const g = tr.group.getObjectByName('car ' + c.id)!;
        expect(g.visible).toBe(true);
        expect(Math.abs(g.position.y - v.heightAt!(c.x, c.z))).toBeLessThan(1e-6);
        maxY = Math.max(maxY, g.position.y);
      }
    }
    expect(maxY).toBeGreaterThan(2); // a car was on a deck
    expect(tr.cars().length).toBe(TRAFFIC_COUNT);
    tr.dispose();
    v.dispose();
  });
});

describe('citizens on the road graph (islandLifeSim.ts)', () => {
  it('walk on the sidewalks, never in the water, and the pool refills near the hero', () => {
    const v = buildIsland();
    const sim = new LifeSim({ seed: 1 });
    sim.focus(...HERO);
    for (let step = 0; step <= 6000; step++) {
      sim.update(step * 0.1);
      if (step < 40 || step % 5 !== 0) continue;
      expect(sim.walkers.filter((w) => w.active).length).toBeGreaterThanOrEqual(LIFE_COUNT - 1);
      for (const w of sim.walkers) {
        if (!w.active) continue;
        const r = nearestRoad(w.x, w.z);
        expect(r.dist).toBeLessThanOrEqual(ROAD_WIDTH[r.edge.cls] / 2 + SIDEWALK_GAP + 1);
        expect(v.blockedAt!(w.x, w.z, 0)).toBe(false);
      }
    }
    v.dispose();
  });

  it('also walk over a bridge deck without leaving it', () => {
    const v = buildIsland();
    const mid = bridgeMid();
    const sim = new LifeSim({ seed: 2 });
    sim.focus(mid.x, mid.z);
    let onBridge = 0;
    for (let i = 0; i < 9000; i++) {
      sim.update(i * 0.1);
      for (const w of sim.walkers) {
        if (!w.active) continue;
        expect(v.blockedAt!(w.x, w.z, 0)).toBe(false);
        if (w.edge!.bridge) onBridge++;
      }
    }
    expect(onBridge).toBeGreaterThan(0);
    v.dispose();
  });

  it('a hit person is out for HIT_TIME seconds, a scare makes people run, and in the rain everybody is indoors', () => {
    const sim = new LifeSim({ seed: 3 });
    sim.focus(...HERO);
    for (let i = 0; i < 100; i++) sim.update(i * 0.1);
    const w = sim.walkers.find((q) => q.active)!;
    expect(sim.isLive(w)).toBe(true);
    w.mind.scare(sim.now);
    sim.update(sim.now + 0.1);
    expect(['panic', 'flee']).toContain(w.mood);
    sim.hit(w.id);
    expect(sim.isLive(w)).toBe(false);
    sim.update(sim.now + HIT_TIME + 1);
    expect(sim.isLive(w) || !w.active).toBe(true);
    const live = sim.walkers.filter((q) => sim.isLive(q)).length;
    expect(live).toBeGreaterThan(0);
    sim.setRain(0.8);
    expect(sim.walkers.filter((q) => sim.isLive(q)).length).toBe(0);
    sim.setRain(0);
    expect(sim.walkers.filter((q) => sim.isLive(q)).length).toBe(live);
    expect(SHOW).toBeGreaterThan(SPAWN_MIN_PEOPLE);
  });
});
const SPAWN_MIN_PEOPLE = 25;

describe('the island Village has traffic and people, and OpenWorld uses them', () => {
  const scene = new THREE.Scene();
  const v = buildIsland();
  scene.add(v.group);
  v.focus!(...HERO);
  for (let t = 0; t < 6; t += 0.1) v.update(t);

  it('gives the director the Village interface of the city: traffic, peds, movers, quiet zone, rain', () => {
    expect(v.traffic!().length).toBe(TRAFFIC_COUNT);
    expect(v.traffic!().filter((c) => c.live).length).toBeGreaterThan(8);
    expect(v.peds!().length).toBe(LIFE_COUNT);
    expect(v.movers!().length).toBeGreaterThan(8);
    v.setQuietZone!([-2000, -2000, 2000, 2000]);
    expect(v.traffic!().filter((c) => c.live).length).toBe(0);
    v.setQuietZone!(null);
    expect(v.traffic!().filter((c) => c.live).length).toBeGreaterThan(8);
    expect(v.cityLayout).toBe(false);
    expect(v.colliders.length).toBeGreaterThanOrEqual(10); // the traffic adds no collider
  });

  it('a carjack takes a live traffic car out of traffic and gives one star', () => {
    const w = new OpenWorld(scene, v, { toast: () => {}, sfx: () => {}, ui: () => {} });
    const c = v.traffic!().find((q) => q.live)!;
    const i = w.nearTraffic(c.x, c.z, 3);
    expect(i).toBeGreaterThanOrEqual(0);
    const got = w.jack(i);
    expect(got).not.toBeNull();
    expect(w.stars).toBe(1);
    expect(v.traffic!()[i].live).toBe(false);
    w.dispose();
  });

  it('the police start on a road and are never in the sea or the river', () => {
    const w = new OpenWorld(scene, v, { toast: () => {}, sfx: () => {}, ui: () => {} });
    w.crime(2);
    let seen = 0;
    for (let t = 0; t < 40; t += 0.05) {
      v.update(6 + t);
      w.update(0.05, { x: HERO[0], z: HERO[1] }, null);
      for (const p of w.policeAt()) {
        seen++;
        expect(v.blockedAt!(p.x, p.z, 0)).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(0);
    w.dispose();
  });

  it('the Downtown Circuit lies on the Downtown avenues of the island and its race starts', () => {
    const corners = DOWNTOWN_CIRCUIT.corners;
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s <= len; s += 10) {
        const x = a[0] + ((b[0] - a[0]) * s) / len;
        const z = a[1] + ((b[1] - a[1]) * s) / len;
        expect(nearestRoad(x, z).dist, `the circuit at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBeLessThan(0.7);
      }
    }
    const w = new OpenWorld(scene, v, { toast: () => {}, sfx: () => {}, ui: () => {} });
    expect(w.landmarks.map((l) => l.id)).toEqual(['race']);
    w.update(0.05, { x: w.race.start.x, z: w.race.start.z }, 8);
    expect(w.race.phase).not.toBe('idle');
    // while the race runs the traffic is off the circuit
    w.update(0.05, { x: w.race.start.x, z: w.race.start.z }, 8);
    const xs = corners.map((c) => c[0]);
    const zs = corners.map((c) => c[1]);
    const pad = CITY.roadHalf + 8;
    for (const c of v.traffic!()) {
      const inside = c.x >= Math.min(...xs) - pad && c.x <= Math.max(...xs) + pad && c.z >= Math.min(...zs) - pad && c.z <= Math.max(...zs) + pad;
      expect(c.live && inside).toBe(false);
    }
    w.dispose();
  });
});
