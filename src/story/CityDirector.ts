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

/**
 * The director the game plays episodes with. It is a StoryDirector plus two helicopter camera effects:
 *
 *  1. HEIGHT: the orbit camera follows the helicopter's height. (StoryDirector's orbit camera only knew the ground height, so when the
 *     helicopter climbed the camera stayed down at street level.)
 *  2. ROLL (Dutch tilt): when the player steers left or right the camera tilts sideways, like the helicopter banking into the turn,
 *     and eases back level when the stick is released or the helicopter lands.
 *
 * Both are 0 on foot and in a car. (A subclass is used because StoryDirector.ts is large; the camera is rebuilt from scratch every frame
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
