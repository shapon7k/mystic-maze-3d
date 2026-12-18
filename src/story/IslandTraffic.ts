/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { CarParts } from './CarModels';
import { createVehicle, hasCarModel, preloadCarModels } from './CityModels';
import { TrafficSim, type SimCar } from './islandTrafficSim';
import type { TrafficCar } from './VillageBuilder';

/**
 * THE ISLAND'S TRAFFIC CARS (session S5): the pure simulation (islandTrafficSim.ts: cars on the edges of the road graph) drawn as cars.
 * Each of the TRAFFIC_COUNT slots is one car mesh (`createVehicle`: the glTF sedan / sports car when the models have arrived, else the blocky
 * car; the first slot meshes are swapped for the glTF ones as soon as they load). A car sits on `heightAt` (the ground, or the deck on a bridge) and
 * tilts along a ramp (the pitch is the slope of the ground a car length apart); the wheels turn with the speed.
 */

export interface IslandTrafficOptions {
  /** Ground height at (x, z), the bridge deck included: the cars sit on it. */
  heightAt(x: number, z: number): number;
  /** A car was carjacked at (x, z): the people near it run. */
  onJack?(x: number, z: number): void;
  count?: number;
  seed?: number;
}

export interface IslandTraffic {
  group: THREE.Group;
  sim: TrafficSim;
  /** The cars as the Village interface wants them (index = id for `jack`). */
  cars(): TrafficCar[];
  /** The live cars as circles (the `drive` beat bumps into them). */
  movers(): { x: number; z: number; r: number }[];
  jack(i: number): void;
  setQuiet(rect: [number, number, number, number] | null): void;
  focus(x: number, z: number): void;
  update(t: number): void;
  dispose(): void;
}

export function createIslandTraffic(opts: IslandTrafficOptions): IslandTraffic {
  const sim = new TrafficSim({ count: opts.count, seed: opts.seed });
  const group = new THREE.Group();
  group.name = 'Traffic';
  interface Slot {
    parts: CarParts;
    /** True when this mesh is already the glTF model (no later swap). */
    model: boolean;
  }
  const slots: Slot[] = [];
  let disposed = false;
  let lastT = Number.NaN;

  const make = (c: SimCar): Slot => {
    const parts = createVehicle(c.color, c.style);
    parts.group.name = 'car ' + c.id;
    parts.group.rotation.order = 'YXZ';
    parts.group.visible = false;
    group.add(parts.group);
    return { parts, model: hasCarModel(c.style) };
  };
  const free = (s: Slot) => {
    group.remove(s.parts.group);
    s.parts.geometries.forEach((g) => g.dispose());
    s.parts.materials.forEach((m) => m.dispose());
  };
  sim.cars.forEach((c) => slots.push(make(c)));
  void preloadCarModels().then(() => {
    if (disposed) return;
    sim.cars.forEach((c, i) => {
      if (!slots[i].model && hasCarModel(c.style)) {
        free(slots[i]);
        slots[i] = make(c);
      }
    });
  });

  return {
    group,
    sim,
    cars() {
      return sim.cars.map((c) => ({ x: c.x, z: c.z, h: c.h, color: c.color, style: c.style, live: sim.isLive(c) }));
    },
    movers() {
      return sim.cars.filter((c) => sim.isLive(c)).map((c) => ({ x: c.x, z: c.z, r: 2.2 }));
    },
    jack(i: number) {
      const c = sim.cars[i];
      if (!c) return;
      sim.jack(i);
      opts.onJack?.(c.x, c.z);
    },
    setQuiet(rect) {
      sim.setQuiet(rect);
    },
    focus(x: number, z: number) {
      sim.focus(x, z);
    },
    update(t: number) {
      const dt = Number.isNaN(lastT) ? 0 : Math.max(0, Math.min(0.1, t - lastT));
      lastT = t;
      sim.update(t);
      sim.cars.forEach((c, i) => {
        const g = slots[i].parts.group;
        const live = sim.isLive(c);
        g.visible = live;
        if (!live) return;
        const fx = -Math.sin(c.h);
        const fz = -Math.cos(c.h);
        const pitch = Math.atan2(opts.heightAt(c.x + fx * 2, c.z + fz * 2) - opts.heightAt(c.x - fx * 2, c.z - fz * 2), 4);
        g.position.set(c.x, opts.heightAt(c.x, c.z), c.z);
        g.rotation.set(pitch, c.h, 0);
        const wheels = g.userData.wheels as THREE.Object3D[] | undefined;
        if (wheels) for (const w of wheels) w.rotation.x -= (c.cruise * c.ease * dt) / 0.34;
      });
    },
    dispose() {
      disposed = true;
      slots.forEach(free);
      slots.length = 0;
    },
  };
}
