/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import BG1 from '../assets/sounds/BG1.mp3';
import bell from '../assets/sounds/bell.mp3';
import caveSound1 from '../assets/sounds/cave_sound1.mp3';
import caveSound2 from '../assets/sounds/cave_sound2.mp3';
import characterTakingDamage from '../assets/sounds/character-Taking-damage.mp3';
import chestOpenAndClose from '../assets/sounds/chest-open-and-close.mp3';
import doorClose from '../assets/sounds/door-close.mp3';
import doorOpen from '../assets/sounds/door-open.mp3';
import houseDoorOpen from '../assets/sounds/house-door-open.wav';
import houseDoorClose from '../assets/sounds/house-door-close.wav';
import fireBall from '../assets/sounds/fire-ball.mp3';
import unlockedAchievement from '../assets/sounds/Unlocked_achievement.mp3';
import eatingFood from '../assets/sounds/eating_food.mp3';
import hitSound from '../assets/sounds/hit_sound.mp3';
import sheepSounds from '../assets/sounds/sheep-sounds.mp3';
import skeletonNoise from '../assets/sounds/skeleton-noise.mp3';
import swordSwing from '../assets/sounds/sword-swing.mp3';
import toolBreak from '../assets/sounds/tool-break.mp3';
import villagerSoundEffect from '../assets/sounds/villager-sound-effect.mp3';
import walkingOnGrass from '../assets/sounds/walking-on-grass.mp3';
import zombieSounds from '../assets/sounds/zombie-sounds.mp3';

/**
 * Bundled sounds. Each key is the file name (without `.mp3`) in `src/assets/sounds/`.
 * Only the ones listed here are packed into the app; the other originals stay in
 * `src/assets/sounds/library/` for later episodes. See `Docs/audio.md` for where each one is used.
 */
export const SOUNDS = {
  'BG1': BG1,
  'bell': bell,
  'cave_sound1': caveSound1,
  'cave_sound2': caveSound2,
  'character-Taking-damage': characterTakingDamage,
  'chest-open-and-close': chestOpenAndClose,
  'door-close': doorClose,
  'door-open': doorOpen,
  'house-door-open': houseDoorOpen, // own synthesized sounds (City: no Minecraft assets)
  'house-door-close': houseDoorClose,
  'fire-ball': fireBall,
  'Unlocked_achievement': unlockedAchievement,
  'eating_food': eatingFood,
  'hit_sound': hitSound,
  'sheep-sounds': sheepSounds,
  'skeleton-noise': skeletonNoise,
  'sword-swing': swordSwing,
  'tool-break': toolBreak,
  'villager-sound-effect': villagerSoundEffect,
  'walking-on-grass': walkingOnGrass,
  'zombie-sounds': zombieSounds,
} as const;

export type SoundName = keyof typeof SOUNDS;
