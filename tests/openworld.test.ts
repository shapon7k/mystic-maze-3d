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
