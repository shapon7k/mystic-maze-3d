/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { StoryDirector } from './StoryDirector';

/** Biggest sideways camera tilt (radians, about 10 degrees) while the helicopter turns at full stick. */
const MAX_ROLL = 0.18;
/** How fast the tilt eases in and out (per second). */
const ROLL_RATE = 4;
/** How much faster the hero moves while the RUN button is on (on top of his normal walking / free-roam jogging speed). */
export const SPRINT_MUL = 1.6;
/** A car is solid for the walking hero: half length / half width of its body plus the hero's radius (m). */
const CAR_HALF_LEN = 2.1 + 0.45;
const CAR_HALF_WID = 0.95 + 0.45;

/**
 * The director the game plays episodes with. It is a StoryDirector plus:
 *
 *  1. HELICOPTER HEIGHT: the orbit camera follows the helicopter's height. (StoryDirector's orbit camera only knew the ground height, so when the
 *     helicopter climbed the camera stayed down at street level.)
 *  2. HELICOPTER ROLL (Dutch tilt): when the player steers left or right the camera tilts sideways, like the helicopter banking into the turn,
 *     and eases back level when the stick is released or the helicopter lands.
 *  3. SOLID CARS: the hero on foot can not walk into a car's body (traffic cars and the cars he parked): he is pushed out of it, so a car that
 *     reaches him from the side shoves him aside instead of driving through him. (Traffic also brakes for him, see CityBuilder.)
 *
 * (1) and (2) are 0 on foot and in a car. (A subclass is used because StoryDirector.ts is large; the camera is rebuilt from scratch every frame
 * in `super.update()`, so adding the effects afterwards never accumulates.)
 *
 * RUN / SPRINT: `setSprint(true)` (the RUN button in StoryHUD, or the R key) makes the hero SPRINT_MUL times faster while he walks.
 * Only the walking speed is touched: it is not applied in a car or helicopter, nor during a `battle` beat.
 */
export class CityDirector extends StoryDirector {
  /** Current camera roll in radians (positive = tilted to the left); eased toward the stick every frame. */
  private roll = 0;
  /** True while the RUN button is on. */
  private sprinting = false;

  /** RUN button: on = the hero sprints while he walks, off = normal speed. */
  public override setSprint(on: boolean) {
    this.sprinting = on;
  }

  /** True while the hero really sprints (RUN on, on foot, in control): StoryDirector then plays the Sprint clip. */
  protected override sprintActive(): boolean {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    return this.sprinting && this.controlling && !d.driving && !d.battling;
  }

  public get isSprinting(): boolean {
    return this.sprinting;
  }

  public override update(delta: number) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    this.pushHeroOutOfCars();
    // the hero's speed is 3.6 m/s x walkMul (StoryDirector.moveHero): scale walkMul for this frame only
    const base: number = d.walkMul;
    const boosted = this.sprinting && this.controlling && !d.driving && !d.battling ? base * SPRINT_MUL : base;
    d.walkMul = boosted;
    super.update(delta);
    if (d.walkMul === boosted) d.walkMul = base; // (a beat that set its own walkMul during the frame, like `roam`, keeps it)
    const heli = this.flyingHelicopter();
    const dt = Math.min(delta, 0.05);

    // height: camera and look-at point go up with the helicopter
    const lift = heli ? Math.max(0, heli.position.y) : 0;
    if (lift > 0.01) {
      const look: THREE.Vector3 | undefined = d.camLook;
      this.camera.position.y += lift;
      if (look) this.camera.lookAt(look.x, look.y + lift, look.z);
    }

    // roll: stick right = bank right = the horizon tilts the other way (rotateZ with a negative angle)
    const stick = heli ? Math.max(-1, Math.min(1, Number(d.moveX) || 0)) : 0;
    const target = -stick * MAX_ROLL;
    this.roll += (target - this.roll) * Math.min(1, dt * ROLL_RATE);
    if (Math.abs(this.roll) > 0.001) this.camera.rotateZ(this.roll);
  }

  /** The hero on foot is pushed out of every car body (traffic cars and cars he parked), so no car drives through him and he does not walk into one. */
  private pushHeroOutOfCars() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!d.controlling || d.driving) return;
    const hero = d.actors?.get('hero') as { x: number; z: number; y: number } | undefined;
    if (!hero) return;
    const cars: { x: number; z: number; h: number }[] = [];
    for (const c of (d.village?.traffic?.() ?? []) as { x: number; z: number; h: number; live: boolean }[]) if (c.live) cars.push(c);
    for (const c of (d.parkedCars ?? []) as { x: number; z: number; h: number; style?: string }[]) if (c.style !== 'heli') cars.push(c);
    for (const c of cars) {
      if (hero.y > 1.7) continue; // high enough to be above the roof
      const dx = hero.x - c.x;
      const dz = hero.z - c.z;
      // the car's own axes: forward = (-sin h, -cos h), right = (cos h, -sin h)
      const lf = dx * -Math.sin(c.h) + dz * -Math.cos(c.h);
      const lr = dx * Math.cos(c.h) + dz * -Math.sin(c.h);
      if (Math.abs(lf) >= CAR_HALF_LEN || Math.abs(lr) >= CAR_HALF_WID) continue;
      // push out along the shallower axis
      const penF = CAR_HALF_LEN - Math.abs(lf);
      const penR = CAR_HALF_WID - Math.abs(lr);
      if (penR <= penF) {
        const s = lr >= 0 ? 1 : -1;
        hero.x += Math.cos(c.h) * s * penR;
        hero.z += -Math.sin(c.h) * s * penR;
      } else {
        const s = lf >= 0 ? 1 : -1;
        hero.x += -Math.sin(c.h) * s * penF;
        hero.z += -Math.cos(c.h) * s * penF;
      }
    }
  }

  /** The helicopter the player is flying right now, or null (on foot, or in a car). */
  private flyingHelicopter(): THREE.Object3D | null {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!d.driving) return null;
    const v = d.roamCar as { group?: THREE.Object3D; style?: string } | null | undefined;
    if (!v || v.style !== 'heli' || !v.group) return null;
    return v.group;
  }
}
