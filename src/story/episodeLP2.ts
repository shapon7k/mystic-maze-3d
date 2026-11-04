/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, chestShot } from './lostPrincess';
import { ABANDONED as A } from './abandonedLayout';

/**
 * THE LOST PRINCESS - Level 2: The Abandoned Village (abandoned scene, dusk; see AbandonedVillageBuilder.ts / abandonedLayout.ts).
 * Street along x = 0 from z = 40 to the north gate; soldier by his camp-fire, monsters in the plaza, potion chest in the market shed,
 * secret Map + Steel Sword in the chest on the Map square. Every item the hero picks up comes out of a chest.
 */
export const episodeLP2: Episode = {
  id: 'lp2',
  number: 4,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · LEVEL 2',
  title: 'The Abandoned Village',
  summary: "Beyond the forest lies a village once home to the Castle's soldiers, now ruled by monsters.",
  scene: 'abandoned',
  startHour: 17,
  moonPhase: 0.18,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: A.spawn, yaw: Math.PI, hero: true },
    { id: 'soldier', name: 'Wounded Soldier', skin: 3, pos: A.soldier.pos, yaw: 1.2 },
    { id: 'z1', name: 'Zombie', skin: 0, kind: 'zombie', pos: A.monsters.z1, yaw: 3, hidden: true },
    { id: 'z2', name: 'Zombie', skin: 0, kind: 'zombie', pos: A.monsters.z2, yaw: 3, hidden: true },
    { id: 'sk1', name: 'Skeleton', skin: 0, kind: 'skeleton', pos: A.monsters.sk1, yaw: 3, hidden: true },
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
    { type: 'control', objective: 'Enter the village', target: A.entrance, radius: 3 },
    { type: 'say', who: 'hero', text: 'Broken doors, cold chimneys. The Dark Lord’s monsters have taken it. Someone may still be alive.', shot: { kind: 'close', on: 'hero' } },

    // 2. wounded soldier
    { type: 'control', objective: 'Find the wounded soldier', target: A.soldier.target, radius: A.soldier.radius },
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
    approach(A.monsters.z2, A.fightFrom.z2),
    ...fight('z2', 2),
    approach(A.monsters.sk1, A.fightFrom.sk1),
    ...fight('sk1', 2, 'skeleton-noise'),
    { type: 'walk', who: 'hero', to: A.fightFrom.z1, speed: 3.4, shot: { kind: 'follow', on: 'hero' } },
    approach(A.monsters.z1, A.fightFrom.z1),
    ...fight('z1', 2),
    { type: 'toast', text: 'The village monsters are defeated' },
    { type: 'music', name: 'BG1', volume: 0.25 },

    // 4. health potion
    { type: 'control', objective: 'Open the chest in the market shed', target: A.potion.target, radius: A.potion.radius },
    ...chestShot(A.potion.chest, 'left'),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'chest1', show: false },
    { type: 'prop', name: 'chest1Open', show: true },
    { type: 'toast', text: 'From the chest: Health Potion', icon: 'potion' },
    { type: 'wait', seconds: 1.2 },
    { type: 'say', who: 'hero', text: 'A Health Potion. That will help in the Castle.', shot: { kind: 'close', on: 'hero' } },

    // 5. castle map
    { type: 'time', hour: 20, seconds: 5 },
    { type: 'control', objective: 'Open the chest on the Map square', target: A.mapChest.target, radius: A.mapChest.radius },
    ...chestShot(A.mapChest.chest),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'chest2', show: false },
    { type: 'prop', name: 'chest2Open', show: true },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'From the chest: Map of the secret path' },
    { type: 'wait', seconds: 1.4 },
    { type: 'say', who: 'hero', text: 'This map shows a secret way: a cave inside the Mountain of Shadows leads to the back of the Castle.', shot: { kind: 'close', on: 'hero' } },
    { type: 'sfx', name: 'bell' },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Reward: Steel Sword', icon: 'diamond' },
    { type: 'hold', who: 'hero', item: 'stone-sword' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 1, sfx: 'sword-swing' },
    { type: 'say', who: 'hero', text: 'A Steel Sword, left by a fallen soldier. Hold on, Princess.', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Leave through the north gate', target: A.gate.exit, radius: 1.8 },
    { type: 'walk', who: 'hero', to: A.gate.beyond, speed: 2.8, shot: { kind: 'follow', on: 'hero' } },
    { type: 'end', text: 'Level Complete!', sub: 'Reward: Steel Sword and the secret Map' },
  ],
};
