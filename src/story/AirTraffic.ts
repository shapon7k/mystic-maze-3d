/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { loadCityModel } from './CityModels';
import { mergeStaticByMaterial } from './mergeModel';

/**
 * AI PLANES of the Airport: they roll along the south edge of the runway, take off to the east, fly a wide circuit over the city,
 * come back from the west, land and roll again, for ever. They are scenery only (no colliders). Two planes, half a lap apart.
 */
const OLD_AIRPORT: [number, number] = [0, 241]; // the old city's Airport: the path below is drawn around it
const PATH: [number, number, number][] = [
  [-70, 0, 272], [0, 0, 272], [60, 6, 272], [140, 30, 258], [220, 55, 190], [230, 65, 60], [160, 70, -120],
  [0, 70, -170], [-180, 65, -90], [-240, 50, 100], [-218, 32, 225], [-165, 12, 270], [-110, 1, 272],
];
const N = 600;
const curve = new THREE.CatmullRomCurve3(PATH.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal');
/** times[i] = seconds from the start of a lap to the point i / N of the path (slow on the ground, faster in the air). */
const times: number[] = [0];
{
  const step = curve.getLength() / N;
  const p = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    curve.getPointAt((i + 0.5) / N, p);
    times.push(times[i] + step / (14 + 22 * Math.min(1, Math.max(0, p.y) / 30)));
  }
}
export const AIR_LAP = times[N];

/** Where the Airport stands for a scene: the whole circuit moves with it (`airport` = its model origin; default the old city's). */
export function airOffset(airport?: { x: number; z: number } | null): [number, number] {
  return airport ? [airport.x - OLD_AIRPORT[0], airport.z - OLD_AIRPORT[1]] : [0, 0];
}

export interface AirPose {
  x: number;
  y: number;
  z: number;
  /** Heading as used by the scene: forward = (-sin h, -cos h). */
  heading: number;
  pitch: number;
}

function share(time: number): number {
  const t = ((time % AIR_LAP) + AIR_LAP) % AIR_LAP;
  let lo = 0;
  let hi = N;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  return (lo + (t - times[lo]) / (times[hi] - times[lo])) / N;
}

/** Where an AI plane is `time` seconds after the start of its lap. */
export function airTrafficPose(time: number, offset: [number, number] = [0, 0]): AirPose {
  const u = Math.min(1, Math.max(0, share(time)));
  const p = curve.getPointAt(u);
  p.x += offset[0];
  p.z += offset[1];
  const d = curve.getTangentAt(u);
  const y = Math.max(0, p.y);
  return { x: p.x, y, z: p.z, heading: Math.atan2(-d.x, -d.z), pitch: y > 0.3 ? Math.asin(Math.max(-0.4, Math.min(0.4, d.y))) : 0 };
}

export class AirTraffic {
  readonly planes: THREE.Group[] = [];
  private readonly merged: THREE.BufferGeometry[] = [];
  private time = 0;
  private dead = false;

  constructor(private readonly scene: THREE.Scene, count = 2, private readonly offset: [number, number] = [0, 0]) {
    for (let n = 0; n < count; n++) {
      const g = new THREE.Group();
      g.name = 'AirTraffic';
      g.rotation.order = 'YXZ';
      g.visible = false; // until the glTF model is there
      scene.add(g);
      this.planes.push(g);
    }
    void loadCityModel('plane').then((m) => {
      if (!m || this.dead) return;
      for (const g of this.planes) {
        const o = m.clone();
        o.rotation.y = Math.PI; // the model's nose is +Z, the car convention is -Z
        this.merged.push(...mergeStaticByMaterial(o, (n) => n.name === 'Propeller').geometries); // S10 B2: fewer draw calls
        g.add(o);
        g.userData.prop = o.getObjectByName('Propeller');
        g.visible = true;
      }
    });
    this.update(0);
  }

  update(dt: number) {
    this.time += dt;
    this.planes.forEach((g, n) => {
      const at = this.time + (n * AIR_LAP) / this.planes.length;
      const a = airTrafficPose(at, this.offset);
      const b = airTrafficPose(at + 0.5, this.offset);
      const turn = Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)) * 2; // rad/s, left is positive
      g.position.set(a.x, a.y + 0.15, a.z);
      g.rotation.set(a.pitch, a.heading, a.y > 3 ? Math.max(-0.5, Math.min(0.5, turn * 1.5)) : 0);
      const prop = g.userData.prop as THREE.Object3D | undefined;
      if (prop) prop.rotation.x += 40 * dt;
    });
  }

  dispose() {
    this.dead = true;
    this.merged.forEach((g) => g.dispose());
    this.planes.forEach((g) => this.scene.remove(g)); // geometry belongs to the cached model
  }
}
