/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { StoryDirector, StoryOptions } from './StoryDirector';
import type { Episode } from './types';

/**
 * The director the game plays episodes with. It is a StoryDirector plus one fix for the helicopter:
 * while the player flies the helicopter, the orbit camera follows its HEIGHT too. (StoryDirector's orbit camera only knew the ground
 * height, so when the helicopter climbed the camera stayed down at street level and only the helicopter went up.)
 *
 * The lift is the helicopter's height above the ground, read from the vehicle the player is flying; on foot or in a car it is 0.
 * (A subclass is used because StoryDirector.ts is large; the camera is rebuilt from scratch every frame, so adding the lift
 * after `super.update()` never accumulates.)
 */
export class CityDirector extends StoryDirector {
  constructor(episode: Episode, opts: StoryOptions) {
    super(episode, opts);
  }

  public override update(delta: number) {
    super.update(delta);
    const lift = this.helicopterLift();
    if (lift <= 0.01) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    const look: THREE.Vector3 | undefined = d.camLook;
    this.camera.position.y += lift;
    if (look) {
      this.camera.lookAt(look.x, look.y + lift, look.z);
    }
  }

  /** Height (metres) of the helicopter the player is flying right now; 0 when not flying one. */
  private helicopterLift(): number {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!d.driving) return 0;
    const v = d.roamCar as { group?: THREE.Object3D; style?: string } | null | undefined;
    if (!v || v.style !== 'heli' || !v.group) return 0;
    return Math.max(0, v.group.position.y);
  }
}
