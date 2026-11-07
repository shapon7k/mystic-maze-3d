/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, ouch } from './lostPrincess';

/**
 * THE HARVEST ROAD - Level 3: The Baron's Gate (darkcastle scene; the Baron's gate is the castle gate).
 * Same coordinates as Level 4 of The Lost Princess: bridge (0,32.2), gate (0,28.4), guards at (-3.4,21.5) and (3.4,21.5), (-5,10).
 */
export const episodeHR3: Episode = {
  id: 'hr3',
  number: 18,
  group: 'The Harvest Road',
  label: 'THE HARVEST ROAD · LEVEL 3',
  title: "The Baron's Gate",
  summary: 'The only road to the city passes the Baron’s Gate. The Toll Collectors want forty percent, or the cart stays.',
  scene: 'darkcastle',
  startHour: 15,
  moonPhase: 0.5,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Rahim', skin: 3, pos: [0, 41], yaw: Math.PI, hero: true },
    { id: 'lantern', name: 'The Lantern', skin: 4, pos: [1.6, 38], yaw: Math.PI },
    { id: 't1', name: 'Toll Collector', skin: 7, pos: [-3.4, 21.5], yaw: 0 },
    { id: 't2', name: 'Toll Collector', skin: 7, pos: [3.4, 21.5], yaw: 0 },
    { id: 't3', name: 'Toll Collector', skin: 7, pos: [-5, 10], yaw: 0, hidden: true },
    { id: 't4', name: 'Toll Collector', skin: 7, pos: [5, 10], yaw: 0, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'wood-sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.3 },
    { type: 'cam', shot: { kind: 'crane', at: [10, 14], from: 3, to: 22, seconds: 8 } },
    { type: 'title', text: 'Level 3', sub: "The Baron's Gate", seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'Baron Cut’s gate. Every cart from Shonapur ends here.', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'lantern', text: 'Stay close. Where I shine, no commission is owed.', shot: { kind: 'two', a: 'hero', b: 'lantern' } },

    { type: 'control', objective: 'Cross the bridge with the cart', target: [0, 32.2], radius: 1.6 },
    { type: 'control', objective: 'Walk up to the gate', target: [0, 28.4], radius: 2.2 },
    { type: 'face', who: 't1', toward: 'hero' },
    { type: 'face', who: 't2', toward: 'hero' },
    { type: 'say', who: 't1', text: 'Nothing passes without the Baron’s cut! Forty percent, or the cart stays!', shot: { kind: 'wide', at: [0, 23] } },
    { type: 'say', who: 'hero', text: 'This is my cut. I earned it.', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'lantern', text: 'No commission zone.' },

    // wave 1
    { type: 'toast', text: 'Gate fight · Wave 1 of 2' },
    { type: 'walk', who: 'hero', to: [0, 25], speed: 3 },
    approach([-3.4, 21.5], [0, 25]),
    ...fight('t1', 2, 'villager-sound-effect'),
    ...ouch(),
    approach([3.4, 21.5], [-1, 23]),
    ...fight('t2', 2, 'villager-sound-effect'),
    { type: 'toast', text: 'Wave 1 cleared' },

    // wave 2
    { type: 'toast', text: 'Gate fight · Wave 2 of 2' },
    { type: 'appear', who: 't3' },
    { type: 'appear', who: 't4' },
    { type: 'sfx', name: 'cave_sound1' },
    { type: 'say', who: 't3', text: 'Bring the ledger shields!', shot: { kind: 'close', on: 't3' } },
    { type: 'walk', who: 'hero', to: [0, 17], speed: 3, shot: { kind: 'follow', on: 'hero' } },
    approach([-5, 10], [0, 17]),
    ...fight('t3', 3, 'villager-sound-effect'),
    ...ouch(),
    approach([5, 10], [-1, 12]),
    ...fight('t4', 3, 'villager-sound-effect'),

    // the chain breaks
    { type: 'face', who: 'hero', toward: 'lantern' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'prop', name: 'gate', show: false },
    { type: 'prop', name: 'gateOpen', show: true },
    { type: 'sfx', name: 'door-open' },
    { type: 'toast', text: 'The Baron’s Gate is open' },
    { type: 'say', who: 'hero', text: 'The road is free. Now the cart can go to the city.', shot: { kind: 'close', on: 'hero' } },
    { type: 'end', text: 'Level Complete!', sub: 'The road to the city is open' },
  ],
};
