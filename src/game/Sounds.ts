/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// ---- sounds that are still in src/assets/sounds/ (footsteps, hits, music, the house door ...) ----
import BG1 from '../assets/sounds/BG1.mp3';
import characterTakingDamage from '../assets/sounds/character-Taking-damage.mp3';
import chestOpenAndClose from '../assets/sounds/chest-open-and-close.mp3';
import houseDoorOpen from '../assets/sounds/house-door-open.wav';
import houseDoorClose from '../assets/sounds/house-door-close.wav';
import unlockedAchievement from '../assets/sounds/Unlocked_achievement.mp3';
import eatingFood from '../assets/sounds/eating_food.mp3';
import hitSound from '../assets/sounds/hit_sound.mp3';
import swordSwing from '../assets/sounds/sword-swing.mp3';
import toolBreak from '../assets/sounds/tool-break.mp3';
import villagerSoundEffect from '../assets/sounds/villager-sound-effect.mp3';
import walkingOnGrass from '../assets/sounds/walking-on-grass.mp3';

// ---- the City sounds: src/assets/sounds/city/ ----
import carDoor from '../assets/sounds/city/car-door-opening-walking-on-leaves.mp3';
import carEngineSpeeding from '../assets/sounds/city/car-engine-speeding.mp3';
import carEngineStart from '../assets/sounds/city/car-engine-startin.mp3';
import carStarting from '../assets/sounds/city/car-starting_3yX7REv.mp3';
import fightCartoon from '../assets/sounds/city/cartoon-fight-cloud.mp3';
import faaah from '../assets/sounds/city/faaah.mp3';
import fight from '../assets/sounds/city/fighting-sound-effect.mp3';
import cityIntro from '../assets/sounds/city/gta-san-andreas-abertura-oficial.mp3';
import missionComplete from '../assets/sounds/city/gta-san-andreas-mission-complete-sound-hq.mp3';
import wasted from '../assets/sounds/city/gta-v-death-sound-effect-102.mp3';
import purchase from '../assets/sounds/city/purchase-for-my-teardrop.mp3';

/**
 * The City sound registry: every file of `src/assets/sounds/city/`, under a short name that the episodes (`{ type: 'sfx', name }`) and the
 * code (`playSfx(name)`) use. A name that is not registered is simply not played.
 *
 *   car-door            a car door opens / closes (getting into and out of the car)
 *   car-engine-start    the engine starts          car-starting  another start-up sound
 *   car-engine-speeding the engine revving / driving fast
 *   fight               a fist / street fight      fight-cartoon  the same fight, the cartoon version
 *   mission-complete    a mission is done          wasted        the hero went down
 *   purchase            buying something           faaah         a funny fail sound
 *   city-intro          the City opening jingle
 */
export const CITY_SOUNDS = {
  'car-door': carDoor,
  'car-engine-start': carEngineStart,
  'car-starting': carStarting,
  'car-engine-speeding': carEngineSpeeding,
  'fight': fight,
  'fight-cartoon': fightCartoon,
  'mission-complete': missionComplete,
  'wasted': wasted,
  'purchase': purchase,
  'faaah': faaah,
  'city-intro': cityIntro,
} as const;

export type CitySoundName = keyof typeof CITY_SOUNDS;

/** The file (in `src/assets/sounds/city/`) behind each City sound name. Used by tests to check the registry against the folder. */
export const CITY_SOUND_FILES: Record<CitySoundName, string> = {
  'car-door': 'car-door-opening-walking-on-leaves.mp3',
  'car-engine-start': 'car-engine-startin.mp3',
  'car-starting': 'car-starting_3yX7REv.mp3',
  'car-engine-speeding': 'car-engine-speeding.mp3',
  'fight': 'fighting-sound-effect.mp3',
  'fight-cartoon': 'cartoon-fight-cloud.mp3',
  'mission-complete': 'gta-san-andreas-mission-complete-sound-hq.mp3',
  'wasted': 'gta-v-death-sound-effect-102.mp3',
  'purchase': 'purchase-for-my-teardrop.mp3',
  'faaah': 'faaah.mp3',
  'city-intro': 'gta-san-andreas-abertura-oficial.mp3',
};

/**
 * Bundled sounds. Each key is the name used by `playSfx` / `playMusic`. Only the ones listed here are packed into the app.
 * The old Minecraft sounds (bell, cave, fire-ball, mob voices, the Minecraft doors) are gone from the repo, so their imports are gone too;
 * the code still asks for some of those names, which are simply not played. See `Docs/audio.md`.
 */
export const SOUNDS = {
  'BG1': BG1,
  'character-Taking-damage': characterTakingDamage,
  'chest-open-and-close': chestOpenAndClose,
  'house-door-open': houseDoorOpen, // own synthesized sounds (City: no Minecraft assets)
  'house-door-close': houseDoorClose,
  'Unlocked_achievement': unlockedAchievement,
  'eating_food': eatingFood,
  'hit_sound': hitSound,
  'sword-swing': swordSwing,
  'tool-break': toolBreak,
  'villager-sound-effect': villagerSoundEffect,
  'walking-on-grass': walkingOnGrass,
  ...CITY_SOUNDS,
} as const;

export type SoundName = keyof typeof SOUNDS;
