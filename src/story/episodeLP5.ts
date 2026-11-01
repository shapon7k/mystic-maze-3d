/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * THE LOST PRINCESS - Level 5: Rescue the Princess (castle scene, tower interior).
 * Tower centre (22,-22), interior x 15-29, z -29 to -15; cell door at (22,-27); runes at (17.5,-17.5) (27,-18.5) (17.5,-23.5).
 */
export const episodeLP5: Episode = {
  id: 'lp5',
  number: 7,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · LEVEL 5',
  title: 'Rescue the Princess',
  summary: 'Three Magic Runes unlock the iron door that holds Princess Lily.',
  scene: 'castle',
  startHour: 22,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: [22, -9], yaw: Math.PI, hero: true },
    { id: 'lily', name: 'Princess Lily', skin: 1, pos: [22, -29], yaw: 0 },
  ],
  beats: [
    { type: 'give', who: 'hero', weapon: 4, toast: '' },
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'prop', name: 'towerDoor', show: false },
    { type: 'prop', name: 'seal1', show: false },
    { type: 'prop', name: 'seal2', show: false },
    { type: 'prop', name: 'seal3', show: false },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'cam', shot: { kind: 'crane', at: [22, -14], from: 3, to: 14, seconds: 6 } },
    { type: 'title', text: 'Level 5', sub: 'Rescue the Princess', seconds: 3.4 },

    // 1. enter the tower
    { type: 'control', objective: 'Enter the Tower', target: [22, -17], radius: 2.2 },
    { type: 'cam', shot: { kind: 'fixed', pos: [22, 6, -15], look: [22, 1.8, -28] } },
    { type: 'say', who: 'hero', text: 'Behind that massive iron door... Princess Lily!' },
    { type: 'say', who: 'lily', text: 'You came for me? Please hurry. The Dark Lord is preparing the final ritual!', shot: { kind: 'close', on: 'lily' } },
    { type: 'say', who: 'hero', text: 'Hold on, Princess. I will open this door!', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'lily', text: 'It is not an ordinary lock. It is sealed with a Magic Seal. You need three Magic Runes!' },

    // 2. runes
    { type: 'toast', text: 'Find 3 Magic Runes (0/3)' },
    { type: 'control', objective: 'Find the first Magic Rune', target: [17.9, -17.9], radius: 1.8 },
    { type: 'prop', name: 'rune1', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Runes 1/3' },
    { type: 'control', objective: 'Find the second Magic Rune', target: [26.6, -18.6], radius: 1.8 },
    { type: 'prop', name: 'rune2', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Runes 2/3' },
    { type: 'control', objective: 'Find the third Magic Rune', target: [17.9, -23.1], radius: 1.8 },
    { type: 'prop', name: 'rune3', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Runes 3/3' },

    // 3. place runes
    { type: 'say', who: 'hero', text: 'Three slots by the door. I will place each Rune in its place.', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Place the Runes at the cell door', target: [22, -24.6], radius: 1.5 },
    { type: 'cam', shot: { kind: 'fixed', pos: [22, 3.4, -21], look: [22, 2.4, -27] } },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'slotLit1', show: true },
    { type: 'wait', seconds: 0.9 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'slotLit2', show: true },
    { type: 'wait', seconds: 0.9 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'slotLit3', show: true },
    { type: 'wait', seconds: 0.9 },
    { type: 'sfx', name: 'Unlocked_achievement' },

    // 4+5. free Lily
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'cellDoor', show: false },
    { type: 'toast', text: 'The cell door opens' },
    { type: 'walk', who: 'lily', to: [22, -25.8], speed: 2, shot: { kind: 'two', a: 'hero', b: 'lily' } },
    { type: 'face', who: 'hero', toward: 'lily' },
    { type: 'face', who: 'lily', toward: 'hero' },
    { type: 'say', who: 'lily', text: 'Thank you, brave Hero! But we are not safe yet.', shot: { kind: 'close', on: 'lily' } },
    { type: 'say', who: 'hero', text: 'Where is Malgrath? What is he doing?', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'lily', text: 'My Magic Crystal is not here. It is hidden beneath the Castle. He wants its power to cover the whole Kingdom in darkness.' },
    { type: 'say', who: 'lily', text: 'We must stop him before the final ritual is complete!', shot: { kind: 'two', a: 'hero', b: 'lily' } },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'say', who: 'hero', text: 'Stay close to me, Princess. Show me the way to the Chamber beneath the Castle.' },
    { type: 'walk', who: 'lily', to: [22, -19], speed: 3, wait: false },
    { type: 'walk', who: 'hero', to: [22, -20.4], speed: 3, shot: { kind: 'follow', on: 'hero' } },
    { type: 'cam', shot: { kind: 'crane', at: [22, -20], from: 2, to: 11, seconds: 5 } },
    { type: 'end', text: 'Princess Rescued!', sub: 'But the expedition is not over yet.' },
  ],
};
