/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Shot } from './types';

export interface ActorPose {
  x: number;
  z: number;
  /** Height above the ground (flying actors). Default 0. */
  y?: number;
  /** Model rotation about Y: 0 faces +Z, so the actor's front is (sin yaw, cos yaw). */
  yaw: number;
}
export type PoseLookup = (id: string) => ActorPose | undefined;

const HEAD_Y = 1.55;
const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/**
 * Auto-cinematic camera: turns a Shot description (close-up, two-shot, follow, crane...) into a camera position
 * and look target each frame. Cutting shots (close / medium / two / fixed) snap like a film cut and then track
 * the actors; gliding shots (follow / wide / crane / orbit) ease into place.
 */
export class CameraDirector {
  public position = new THREE.Vector3(0, 6, 20);
  public lookAt = new THREE.Vector3(0, 1.5, 0);
  private shot: Shot | null = null;
  private shotTime = 0;
  private wantCut = true;
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();

  public get currentShot(): Shot | null {
    return this.shot;
  }

  public setShot(shot: Shot) {
    this.shot = shot;
    this.shotTime = 0;
    this.wantCut = shot.kind === 'close' || shot.kind === 'medium' || shot.kind === 'two' || shot.kind === 'fixed' || shot.kind === 'action';
  }

  /** Jumps the camera to an exact pose (used when handing over from player-controlled to cinematic). */
  public snapTo(pos: THREE.Vector3, look: THREE.Vector3) {
    this.position.copy(pos);
    this.lookAt.copy(look);
  }

  public update(delta: number, poses: PoseLookup) {
    if (!this.shot) return;
    this.shotTime += delta;
    if (!this.compute(this.shot, this.shotTime, poses, this.desiredPos, this.desiredLook)) return;
    if (this.wantCut) {
      this.position.copy(this.desiredPos);
      this.lookAt.copy(this.desiredLook);
      this.wantCut = false;
      return;
    }
    const cutting = this.shot.kind === 'close' || this.shot.kind === 'medium' || this.shot.kind === 'two' || this.shot.kind === 'fixed' || this.shot.kind === 'action';
    const rate = cutting ? 9 : 3.2;
    this.position.x = THREE.MathUtils.damp(this.position.x, this.desiredPos.x, rate, delta);
    this.position.y = THREE.MathUtils.damp(this.position.y, this.desiredPos.y, rate, delta);
    this.position.z = THREE.MathUtils.damp(this.position.z, this.desiredPos.z, rate, delta);
    this.lookAt.x = THREE.MathUtils.damp(this.lookAt.x, this.desiredLook.x, rate, delta);
    this.lookAt.y = THREE.MathUtils.damp(this.lookAt.y, this.desiredLook.y, rate, delta);
    this.lookAt.z = THREE.MathUtils.damp(this.lookAt.z, this.desiredLook.z, rate, delta);
  }

