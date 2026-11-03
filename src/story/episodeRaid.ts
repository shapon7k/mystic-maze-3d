/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, ouch } from './lostPrincess';
import { BELL } from './VillageBuilder';

/**
 * MINECRAFT BASICS - Village Raid! (Lanternvale village scene, dusk; the Village Bell prop is shown by the story).
 * Bell at BELL (-5,7), the hero holds the plaza south of the campfire at (0,9). Raiders come down the north road:
 * wave 1 two Pillagers, wave 2 Pillager + Vindicator, wave 3 Raid Captain (Vindicator) + Evoker.
 * Ends with the Achievement "Hero of the Village" (sound + title + toast).
 */
export const episodeRaid: Episode = {
  id: 'raid',
  number: 11,
  group: 'Minecraft Basics',
  label: 'MINECRAFT BASICS',
  title: 'Village Raid!',
  summary: 'A Bad Omen hangs over Lanternvale. Ring the bell, hold the plaza, and become the Hero of the Village.',
  scene: 'village',
  startHour: 18.5,
  moonPhase: 0.25,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'You', skin: 0, pos: [0, 40], yaw: Math.PI, hero: true, weapon: 4 },
    { id: 'kiko', name: 'Kiko', skin: 3, pos: [-1.2, 12], yaw: 0 },
    { id: 'bran', name: 'Elder Bran', skin: 6, pos: [3.2, 0.5], yaw: Math.PI * 0.5 },
    { id: 'mara', name: 'Mara', skin: 4, pos: [-8, 3], yaw: Math.PI * 0.5 },
    { id: 'tomas', name: 'Tomas', skin: 5, pos: [8, 4], yaw: -Math.PI * 0.5 },
    { id: 'pl1', name: 'Pillager', kind: 'pillager', skin: 0, pos: [-5, -16], yaw: 0, hidden: true },
    { id: 'pl2', name: 'Pillager', kind: 'pillager', skin: 0, pos: [5, -16], yaw: 0, hidden: true },
    { id: 'pl3', name: 'Pillager', kind: 'pillager', skin: 0, pos: [-6, -19], yaw: 0, hidden: true },
    { id: 'v1', name: 'Vindicator', kind: 'vindicator', skin: 0, pos: [6, -19], yaw: 0, hidden: true },
    { id: 'v2', name: 'Raid Captain', kind: 'vindicator', skin: 0, pos: [-3, -22], yaw: 0, scale: 1.15, hidden: true },
    { id: 'evoker', name: 'Evoker', kind: 'evoker', skin: 0, pos: [4, -22], yaw: 0, scale: 1.1, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 4], from: 3, to: 24, seconds: 8 } },
    { type: 'title', text: 'Village Raid!', sub: 'Minecraft Basics', seconds: 3.6 },
    { type: 'sfx', name: 'cave_sound1' },
    { type: 'toast', text: 'Bad Omen' },
    { type: 'say', who: 'hero', text: 'The sky has turned red over Lanternvale... A Bad Omen. A raid is coming.', shot: { kind: 'close', on: 'hero' } },

    { type: 'control', objective: 'Run into the village', target: [0, 22], radius: 3 },
    { type: 'walk', who: 'kiko', to: [-2.6, 15], speed: 4.2, wait: false },
    { type: 'say', who: 'kiko', text: 'Pillagers are marching down the north road! Ring the Village Bell, everyone must hide!', shot: { kind: 'two', a: 'hero', b: 'kiko' } },
    { type: 'prop', name: 'bell', show: true },
    { type: 'control', objective: 'Ring the Village Bell', target: [BELL[0] + 2.4, BELL[1] + 1.4], radius: 1.8 },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'The Village Bell rings!' },
    { type: 'walk', who: 'mara', to: [-9, 24], speed: 4.2, wait: false },
    { type: 'walk', who: 'tomas', to: [8, 24], speed: 4.2, wait: false },
    { type: 'wait', seconds: 1.6 },
    { type: 'say', who: 'bran', text: 'The villagers are hiding. Hold the plaza, hero! The village is in your hands.', shot: { kind: 'close', on: 'bran' } },
    { type: 'control', objective: 'Hold the plaza', target: [0, 9], radius: 1.8 },

    // wave 1
    { type: 'toast', text: 'Raid — Wave 1 of 3' },
    { type: 'appear', who: 'pl1' },
    { type: 'appear', who: 'pl2' },
    { type: 'sfx', name: 'villager-sound-effect' },
    { type: 'cam', shot: { kind: 'fixed', pos: [0, 6, 20], look: [0, 1.5, -10] } },
    { type: 'walk', who: 'pl1', to: [-2.8, 4.6], speed: 3.4, wait: false },
    { type: 'walk', who: 'pl2', to: [2.8, 4.6], speed: 3.4 },
    approach([-2.8, 4.6], [0, 9]),
    ...fight('pl1', 2, 'villager-sound-effect'),
    ...ouch(),
    approach([2.8, 4.6], [-1, 6]),
    ...fight('pl2', 2, 'villager-sound-effect'),
    { type: 'toast', text: 'Wave 1 cleared' },

    // wave 2
    { type: 'toast', text: 'Raid — Wave 2 of 3' },
    { type: 'appear', who: 'pl3' },
    { type: 'appear', who: 'v1' },
    { type: 'sfx', name: 'villager-sound-effect' },
    { type: 'walk', who: 'pl3', to: [-3.2, 4.8], speed: 3.4, wait: false },
    { type: 'walk', who: 'v1', to: [3.2, 4.8], speed: 3.6 },
    approach([-3.2, 4.8], [0, 6]),
    ...fight('pl3', 2, 'villager-sound-effect'),
    ...ouch(),
    approach([3.2, 4.8], [-1.5, 6]),
    ...fight('v1', 2, 'villager-sound-effect'),
    { type: 'toast', text: 'Wave 2 cleared' },

    // wave 3: the Raid Captain and the Evoker
    { type: 'toast', text: 'Raid — Final Wave' },
    { type: 'appear', who: 'v2' },
    { type: 'appear', who: 'evoker' },
    { type: 'sfx', name: 'cave_sound1' },
    { type: 'say', who: 'evoker', text: 'Burn the village! Captain, crush the hero!', shot: { kind: 'close', on: 'evoker' } },
    { type: 'walk', who: 'evoker', to: [3.4, 3.4], speed: 3.2, wait: false },
    { type: 'walk', who: 'v2', to: [-2.6, 4.2], speed: 3.8 },
    approach([-2.6, 4.2], [0, 6]),
    ...fight('v2', 3, 'villager-sound-effect'),
    ...ouch(),
    { type: 'say', who: 'hero', text: 'Last one. Now you, Evoker!', shot: { kind: 'close', on: 'hero' } },
    approach([3.4, 3.4], [-1.5, 6]),
    ...fight('evoker', 3, 'villager-sound-effect'),
    { type: 'vanish', who: 'evoker' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'The raid is defeated!' },

    // the villagers come out; the achievement
    { type: 'face', who: 'bran', toward: 'hero' },
    { type: 'walk', who: 'mara', to: [-5, 12], speed: 3.2, wait: false },
    { type: 'walk', who: 'tomas', to: [5, 12], speed: 3.2, wait: false },
    { type: 'say', who: 'bran', text: 'They are gone! You saved Lanternvale. Villagers, come out — our hero is here!', shot: { kind: 'close', on: 'bran' } },
    { type: 'anim', who: 'kiko', anim: 'cheer', seconds: 1.2 },
    { type: 'anim', who: 'mara', anim: 'cheer', seconds: 1.2 },
    { type: 'anim', who: 'tomas', anim: 'cheer', seconds: 1.2 },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'title', text: 'Achievement Unlocked', sub: 'Hero of the Village', seconds: 4 },
    { type: 'toast', text: 'Achievement: Hero of the Village', icon: 'diamond' },
    { type: 'toast', text: 'Gift from the villagers: Golden Apple', icon: 'apple' },
    { type: 'cam', shot: { kind: 'crane', at: [0, 6], from: 2, to: 18, seconds: 6 } },
    { type: 'end', text: 'Hero of the Village', sub: 'Lanternvale is safe.' },
  ],
};
