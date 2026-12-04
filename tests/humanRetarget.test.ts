/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { legRatio, retargetClips } from '../src/story/humanRetarget';

/** A tiny rig with the bone names the retargeting looks at: hip > rightThigh > rightCalf > rightFoot (+ waist). */
function rig(calf: number, foot: number, restQ: THREE.Quaternion) {
  const root = new THREE.Group();
  const mk = (name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    b.quaternion.copy(restQ);
    parent.add(b);
    return b;
  };
  const hip = mk('hip', root, 0, 1, 0);
  mk('waist', hip, 0.1, 0, 0);
  const thigh = mk('rightThigh', hip, 0, 0, 0);
  const c = mk('rightCalf', thigh, calf, 0, 0);
  mk('rightFoot', c, foot, 0, 0);
  return root;
}

const q = (x: number, y: number, z: number, w: number) => new THREE.Quaternion(x, y, z, w).normalize();

describe('Human retargeting (male clips on the female rig)', () => {
  const src = rig(0.37, 0.46, q(0, 0, 0, 1));
  const dst = rig(0.47, 0.44, q(0.3, 0, 0, 1)); // longer legs, and a rest pose that is not the same
  const times = [0, 0.5, 1];
  const clip = new THREE.AnimationClip('Test', 1, [
    new THREE.QuaternionKeyframeTrack('hip.quaternion', times, [0, 0, 0, 1, 0, 0.1, 0, 1, 0, 0, 0, 1]),
    new THREE.QuaternionKeyframeTrack('rightThigh.quaternion', times, [0, 0, 0, 1, 0.2, 0, 0, 1, 0, 0, 0, 1]),
    new THREE.VectorKeyframeTrack('hip.position', times, [0, 1, 0, 0, 1.1, 0, 0, 1, 0]),
    new THREE.VectorKeyframeTrack('rightCalf.position', times, [0.37, 0, 0, 0.37, 0, 0, 0.37, 0, 0]),
    new THREE.VectorKeyframeTrack('rightThigh.scale', times, [1, 1, 1, 1, 1, 1, 1, 1, 1]),
  ]);

  it('the leg ratio is the lower leg of the target over that of the source', () => {
    expect(legRatio(src, dst)).toBeCloseTo((0.47 + 0.44) / (0.37 + 0.46), 6);
    expect(legRatio(new THREE.Group(), dst)).toBe(1);
  });

  const [out] = retargetClips(src, dst, [clip]);
  const track = (n: string) => out.tracks.find((t) => t.name === n);

  it('keeps the rotations, scales the hip height, drops the other position and scale tracks', () => {
    expect(out.name).toBe('Test');
    expect(out.duration).toBe(1);
    expect(Array.from(track('rightThigh.quaternion')!.values)).toEqual(Array.from(clip.tracks[1].values));
    const hip = track('hip.position')!;
    const r = legRatio(src, dst);
    expect(hip.values[1]).toBeCloseTo(1 * r, 5);
    expect(hip.values[4]).toBeCloseTo(1.1 * r, 5);
    expect(track('rightCalf.position')).toBeUndefined();
    expect(track('rightThigh.scale')).toBeUndefined();
  });

  it('does not change the input clip', () => {
    expect(clip.tracks.find((t) => t.name === 'hip.position')!.values[1]).toBe(1);
    expect(clip.tracks.length).toBe(5);
  });

  it('a bone without a track keeps the SOURCE rest rotation (not the target rest pose)', () => {
    const waist = track('waist.quaternion')!;
    expect(Array.from(waist.values.slice(0, 4))).toEqual([0, 0, 0, 1]);
    expect(waist.times.length).toBe(2);
    expect(track('rightFoot.quaternion')).toBeDefined();
    expect(track('rightCalf.quaternion')).toBeDefined();
  });

  it('unscaledHip: the hip height of a clip that already fits the target is kept', () => {
    const [same] = retargetClips(src, dst, [clip], ['Test']);
    expect(same.tracks.find((t) => t.name === 'hip.position')!.values[1]).toBeCloseTo(1, 6);
  });

  it('bones the target does not have are skipped', () => {
    const small = new THREE.Group();
    const b = new THREE.Bone();
    b.name = 'hip';
    small.add(b);
    const [o] = retargetClips(src, small, [clip]);
    expect(o.tracks.map((t) => t.name).sort()).toEqual(['hip.position', 'hip.quaternion']);
  });
});