  /** Computes the ideal camera pose for a shot. Returns false if a referenced actor does not exist. */
  public compute(shot: Shot, t: number, poses: PoseLookup, outPos: THREE.Vector3, outLook: THREE.Vector3): boolean {
    switch (shot.kind) {
      case 'close': {
        const a = poses(shot.on);
        if (!a) return false;
        const fx = Math.sin(a.yaw);
        const fz = Math.cos(a.yaw);
        const dist = 1.95 - Math.min(t, 6) * 0.05; // slow push-in
        outPos.set(a.x + fx * dist + fz * 0.5, 1.62 + (a.y ?? 0), a.z + fz * dist - fx * 0.5); // 3/4 view
        outLook.set(a.x, HEAD_Y + (a.y ?? 0), a.z);
        return true;
      }
      case 'medium': {
        const a = poses(shot.on);
        if (!a) return false;
        const fx = Math.sin(a.yaw);
        const fz = Math.cos(a.yaw);
        outPos.set(a.x + fx * 3.5 + fz * 1.0, 1.5 + (a.y ?? 0), a.z + fz * 3.5 - fx * 1.0);
        outLook.set(a.x, 1.25 + (a.y ?? 0), a.z);
        return true;
      }
      case 'two': {
        const a = poses(shot.a);
        const b = poses(shot.b);
        if (!a || !b) return false;
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        const dist = Math.max(4.2, len * 1.5 + 2.5);
        // camera to the side of the pair, slightly behind a so it reads as an over-the-shoulder two-shot
        const my = ((a.y ?? 0) + (b.y ?? 0)) / 2;
        outPos.set(mx + (dz / len) * dist - (dx / len) * 0.8, 1.55 + my, mz - (dx / len) * dist - (dz / len) * 0.8);
        outLook.set(mx, 1.3 + my, mz);
        return true;
      }
      case 'action': {
        const a = poses(shot.a);
        const b = poses(shot.b);
        if (!a || !b) return false;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        const ux = dx / len;
        const uz = dz / len;
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        const my = ((a.y ?? 0) + (b.y ?? 0)) / 2;
        // from the side and a little behind the first fighter, high enough to see the weapon / arrow
        const dist = Math.max(5, len * 1.15 + 4);
        outPos.set(mx + uz * dist - ux * 1.5, 2.1 + my, mz - ux * dist - uz * 1.5);
        outLook.set(mx, 1.25 + my, mz);
        return true;
      }
      case 'wide': {
        const [cx, cz] = shot.at ?? [0, 0];
        outPos.set(cx + 14, 6.5, cz + 17);
        outLook.set(cx, 1.8, cz);
        return true;
      }
      case 'follow': {
        const a = poses(shot.on);
        if (!a) return false;
        const fx = Math.sin(a.yaw);
        const fz = Math.cos(a.yaw);
        outPos.set(a.x - fx * 3.8, 2.1 + (a.y ?? 0), a.z - fz * 3.8);
        outLook.set(a.x + fx * 1.6, 1.3 + (a.y ?? 0), a.z + fz * 1.6);
        return true;
      }
      case 'fixed': {
        outPos.set(shot.pos[0], shot.pos[1], shot.pos[2]);
        if (typeof shot.look === 'string') {
          const a = poses(shot.look);
          if (!a) return false;
          outLook.set(a.x, HEAD_Y, a.z);
        } else {
          outLook.set(shot.look[0], shot.look[1], shot.look[2]);
        }
        return true;
      }
      case 'side': {
        const a = poses(shot.a);
        if (!a) return false;
        const dx = shot.at[0] - a.x;
        const dz = shot.at[1] - a.z;
        const len = Math.hypot(dx, dz) || 1;
        const ux = dx / len;
        const uz = dz / len;
        const sgn = shot.side === 'left' ? -1 : 1;
        const mx = (a.x + shot.at[0]) / 2;
        const mz = (a.z + shot.at[1]) / 2;
        const dist = Math.max(3.4, len * 1.2 + 2.4);
        // to the right (or left) of the line hero -> target, a little behind the hero, so both the hero's hands and the chest show
        outPos.set(mx + -uz * sgn * dist - ux * 0.9, 1.7 + (a.y ?? 0), mz + ux * sgn * dist - uz * 0.9);
        outLook.set(mx, 0.95 + (a.y ?? 0), mz);
        return true;
      }
      case 'crane': {
        const [cx, cz] = shot.at;
        const k = smooth(t / (shot.seconds ?? 8));
        outPos.set(cx + 11, shot.from + (shot.to - shot.from) * k, cz + 15);
        outLook.set(cx, 2.2, cz);
        return true;
      }
      case 'orbit': {
        const a = poses(shot.on);
        if (!a) return false;
        const ang = (shot.speed ?? 0.35) * t + a.yaw;
        outPos.set(a.x + Math.sin(ang) * 4.5, 2.0 + (a.y ?? 0), a.z + Math.cos(ang) * 4.5);
        outLook.set(a.x, 1.4 + (a.y ?? 0), a.z);
        return true;
      }
    }
  }
}
