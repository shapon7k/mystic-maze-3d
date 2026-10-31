/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Ground-plane position [x, z] in metres. */
export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

/**
 * Camera shot. Hard cuts (close / medium / two / fixed) feel like film editing;
 * follow / wide / crane / orbit glide smoothly.
 */
export type Shot =
  | { kind: 'close'; on: string }
  | { kind: 'medium'; on: string }
  | { kind: 'two'; a: string; b: string }
  | { kind: 'wide'; at?: Vec2 }
  | { kind: 'follow'; on: string }
  | { kind: 'fixed'; pos: Vec3; look: Vec3 | string }
  | { kind: 'crane'; at: Vec2; from: number; to: number; seconds?: number }
  | { kind: 'orbit'; on: string; speed?: number };

export interface ActorDef {
  id: string;
  name: string;
  /** Index into the bundled skins (see Skins.ts). The hero ignores it and uses the player's chosen skin. */
  skin: number;
  pos: Vec2;
  /** Facing as a yaw where 0 faces +Z (south) and PI faces -Z (north). */
  yaw?: number;
  hero?: boolean;
}

export type Anim = 'wave' | 'cheer' | 'dance' | 'attack' | 'defend';

export type Beat =
  | { type: 'title'; text: string; sub?: string; seconds?: number }
  | { type: 'cam'; shot: Shot }
  | { type: 'say'; who: string; text: string; shot?: Shot }
  | { type: 'walk'; who: string; to: Vec2; speed?: number; wait?: boolean; shot?: Shot }
  | { type: 'face'; who: string; toward: string | Vec2 }
  | { type: 'anim'; who: string; anim: Anim; seconds?: number }
  | { type: 'wait'; seconds: number }
  /** The player walks the hero until he reaches `target` (within `radius`). */
  | { type: 'control'; objective: string; target: Vec2; radius: number }
  | { type: 'give'; who: string; weapon: number; toast: string }
  | { type: 'end'; text: string; sub?: string };

export interface Episode {
  id: string;
  number: number;
  title: string;
  summary: string;
  actors: ActorDef[];
  beats: Beat[];
}
