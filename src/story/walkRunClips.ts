/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * The WALK and RUN clips of the human (HumanModel.ts). Made from walking.gltf / running.gltf (Prisma3D Pro, 20 animated bones with the same
 * names as the Jack rig): one gait cycle each (both files hold three identical cycles), IN PLACE (the forward travel of the hip is removed:
 * the game moves the actor). Regenerate with tools/make-walk-run-clips.py.
 *
 * Storage (so no binary file is needed): `rotations` = int16 quaternions (x, y, z, w; divide by 32767), bone after bone in CLIP_BONES order,
 * `frames` keys each; `hip` = int16 hip position (x, y, z; divide by 10000 m), `frames` keys. `checksum` = sum of all decoded bytes mod 65521
 * (tests/walkRunClips.test.ts), so a damaged copy of the text is noticed.
 */
export const CLIP_BONES = [
  'hip', 'waist', 'chest', 'shoulder', 'neck', 'head',
  'leftShoulder', 'leftUpperArm', 'leftForearm', 'leftHand',
  'rightShoulder', 'rightUpperArm', 'rightForearm', 'rightHand',
  'leftThigh', 'leftCalf', 'leftFoot', 'rightThigh', 'rightCalf', 'rightFoot',
] as const;

export interface ClipData {
  name: string;
  frames: number;
  fps: number;
  /** Ground speed (m/s) the feet of this clip match: play it at (real speed / speed). */
  speed: number;
  checksum: number;
  rotations: string;
  hip: string;
}

/** Walk: 33 frames at 30 fps = one gait cycle of 1.10 s, feet match 1.43 m/s. */
export const WALK_CLIP: ClipData = {
  name: 'Walk',
  frames: 33,
  fps: 30,
  speed: 1.432,
  checksum: 37468,
  rotations: [
  '/EQyPxk+bz1gRZY/rD0FPTVF4D/3PZ08w0TiP6U+ajwyRJA/hj95PK5D3T54QMg8Q0MTPiRBVj3mQkU9f0EpPmpCcjyyQUU/4EH7OwZC7T9iQRM8h0LUPy',
  'lByzzZQgg/0UDwPdFCTT4pQDE/jEIBPl4/wz8WQ6g9iT7WP/xDcj3JPaU/zUR/PZo9Wj/mRN89Fj4IP4FEJj4zP8M+5EP6PWtAwT4uQ4A9iEESP3tCwTxq',
  'Qr8/20HDO/RCm0BiQcA6OEO2QdlAzzlVQ+5CKEALOVtDLEMAQOg4MkOAQllAfTnPQjpB70C5OhNCQ0AJQXs81EG9P6RAtz1YQo0/4D8nPuFDKT/pPuA9X/',
  '/5Ann+83+a/8wCiv71f+//SQKp/vh/VgCxAc3++3/NACcB6v78f3gBxQDt/vt/LAKjAPn++X/kAroAFP/1f5MD3wAq//F/DgTcACb/7X87BJoAAv/sfw8E',
  'KADY/u1/xwOz/8f+73+MA1D/1P7xf3YD2P62/vB/bgNx/o7+739bAzv+dv7ufwkDbv5s/vF/eQLo/lT+9X+1AYL/F/74f+MACwDk/fp/FABuAMr9+n9S/5',
  '4A0P35f6n+lwDt/fl/Dv5xACb++H+D/U4AcP72f3v9UwCK/vZ/1v2NAIP++H9m/v0Abv75f+H+gQGZ/vp/LP/1Acj++X9H/1cC2f74f0b/zgKZ/vV/pv9O',
  'AS/4wH/B/zsBNvjBf+r/AwFE+MJ/GwDCAFT4w39UAIgAYfjEf6IAYQBi+MR/8wBWAGf4xH9EAWUAc/jEf5EBegB9+MR/xwF7AHv4w3/dAV8AbPjCf8wBLA',
  'BZ+MF/rwH2/1H4wX+YAcj/V/jCf5ABk/9K+MF/jwFl/zj4wH+IAUz/Lfi/f2MBYf8p+L9/IAGT/x74v3/FANP/A/i+f2QACwDs975/BwAyAOH3vX+v/0IA',
  '4/e9f2T/OgDw975/IP8mAAr4v3/k/hMAKvjAf+D+FQA2+MF/Bv8xADP4wX9E/2YAKfjBf3f/pAA8+MJ/lf/ZAFL4w3+f/wUBWfjDf5z/OgE9+MF/vP/6AK',
  'QG0n/R/+wAqQbSf/D/wgC0BtF/FACSAMAG0X8/AGYAyQbRf3oASQDKBtF/tgBBAM4G0H/zAEwA1wbPfywBWwDfBs5/VQFdAN0Gzn9mAUgA0QbOf1kBIQDD',
  'Bs9/QwH5/70G0H8yAdb/wgbQfywBrv+4BtB/LAGL/6sG0X8mAXn/owbRfwoBif+fBtJ/2ACv/5cG03+UAN7/gwbUf0sACAByBtV/BQAlAGkG1n/D/zEAaw',
  'bWf4v/LAB1BtV/WP8dAIgG1H8r/w4AoQbSfyj/EACpBtJ/Rf8kAKcG0n9z/00AoAbTf5n/ewCuBtJ/sP+jAL4G0X+3/8QAwwbRf7X/7ACuBtF//f+v/g8E',
  '7X+t/+j+JwTsf4H/M/89BOx/bf9x/zgE7X9p/5T/GQTuf1P/nv/yA+9/M/+c/9ID8H8R/5X/vwPwfwf/lf/EA/B/Ev+O/90D738o/37//gPufyX/hP8KBO',
  '5/Fv+Y/zUE7H8N/7D/jATpfzT/q/+4BOh/ev+f/9AE53/M/5f/6wTnfwoAi/8TBeV/MwB7/z4F438yAGb/WwXifxUAVP9IBeN/6f9C/wgF5X+6/y7/oQTp',
  'f5b/Jv8yBO1/eP8i/80D8H9e/xj/fgPyf17/B/8+A/N/kf/b/hED9H/9/47+AQP0f4MARf4qA/J/xwAn/nAD73+1ADn+vwPtf14Acv7vA+1/+f+O/Tb/+H',
  '9m//f9Yf/6fxP/hP6L//x/8P72/oH//X/n/jf/R//9f77+Sv///vx/hP5G/8P++39E/jn/of76fzH+Ov+r/vl/Rv4s/9j++n9w/g//F//7f2n+Gv8s//t/',
  'Tv4//3z/+388/mv/HgD8f4X+Y/9vAPx/Bv9M/5wA/X+f/z7/zgD+fxoAJ/8YAf1/XwAI/2gB/H9dAOH+ngH7fycAwP57Aft/1v+g/gQB/H9//3v+RAD8fz',
  'v/a/52//x/A/9k/rv++n/S/lH+KP73f9L+Mf6y/fV/Mv/f/V7983/6/1D9QP3wf/QAyvyL/e5/cgGS/A/+7X9QAbP8of7xf64AHf36/vV/sqiyALOiegfd',
  'qMEAjKJ/B76oGgGioiQHlKhjAcOirAZ0qI4B2aI/BnyoxAHPog0GmagNArSi8wW6qGQClqLlBamomAKoou0FnKidAraiAwakqHwCr6IdBqGoewKyoiUGk6',
  'hnAsKiSQZ7qDAC26KNBlyoKgL2omsGTqgVAgSjewZXqMcBBaMQByuoZQExo1MH6acXAW2jQAewp/oAnqPuBn2n5wDKo7IGXqfWAOajnAZdp74A6KOwBm6n',
  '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',
  ].join(''),
  hip: [
  'AAB8KAAA8v/UKAAA8v8gKej/8v9WKcz/7v9uKZn/5/9qKXP/5P9NKUz/4v8ZKUD/y//MKFz/1f93KIT/DwAkKJ3/WQDLJ77/qAClJwkA8wDDJ3gANQHoJ7',
  'IAbQEiKMAAlwF4KLsAoAHLKMMAlwERKbYAjQFFKYkAiQFeKVUAiwFaKR0AkgE9Ke//mwEJKc//rAHCKMf/xAFtKNf/sAERKO3/fwG6J/n/PwFyJyUA9gBt',
  'J4UArACLJ9MAZwDCJ/QAGAAcKPQA',
  ].join(''),
};

