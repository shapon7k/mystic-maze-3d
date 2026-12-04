/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Plays the animation clips of one Prisma3D character on another with the same bone names (the male "Jack" -> the female "Lena").
 *
 * Both rigs have the same 31 bones, so a bone's local rotation means the same thing in both skeletons: copying the quaternion tracks
 * makes every bone of the target point the same way as the source (the skin follows its bone, whatever pose the target mesh was
 * exported in; Lena's file is a running pose). What differs is the proportions, so:
 *  - only the QUATERNION tracks are kept, and only the hip POSITION track (scaled by the leg length ratio so the shoes stay on the ground);
 *    the position tracks of the other bones would give the target the bone lengths of the source;
 *  - a bone that has no track in a clip keeps the source's rest rotation instead of the target's own rest rotation (Lena's rest pose is
 *    a stride), so unanimated bones (twist bones, toes) do not bend the target.
 * The root motion of the clips is already removed (in place), so the target needs no other change.
 */

const splitTrack = (name: string): [string, string] => {
  const i = name.lastIndexOf('.');
  return [name.slice(0, i), name.slice(i + 1)];
};

const bones = (root: THREE.Object3D): Map<string, THREE.Bone> => {
  const m = new Map<string, THREE.Bone>();
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) m.set(o.name, o as THREE.Bone);
  });
  return m;
};

/** Length of the lower leg chain (knee -> ankle -> toes): the part of the leg that decides how high the hip stands. */
function legLength(b: Map<string, THREE.Bone>): number {
  return (b.get('rightCalf')?.position.length() ?? 0) + (b.get('rightFoot')?.position.length() ?? 0);
}

/** Leg length of `dst` divided by that of `src` (1 if either has no legs). */
export function legRatio(src: THREE.Object3D, dst: THREE.Object3D): number {
  const a = legLength(bones(src));
  const b = legLength(bones(dst));
  return a > 0 && b > 0 ? b / a : 1;
}

/**
 * `clips` (made for `src`, the rest pose of `src` is its scene as loaded) as clips for `dst`.
 * `unscaledHip`: names of clips whose hip height already fits `dst` (the Walk and Run clips were cut from a Lena file), so the hip
 * track is copied as it is. Clips are new objects; the input clips are not changed.
 */
export function retargetClips(src: THREE.Object3D, dst: THREE.Object3D, clips: THREE.AnimationClip[], unscaledHip: string[] = []): THREE.AnimationClip[] {
  const srcBones = bones(src);
  const dstBones = bones(dst);
  const legs = legRatio(src, dst);
  return clips.map((clip) => {
    const ratio = unscaledHip.includes(clip.name) ? 1 : legs;
    const tracks: THREE.KeyframeTrack[] = [];
    const animated = new Set<string>();
    for (const t of clip.tracks) {
      const [node, prop] = splitTrack(t.name);
      if (prop === 'quaternion' && dstBones.has(node)) {
        tracks.push(t.clone());
        animated.add(node);
      } else if (prop === 'position' && node === 'hip' && dstBones.has('hip')) {
        const c = t.clone();
        const v = c.values;
        for (let i = 0; i < v.length; i++) v[i] *= ratio;
        tracks.push(c);
      }
    }
    srcBones.forEach((bone, name) => {
      if (animated.has(name) || !dstBones.has(name)) return;
      const q = bone.quaternion;
      tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, [0, Math.max(clip.duration, 1e-3)], [q.x, q.y, q.z, q.w, q.x, q.y, q.z, q.w]));
    });
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  });
}
