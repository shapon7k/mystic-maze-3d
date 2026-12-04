/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/** Mission 4 "First Flight": fly the plane through the rings in order, then land near the Airport and stop. */
export const PLANE_RINGS: [number, number, number][] = [
  [110, 22, 262],
  [210, 32, 150],
  [60, 35, 40],
  [-190, 30, 190],
];
/** A ring counts when the plane is this close: on the ground plan, and in height (m). */
const REACH = 20;
const REACH_Y = 18;
/** Where the final landing counts: around the Airport on the south edge of the map. */
export const inLandingZone = (x: number, z: number) => Math.abs(x) < 230 && z > 195;

export const PLANE_MISSION_DONE = 'Mission 4 complete! Free roam';

export interface PlaneMissionHooks {
  toast(text: string): void;
  sfx(name: string): void;
}

export class PlaneMission {
  /** Index of the next ring; PLANE_RINGS.length = all passed, land now. */
  next = 0;
  started = false;
  done = false;
  private readonly rings: THREE.Mesh[];
  private readonly geo = new THREE.TorusGeometry(10, 0.7, 8, 32);
  private readonly mat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75, fog: false });
  private last: { x: number; z: number } | null = null;

  constructor(private readonly scene: THREE.Scene, private readonly hooks: PlaneMissionHooks) {
    this.rings = PLANE_RINGS.map(([x, y, z], i) => {
      const m = new THREE.Mesh(this.geo, this.mat);
      m.position.set(x, y, z);
      const from = i === 0 ? [-8, 0, 263] : PLANE_RINGS[i - 1];
      m.rotation.y = Math.atan2(x - from[0], z - from[2]); // the hole faces the way the plane comes from
      m.visible = false;
      scene.add(m);
      return m;
    });
  }

  /** `plane` = the position of the plane the player is in, or null (on foot / in another vehicle). */
  update(dt: number, plane: { x: number; y: number; z: number } | null) {
    if (this.done) return;
    if (plane) this.started = true;
    const speed = plane && this.last && dt > 0 ? Math.hypot(plane.x - this.last.x, plane.z - this.last.z) / dt : 99;
    this.last = plane ? { x: plane.x, z: plane.z } : null;
    const r = PLANE_RINGS[this.next];
    if (plane && r && Math.hypot(plane.x - r[0], plane.z - r[2]) < REACH && Math.abs(plane.y - r[1]) < REACH_Y) {
      this.next++;
      this.hooks.sfx('mission-complete');
      this.hooks.toast(this.next < PLANE_RINGS.length ? `Ring ${this.next}/${PLANE_RINGS.length}` : 'All rings! Now land near the Airport');
    } else if (plane && !r && plane.y < 0.3 && speed < 8 && inLandingZone(plane.x, plane.z)) {
      this.done = true;
      this.hooks.sfx('mission-complete');
      this.hooks.toast(PLANE_MISSION_DONE);
    }
    this.rings.forEach((m, i) => (m.visible = this.started && !this.done && i === this.next));
  }

  /** The objective line once the flight has started (null before that: the episode's own objective stays). */
  objective(): string | null {
    if (this.done) return 'Free roam: explore the city';
    if (!this.started) return null;
    const r = PLANE_RINGS[this.next];
    return r ? `Mission 4: fly through ring ${this.next + 1}/${PLANE_RINGS.length} (height ${r[1]} m)` : 'Mission 4: land near the Airport and stop (LAND)';
  }

  /** The minimap marker of the next ring. */
  goal() {
    const r = PLANE_RINGS[this.next];
    return this.started && !this.done && r ? { x: r[0], z: r[2], done: false, current: true, label: 'Ring ' + (this.next + 1) } : null;
  }

  dispose() {
    this.rings.forEach((m) => this.scene.remove(m));
    this.geo.dispose();
    this.mat.dispose();
  }
}
