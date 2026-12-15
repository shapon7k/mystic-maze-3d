import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { OpenWorld, WorldUi } from '../src/story/OpenWorld';
import { buildCity } from '../src/story/CityBuilder';

function setup() {
  const scene = new THREE.Scene();
  const city = buildCity();
  scene.add(city.group);
  const toasts: string[] = [];
  let ui: WorldUi | null = null;
  const w = new OpenWorld(scene, city, { toast: (t) => toasts.push(t), sfx: () => {}, ui: (u) => (ui = u) });
  const run = (sec: number, hero: { x: number; z: number }, car: number | null) => {
    for (let t = 0; t < sec; t += 0.05) {
      city.update(t);
      w.update(0.05, hero, car);
    }
  };
  return { city, w, toasts, run, ui: () => ui };
}

describe('Open world systems', () => {
  it('exposes traffic and pedestrians and lets a traffic car be jacked', () => {
    const { city, w } = setup();
    city.update(1);
    expect(city.traffic!().length).toBe(12);
    expect(new Set(city.traffic!().map((c) => c.style)).size).toBeGreaterThan(1);
    const c = city.traffic!()[0];
    const i = w.nearTraffic(c.x, c.z, 1);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(w.jack(i)).toBeTruthy();
    expect(w.stars).toBe(1);
    expect(city.traffic!()[i].live).toBe(false);
    expect(w.jack(i)).toBeNull();
  });

  it('a hit pedestrian raises the wanted level and police show up', () => {
    const { city, w, run } = setup();
    city.update(1);
    const p = city.peds!().find((q) => q.live)!;
    run(0.1, { x: p.x, z: p.z }, 10);
    expect(w.stars).toBeGreaterThanOrEqual(1);
    run(8, { x: p.x, z: p.z }, 10);
    expect(w.copCount).toBeGreaterThanOrEqual(1);
    const cop = w.policeAt()[0];
    expect(Math.hypot(cop.x - p.x, cop.z - p.z)).toBeLessThan(80);
  });

  it('police that reach a standing hero bust him and take a fine', () => {
    const { w, run } = setup();
    w.cash = 500;
    w.crime(2);
    const hero = { x: -17, z: 6 };
    run(60, hero, null);
    expect(w.takeBusted()).toBe(200);
    expect(w.cash).toBe(300);
    expect(w.stars).toBe(0);
    expect(w.copCount).toBe(0);
  });

  it('stars go down while the hero stays away from the police', () => {
    const { w, run } = setup();
    w.crime(1);
    // fast hero far from the cops: teleport the hero away every frame is not needed, cops are blocked by distance
    for (const c of (w as unknown as { cops: { on: boolean }[] }).cops) c.on = false;
    (w as unknown as { spawnCd: number }).spawnCd = 1e9;
    run(11, { x: 0, z: 0 }, 5);
    expect(w.stars).toBe(0);
  });

  it('cash bills and the depot delivery job pay money', () => {
    const { w, run, toasts } = setup();
    const bills = (w as unknown as { bills: { x: number; z: number; value: number }[] }).bills;
    expect(bills.length).toBeGreaterThan(10);
    run(0.1, { x: bills[0].x, z: bills[0].z }, null);
    expect(w.cash).toBe(bills[0].value);
    run(0.1, { x: -160, z: 0 }, null); // the Courier Depot
    expect(toasts.some((t) => t.startsWith('Delivery'))).toBe(true);
    const goal = w.goals()[0];
    expect(goal).toBeTruthy();
    const before = w.cash;
    run(0.1, { x: goal.x, z: goal.z }, null);
    expect(w.cash).toBeGreaterThan(before + 100);
    expect(w.goals().length).toBe(0);
  });

  it('rain comes and goes', () => {
    const { w, run } = setup();
    run(400, { x: 0, z: 0 }, null);
    let max = 0;
    for (let i = 0; i < 20; i++) {
      run(20, { x: 0, z: 0 }, null);
      max = Math.max(max, w.rain);
    }
    expect(max).toBeGreaterThan(0.5);
  });
});

