/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach } from './lostPrincess';

/**
 * THE LOST PRINCESS - Level 1: The Forgotten Forest (wild scene).
 * Entrance (0,24), wooden sword at the oak (-6,10), goblins at (8,9) (0,-6) (-11,-8), bridge over the river at z = -4,
 * Forest Guardian waits beyond the river at (-40,-4).
 */
export const episodeLP1: Episode = {
  id: 'lp1',
  number: 3,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · LEVEL 1',
  title: 'The Forgotten Forest',
  summary: 'Princess Lily is gone. Aron must cross the Magic Forest to reach the Dark Castle.',
  scene: 'wild',
  startHour: 10,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: [0, 38], yaw: Math.PI, hero: true },
    { id: 'king', name: 'The King', skin: 4, pos: [2.6, 35], yaw: 3.6 },
    { id: 'g1', name: 'Goblin', skin: 0, kind: 'zombie', pos: [8, 9], yaw: 1.5, hidden: true },
    { id: 'g2', name: 'Goblin', skin: 0, kind: 'zombie', pos: [0, -6], yaw: 3, hidden: true },
    { id: 'g3', name: 'Goblin', skin: 0, kind: 'zombie', pos: [-11, -8], yaw: 1, hidden: true },
    { id: 'guardian', name: 'Forest Guardian', skin: 0, kind: 'zombie', scale: 2.4, pos: [-40, -4], yaw: Math.PI / 2, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.5, loop: false },
    { type: 'cam', shot: { kind: 'crane', at: [0, 30], from: 4, to: 18, seconds: 12 } },
    { type: 'title', text: 'THE LOST PRINCESS', sub: "A Hero's Journey", seconds: 3.6 },
    { type: 'title', text: 'Kingdom of Eldoria', sub: 'Princess Lily was brave, kind and clever. Everyone loved her.', seconds: 4 },
    { type: 'title', text: 'Dark Lord Malgrath', sub: 'He crushed the royal guard, carried Lily to his castle, and locked her in the tallest tower. He wants her Magic Crystal.', seconds: 5.2 },
    { type: 'music', name: 'BG1', volume: 0.3 },
    { type: 'say', who: 'king', text: 'Whoever frees my daughter and brings her home shall be the greatest Hero of the kingdom!', shot: { kind: 'close', on: 'king' } },
    { type: 'say', who: 'king', text: 'Many warriors have tried. None returned from the Castle.' },
    { type: 'face', who: 'hero', toward: 'king' },
    { type: 'say', who: 'hero', text: 'I will find the Princess. I will defeat the Dark Lord. And I will bring her home.', shot: { kind: 'two', a: 'hero', b: 'king' } },
    { type: 'title', text: 'Level 1', sub: 'The Forgotten Forest', seconds: 3.4 },
    { type: 'say', who: 'hero', text: 'The Castle is beyond the Magic Forest. Skeletons, zombies, traps... I must be careful.', shot: { kind: 'close', on: 'hero' } },

    // mission 1: the entrance
    { type: 'control', objective: 'Find the forest entrance', target: [0, 24], radius: 3 },
    { type: 'say', who: 'hero', text: 'The forest entrance. And I have no weapon. There was a sword by that old oak...', shot: { kind: 'close', on: 'hero' } },

    // mission 2: wooden sword
    { type: 'control', objective: 'Collect the Wooden Sword', target: [-5, 12.4], radius: 2 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Found: Wooden Sword' },
    { type: 'hold', who: 'hero', item: 'wood-sword' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.9, sfx: 'sword-swing' },
    { type: 'say', who: 'hero', text: 'Not much of a blade, but it will do. Something is moving in the trees...', shot: { kind: 'close', on: 'hero' } },

    // mission 3: three goblins
    { type: 'music', name: 'cave_sound2', volume: 0.3 },
    { type: 'appear', who: 'g1' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'toast', text: 'Defeat 3 Goblins (0/3)' },
    { type: 'control', objective: 'Defeat the Goblin to the east', target: [6.4, 9.2], radius: 3 },
    ...fight('g1', 2),
    { type: 'toast', text: 'Goblins defeated 1/3' },
    { type: 'appear', who: 'g2' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'control', objective: 'Defeat the Goblin to the north', target: [0, -4.4], radius: 3 },
    ...fight('g2', 2),
    { type: 'toast', text: 'Goblins defeated 2/3' },
    { type: 'appear', who: 'g3' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'control', objective: 'Defeat the last Goblin', target: [-9.4, -7.4], radius: 3 },
    ...fight('g3', 2),
    { type: 'toast', text: 'Goblins defeated 3/3' },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'music', name: 'BG1', volume: 0.3 },

    // mission 4: broken bridge
    { type: 'time', hour: 14, seconds: 3 },
    { type: 'prop', name: 'bridgeBroken', show: true },
    { type: 'control', objective: 'Cross the broken bridge', target: [-19.2, -4], radius: 2 },
    { type: 'cam', shot: { kind: 'fixed', pos: [-14, 3.6, 3], look: [-26.5, 0.4, -4] } },
    { type: 'say', who: 'hero', text: 'The bridge is broken. There is a gap in the middle. I will fix it with planks.' },
    { type: 'sfx', name: 'tool-break' },
    { type: 'wait', seconds: 0.6 },
    { type: 'sfx', name: 'tool-break' },
    { type: 'prop', name: 'bridgeBroken', show: false },
    { type: 'prop', name: 'bridge', show: true },
    { type: 'toast', text: 'Bridge repaired' },
    { type: 'walk', who: 'hero', to: [-33.5, -4], speed: 2.6, shot: { kind: 'follow', on: 'hero' } },

    // mission 5: forest guardian
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'appear', who: 'guardian' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'cam', shot: { kind: 'two', a: 'hero', b: 'guardian' } },
    { type: 'say', who: 'guardian', text: 'GRRRR... None shall pass the Forgotten Forest!', shot: { kind: 'close', on: 'guardian' } },
    { type: 'say', who: 'hero', text: "I am not afraid. Let me through, or I'll cut you down.", shot: { kind: 'close', on: 'hero' } },
    approach([-40, -4], [-33.5, -4]),
    ...fight('guardian', 4),
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'music', name: 'BG1', volume: 0.3 },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Reward: Ancient Key', icon: 'key' },
    { type: 'hold', who: 'hero', item: 'wood-sword' },
    { type: 'say', who: 'hero', text: 'The Ancient Key. It will open the outer gate of the Castle.', shot: { kind: 'close', on: 'hero' } },
    { type: 'cam', shot: { kind: 'crane', at: [-36, -4], from: 2, to: 12, seconds: 6 } },
    { type: 'end', text: 'Level Complete!', sub: 'Reward: Ancient Key' },
  ],
};
