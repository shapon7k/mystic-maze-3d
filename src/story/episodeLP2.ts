/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach } from './lostPrincess';

/**
 * THE LOST PRINCESS - Level 2: The Abandoned Village (village scene, dusk).
 * Path along x = 0 from z = +34 to the north gate (0,-34); wounded soldier by the old house at (-14,-8).
 */
export const episodeLP2: Episode = {
  id: 'lp2',
  number: 4,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · LEVEL 2',
  title: 'The Abandoned Village',
  summary: "Beyond the forest lies a village once home to the Castle's soldiers, now ruled by monsters.",
  scene: 'village',
  startHour: 17,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: [0, 40], yaw: Math.PI, hero: true },
    { id: 'soldier', name: 'Wounded Soldier', skin: 3, pos: [-12, -2.8], yaw: 1.2 },
    { id: 'z1', name: 'Zombie', skin: 0, kind: 'zombie', pos: [5, 9], yaw: 3, hidden: true },
    { id: 'z2', name: 'Zombie', skin: 0, kind: 'zombie', pos: [-6, 6], yaw: 3, hidden: true },
    { id: 'sk1', name: 'Skeleton', skin: 0, kind: 'skeleton', pos: [-3, -2], yaw: 3, hidden: true },
  ],
  beats: [
    { type: 'give', who: 'hero', weapon: 0, toast: '' },
    { type: 'hold', who: 'hero', item: 'wood-sword' },
    { type: 'music', name: 'BG1', volume: 0.25 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 16], from: 3, to: 16, seconds: 7 } },
    { type: 'title', text: 'Level 2', sub: 'The Abandoned Village', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'After the forest, a village. The Castle soldiers once lived here. Now it is silent...', shot: { kind: 'close', on: 'hero' } },
    { type: 'time', hour: 19, seconds: 40 },

    // 1. enter the village
    { type: 'control', objective: 'Enter the village', target: [0, 22], radius: 3 },
    { type: 'say', who: 'hero', text: 'Broken doors, cold chimneys. The Dark Lord’s monsters have taken it. Someone may still be alive.', shot: { kind: 'close', on: 'hero' } },

    // 2. wounded soldier
    { type: 'control', objective: 'Find the wounded soldier', target: [-9.6, -1.8], radius: 2.8 },
    { type: 'face', who: 'soldier', toward: 'hero' },
    { type: 'say', who: 'hero', text: 'Soldier! Hold on, I will help you.', shot: { kind: 'two', a: 'hero', b: 'soldier' } },
    { type: 'say', who: 'soldier', text: 'Ugh... you are not one of them. Are you here for the Princess?' },
    { type: 'say', who: 'hero', text: 'Is she alive?' },
    { type: 'say', who: 'soldier', text: 'She is alive. But the Dark Lord is searching for her Crystal.', shot: { kind: 'close', on: 'soldier' } },
    { type: 'say', who: 'soldier', text: 'Beware. The monsters are close. Take the road north... and find the secret map.' },

    // 3. monsters
    { type: 'music', name: 'cave_sound2', volume: 0.3 },
    { type: 'appear', who: 'z1' },
    { type: 'appear', who: 'z2' },
    { type: 'appear', who: 'sk1' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'cam', shot: { kind: 'wide', at: [-3, 4] } },
    { type: 'say', who: 'hero', text: 'They found us! Stay behind me, soldier!' },
    approach([-6, 6], [-9.6, -1.8]),
    ...fight('z2', 2),
    approach([-3, -2], [-6, 4.4]),
    ...fight('sk1', 2, 'skeleton-noise'),
    { type: 'walk', who: 'hero', to: [3.5, 6], speed: 3.4, shot: { kind: 'follow', on: 'hero' } },
    approach([5, 9], [3.5, 6]),
    ...fight('z1', 2),
    { type: 'toast', text: 'The village monsters are defeated' },
    { type: 'music', name: 'BG1', volume: 0.25 },

    // 4. health potion
    { type: 'control', objective: 'Collect the Health Potion', target: [9.5, -3], radius: 2.6 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Collected: Health Potion', icon: 'potion' },
    { type: 'wait', seconds: 1.2 },
    { type: 'say', who: 'hero', text: 'A Health Potion. That will help in the Castle.', shot: { kind: 'close', on: 'hero' } },

    // 5. castle map
    { type: 'time', hour: 20, seconds: 5 },
    { type: 'control', objective: 'Find the Map of the Castle’s secret path', target: [0, -26], radius: 3 },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Found: Map of the secret path' },
    { type: 'wait', seconds: 1.4 },
    { type: 'say', who: 'hero', text: 'This map shows a secret way: a cave inside the Mountain of Shadows leads to the back of the Castle.', shot: { kind: 'close', on: 'hero' } },
    { type: 'sfx', name: 'bell' },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Reward: Steel Sword', icon: 'diamond' },
    { type: 'hold', who: 'hero', item: 'stone-sword' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 1, sfx: 'sword-swing' },
    { type: 'say', who: 'hero', text: 'A Steel Sword, left by a fallen soldier. Hold on, Princess.', shot: { kind: 'close', on: 'hero' } },
    { type: 'cam', shot: { kind: 'crane', at: [0, -28], from: 2, to: 12, seconds: 6 } },
    { type: 'end', text: 'Level Complete!', sub: 'Reward: Steel Sword and the secret Map' },
  ],
};