/** Run: 18 frames at 30 fps = one gait cycle of 0.60 s, feet match 5.58 m/s. */
export const RUN_CLIP: ClipData = {
  name: 'Run',
  frames: 18,
  fps: 30,
  speed: 5.580,
  checksum: 49019,
  rotations: [
  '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',
  ].join(''),
  hip: [
  'NQFRKQAATgETKZL/RgHpKGT/JwHsKCv/SAG5KYL/dwFEKsP/nwFTKv//gAHpKQ8AfgEJKWAAlAETKHEAUgEqKCcAVAFbKLD/mwGaKGf/mgGkKbP/gAFsKh',
  'oAYQGxKgwAXgGfKgIASwEmKvH/',
  ].join(''),
};

const bin = (b64: string): string => atob(b64);

/** Sum of every decoded byte mod 65521 (see `checksum`). */
export function clipChecksum(d: ClipData): number {
  let s = 0;
  for (const b64 of [d.rotations, d.hip]) {
    const t = bin(b64);
    for (let i = 0; i < t.length; i++) s += t.charCodeAt(i);
  }
  return s % 65521;
}

function view(b64: string): DataView {
  const t = bin(b64);
  const u = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
  return new DataView(u.buffer);
}

const cache = new Map<string, THREE.AnimationClip>();

/**
 * The looping THREE.AnimationClip of `d` (built once, shared by every actor): a quaternion track for each bone of CLIP_BONES and the in-place
 * `hip.position` track. The closing key repeats the first key, so the cycle loops without a jump.
 */
export function buildClip(d: ClipData): THREE.AnimationClip {
  const hit = cache.get(d.name);
  if (hit) return hit;
  const rot = view(d.rotations);
  const hip = view(d.hip);
  const n = d.frames;
  const dt = 1 / d.fps;
  const times = new Float32Array(n + 1);
  for (let f = 0; f <= n; f++) times[f] = f * dt;
  const tracks: THREE.KeyframeTrack[] = [];
  CLIP_BONES.forEach((bone, b) => {
    const v = new Float32Array((n + 1) * 4);
    for (let f = 0; f <= n; f++) {
      const src = f === n ? 0 : f;
      for (let c = 0; c < 4; c++) v[f * 4 + c] = rot.getInt16(((b * n + src) * 4 + c) * 2, true) / 32767;
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, v));
  });
  const p = new Float32Array((n + 1) * 3);
  for (let f = 0; f <= n; f++) {
    const src = f === n ? 0 : f;
    for (let c = 0; c < 3; c++) p[f * 3 + c] = hip.getInt16((src * 3 + c) * 2, true) / 10000;
  }
  tracks.push(new THREE.VectorKeyframeTrack('hip.position', times, p));
  const clip = new THREE.AnimationClip(d.name, n * dt, tracks);
  cache.set(d.name, clip);
  return clip;
}
