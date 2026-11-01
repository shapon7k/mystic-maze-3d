/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import grassWalk from '../assets/sounds/grass_walk.mp3';
import wood from '../assets/sounds/wood.mp3';
import hit from '../assets/sounds/hit.mp3';
import sheep from '../assets/sounds/sheep.mp3';
import nom from '../assets/sounds/nom.mp3';
import doorOpen from '../assets/sounds/door_open.mp3';
import doorClose from '../assets/sounds/door_close.mp3';
import chest from '../assets/sounds/chest.mp3';
import zombie from '../assets/sounds/zombie.mp3';
import skeleton from '../assets/sounds/skeleton.mp3';
import cave from '../assets/sounds/cave.mp3';
import cave2 from '../assets/sounds/cave2.mp3';
import achievement from '../assets/sounds/achievement.mp3';
import musicDay from '../assets/sounds/music_day.mp3';
import musicTitle from '../assets/sounds/music_title.mp3';
import bell from '../assets/sounds/bell.mp3';
import bow from '../assets/sounds/bow.mp3';
import swing from '../assets/sounds/swing.mp3';
import villager from '../assets/sounds/villager.mp3';
import hurt from '../assets/sounds/hurt.mp3';

/**
 * Bundled sounds. Only the ones listed here are packed into the app; the full original collection stays in
 * `src/assets/sounds/library/` for later episodes (import more here as a story needs them).
 */
export const SOUNDS = {
  grass_walk: grassWalk,
  wood,
  hit,
  sheep,
  nom,
  door_open: doorOpen,
  door_close: doorClose,
  chest,
  zombie,
  skeleton,
  cave,
  cave2,
  achievement,
  music_day: musicDay,
  music_title: musicTitle,
  bell,
  bow,
  swing,
  villager,
  hurt,
} as const;

export type SoundName = keyof typeof SOUNDS;
