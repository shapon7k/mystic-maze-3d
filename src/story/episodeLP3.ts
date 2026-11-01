/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, ouch } from './lostPrincess';

/**
 * THE LOST PRINCESS - Level 3: The Mountain of Shadows (wild scene).
 * Mountain at x > 14, z < -13. The cave room (prop 'cave', x 18-34, z -13 to -1) opens to the south at x = 26.
 * Crystals at (21,-10) (31,-10.5) (27,-4.2); traps at (24,-5) (28,-5) (26,-8.5).
 */
export const episodeLP3: Episode = {
  id: 'lp3',
  number: 5,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · LEVEL 3',
  title: 'The Mountain of Shadows',
  summary: "A secret cave leads behind the Castle. A giant Stone Golem guards it.",
  scene: 'wild',
  startHour: 15,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: [0, 36], yaw: Math.PI, hero: true },
    { id: 'golem', name: 'Stone Golem', skin: 0, kind: 'zombie', scale: 2.6, pos: [26, -11.5], yaw: 0, hidden: true },
  ],
  beats: [
    { type: 'give', who: 'hero', weapon: 0, toast: '' },
    { type: 'hold', who: 'hero', item: 'stone-sword' },
    { type: 'music', name: 'BG1', volume: 0.3 },
    { type: 'cam', shot: { kind: 'crane', at: [22, -16], from: 4, to: 20, seconds: 8 } },
    { type: 'title', text: 'Level 3', sub: 'The Mountain of Shadows', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'Behind the Castle rises a huge mountain. The Map says a cave inside leads to the back of the Castle.', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'hero', text: 'But the cave is guarded by a giant Stone Golem. I must be ready.' },

    // 1. path up the mountain
    { type: 'control', objective: 'Find the path up the mountain', target: [24, 6], radius: 3.2 },
    { type: 'prop', name: 'cave', show: true },
    { type: 'sfx', name: 'cave_sound1' },
    { type: 'cam', shot: { kind: 'fixed', pos: [12, 6, 12], look: [26, 1.5, -2] } },
    { type: 'say', who: 'hero', text: 'There! A dark opening in the rock. This must be the cave.' },

    // 2. enter the cave
    { type: 'control', objective: 'Enter the cave', target: [26, 0.8], radius: 1.6 },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'time', hour: 21.5, seconds: 2.5 },
    { type: 'prop', name: 'traps', show: true },
    { type: 'walk', who: 'hero', to: [26, -3], speed: 2.2, shot: { kind: 'follow', on: 'hero' } },
    { type: 'say', who: 'hero', text: 'It is dark in here. Purple light ahead... and spikes in the floor. Traps!', shot: { kind: 'close', on: 'hero' } },

    // 3. crystals and traps
    { type: 'prop', name: 'crystal1', show: true },
    { type: 'prop', name: 'crystal2', show: true },
    { type: 'prop', name: 'crystal3', show: true },
    { type: 'toast', text: 'Collect 3 Magic Crystals (0/3)' },
    { type: 'control', objective: 'Collect the first Magic Crystal', target: [21.4, -9.6], radius: 2 },
    { type: 'prop', name: 'crystal1', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Crystals 1/3' },
    { type: 'control', objective: 'Collect the second Magic Crystal', target: [30.6, -10.2], radius: 2 },
    { type: 'prop', name: 'crystal2', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Crystals 2/3' },
    { type: 'say', who: 'hero', text: 'The last crystal is between the spike traps. One careful step...', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Collect the third Magic Crystal (mind the spikes)', target: [27, -3.6], radius: 1.6 },
    { type: 'sfx', name: 'fire-ball' },
    { type: 'anim', who: 'hero', anim: 'defend', seconds: 0.8 },
    { type: 'toast', text: 'Dodged the trap!' },
    { type: 'prop', name: 'crystal3', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Crystals 3/3' },
    { type: 'wait', seconds: 1 },

    // 4+5. golem
    { type: 'sfx', name: 'cave_sound2' },
    { type: 'appear', who: 'golem' },
    { type: 'walk', who: 'hero', to: [26, -6.6], speed: 2.6 },
    { type: 'cam', shot: { kind: 'two', a: 'hero', b: 'golem' } },
    { type: 'say', who: 'golem', text: 'RRRUMBLE... The mountain is mine. Turn back, little hero.', shot: { kind: 'close', on: 'golem' } },
    { type: 'say', who: 'hero', text: 'Stone cannot stop me. I have a sworn promise to keep!', shot: { kind: 'close', on: 'hero' } },
    approach([26, -11.5], [26, -6.6]),
    { type: 'face', who: 'golem', toward: 'hero' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.7, sfx: 'sword-swing' },
    { type: 'sfx', name: 'hit_sound' },
    { type: 'anim', who: 'golem', anim: 'attack', seconds: 0.8 },
    ...ouch(),
    ...fight('golem', 4, 'zombie-sounds'),
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'prop', name: 'traps', show: false },

    // reward
    { type: 'time', hour: 22, seconds: 1 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'give', who: 'hero', weapon: 4, toast: 'Reward: Magic Sword', icon: 'diamond' },
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 1.1, sfx: 'sword-swing' },
    { type: 'say', who: 'hero', text: "The Magic Sword. It will be effective against the Dark Lord's magic.", shot: { kind: 'close', on: 'hero' } },
    { type: 'cam', shot: { kind: 'crane', at: [26, -7], from: 2, to: 10, seconds: 6 } },
    { type: 'end', text: 'Level Complete!', sub: 'Reward: Magic Sword' },
  ],
};