describe('City car models', () => {
  it('createVehicle falls back to the blocky car while the glTF has not loaded', async () => {
    const { createVehicle, hasCarModel } = await import('../src/story/CityModels');
    expect(hasCarModel('sedan')).toBe(false); // no browser in tests
    const v = createVehicle(0xff0000, 'sports');
    expect(v.group.children.length).toBeGreaterThan(0);
    expect(v.geometries.length).toBeGreaterThan(0);
  });
});

describe('Street race in the City (Downtown Circuit)', () => {
  /** Drives a bot along the circuit at `speed` m/s on the right-hand lane for up to `maxT` seconds; returns when the race is over. */
  function raceRun(speed: number, maxT = 330) {
    const s = setup();
    const { city, w, toasts } = s;
    const path = w.race.path;
    let t = 0;
    let along = 0;
    let started = false;
    const trafficInZone: number[] = [];
    for (; t < maxT; t += 0.05) {
      city.update(t);
      const p = path.pose(along, 2.5);
      w.update(0.05, { x: p.x, z: p.z }, speed);
      if (w.race.phase === 'racing') {
        started = true;
        along += speed * 0.05;
        trafficInZone.push(city.traffic!().filter((c) => c.live && c.x > -10 && c.x < 130 && c.z > -130 && c.z < 130).length);
      }
      if (started && w.race.phase === 'over') break;
    }
    return { ...s, trafficInZone, t };
  }

  it('shows the start line as a landmark and the red ring while no race runs', () => {
    const { w } = setup();
    expect(w.landmarks.some((l) => l.id === 'race')).toBe(true);
    expect(w.race.phase).toBe('idle');
    expect(w.goals()).toEqual([]);
  });

  it('on foot in the ring only says to take a car', () => {
    const { w, toasts, run } = setup();
    run(1, w.race.start, null);
    expect(toasts).toContain('Take a car to start the race.');
    expect(w.race.phase).toBe('idle');
  });

  it('a driver who wins gets $500, the traffic stays off the circuit and comes back after', () => {
    const { w, city, toasts, ui, trafficInZone, t } = raceRun(21);
    expect(w.race.phase).toBe('over');
    expect(w.cash).toBe(500);
    expect(toasts.some((x) => /1st place/.test(x))).toBe(true);
    expect(w.bestRace).not.toBeNull();
    expect(Math.max(...trafficInZone)).toBe(0);
    expect(t).toBeLessThan(200);
    expect(ui()!.race).not.toBeNull();
    // after the race is over the traffic may drive there again
    for (let k = 0; k < 8; k += 0.1) {
      city.update(t + k);
      w.update(0.1, { x: -200, z: 200 }, null);
    }
    expect(w.race.phase).toBe('idle');
    let seen = 0;
    for (let k = 0; k < 120; k += 0.5) {
      city.update(t + 10 + k);
      seen = Math.max(seen, city.traffic!().filter((c) => c.live && c.x > -10 && c.x < 130 && c.z > -130 && c.z < 130).length);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('the minimap shows the next checkpoint while the race runs', () => {
    const { w, run } = setup();
    run(5, w.race.start, 10);
    expect(w.race.phase).toBe('racing');
    const g = w.goals();
    expect(g).toHaveLength(1);
    expect(g[0].label).toBe('Checkpoint');
  });

  it('getting busted during the race calls it off', () => {
    const { w, toasts, run } = setup();
    w.cash = 400;
    run(5, w.race.start, 10);
    expect(w.race.phase).toBe('racing');
    w.crime(2);
    // the cops reach the hero, who stands still in a car at 3 m/s
    run(60, w.race.start, 3);
    expect(w.race.phase === 'over' || w.race.phase === 'idle').toBe(true);
    expect(toasts.some((x) => /BUSTED|Busted|race is over/.test(x))).toBe(true);
  });
});
