/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { createHumanModel, type HumanBody } from './HumanModel';
import { CITIZENS } from './npcLife';
import { LifeSim } from './islandLifeSim';

/**
 * THE ISLAND'S CITIZENS (session S5): the pure simulation (islandLifeSim.ts: people walking the sidewalks of the road graph) drawn as the
 * human model. They look like the old city's citizens (the first six of the script: Mia, Rose, Malik, Kite, Fang, Dog: their name, sex and colour
 * of the top), but they do not follow the old daily script. A person stands on `heightAt` (the ground, or the bridge deck).
 */

export interface IslandLifeOptions {
  /** Ground height at (x, z), the bridge deck included. */
  heightAt(x: number, z: number): number;
  count?: number;
  seed?: number;
}

export interface IslandLife {
  group: THREE.Group;
  sim: LifeSim;
  /** The people as the Village interface wants them (index = id for `hit`). */
  peds(): { x: number; z: number; live: boolean }[];
  hit(i: number): void;
  scareNear(x: number, z: number): void;
  setRain(r: number): void;
  focus(x: number, z: number): void;
  update(t: number): void;
  dispose(): void;
}

/** The small parts of a citizen (eyes, lashes, brows, belt) are drawn only within this many metres of the hero. */
export const DETAIL_LOD = 30;
const DETAIL_PARTS = /^(Eyes|Eyelash|Eyebrow|Belt)/;

export function createIslandLife(opts: IslandLifeOptions): IslandLife {
  const sim = new LifeSim({ count: opts.count, seed: opts.seed });
  const group = new THREE.Group();
  group.name = 'Citizens';
  const bodies: HumanBody[] = sim.walkers.map((w) => {
    const c = CITIZENS[w.id % CITIZENS.length];
    const body = createHumanModel({ model: c.female ? 'female' : 'male', look: { top: c.top }, standIn: false });
    body.root.name = 'citizen ' + c.id;
    body.root.visible = false;
    group.add(body.root);
    return body;
  });
  let lastT = Number.NaN;
  let hx = 0; // the hero (focus): far citizens draw without their small details (S10 B2: 4 of the 9 meshes)
  let hz = 0;
  const details = new Map<number, THREE.Object3D[]>();

  return {
    group,
    sim,
    peds() {
      return sim.walkers.map((w) => ({ x: w.x, z: w.z, live: sim.isLive(w) }));
    },
    hit(i: number) {
      sim.hit(i);
    },
    scareNear(x: number, z: number) {
      sim.scareNear(x, z);
    },
    setRain(r: number) {
      sim.setRain(r);
    },
    focus(x: number, z: number) {
      hx = x;
      hz = z;
      sim.focus(x, z);
    },
    update(t: number) {
      const dt = Number.isNaN(lastT) ? 0 : Math.max(0, Math.min(0.1, t - lastT));
      lastT = t;
      sim.update(t);
      sim.walkers.forEach((w, i) => {
        const body = bodies[i];
        const live = sim.isLive(w);
        body.root.visible = live;
        if (!live) return;
        let small = details.get(i);
        if (!small || small.length === 0) {
          small = [];
          body.root.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && DETAIL_PARTS.test(o.name)) small!.push(o);
          });
          details.set(i, small);
        }
        const near = Math.hypot(w.x - hx, w.z - hz) < DETAIL_LOD;
        for (const o of small) o.visible = near;
        body.setMood(w.mood);
        if (w.wave) body.play('NPC_Wave');
        body.update(dt, w.x, w.z, 0, w.speed, w.speed > 0.05, false, w.fx, w.fz, false);
        body.root.position.y = opts.heightAt(w.x, w.z);
      });
    },
    dispose() {
      bodies.forEach((b) => b.dispose());
      bodies.length = 0;
    },
  };
}
