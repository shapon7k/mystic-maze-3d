/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { TOWER as T } from './towerLayout';
import { chestShot } from './lostPrincess';

/** The three "open a chest, take a Magic Rune" steps: the Rune always comes out of its chest. */
const runeFromChest = (n: 1 | 2 | 3, objective: string) =>
  [
    { type: 'control' as const, objective, target: T.chests[n].target, radius: T.chestRadius },
    ...chestShot(T.chests[n].chest),
    { type: 'sfx' as const, name: 'chest-open-and-close' },
    { type: 'prop' as const, name: 'chest' + n, show: false },
    { type: 'prop' as const, name: 'chest' + n + 'Open', show: true },
    { type: 'sfx' as const, name: 'Unlocked_achievement' },
    { type: 'toast' as const, text: `From the chest: Magic Rune ${n}/3` },
  ];

/**
 * THE LOST PRINCESS - Level 5: Rescue the Princess (tower scene, see TowerBuilder.ts / towerLayout.ts).
 * Hall > corridor > Library (rune chest 1), Armory (chest 2), Crypt (chest 3) > cell door at (0,-27), Lily at (0,-30.5).
 */
export const episodeLP5: Episode = {
  id: 'lp5',
  number: 7,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · LEVEL 5',
  title: 'Rescue the Princess',
  summary: 'Three Magic Runes, each locked in a chest, unlock the iron door that holds Princess Lily.',
  scene: 'tower',
  startHour: 22,
  moonPhase: 0.42,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: T.spawn, yaw: Math.PI, hero: true },
    { id: 'lily', name: 'Princess Lily', skin: 1, pos: T.cell.lily, yaw: 0 },
  ],
  beats: [
    { type: 'give', who: 'hero', weapon: 4, toast: '' },
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 30], from: 3, to: 16, seconds: 6 } },
    { type: 'title', text: 'Level 5', sub: 'Rescue the Princess', seconds: 3.4 },

    // 1. enter the tower
    { type: 'control', objective: 'Enter the Tower', target: T.enter, radius: 2.2 },
    { type: 'cam', shot: { kind: 'fixed', pos: [0, 6, 33], look: [0, 1.8, -28] } },
    { type: 'say', who: 'hero', text: 'Torches, long corridors... and at the far end, an iron door. Princess Lily!' },
    { type: 'say', who: 'lily', text: 'You came for me? Please hurry. The Dark Lord is preparing the final ritual!', shot: { kind: 'close', on: 'lily' } },
    { type: 'say', who: 'hero', text: 'Hold on, Princess. I will open this door!', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'lily', text: 'It is sealed with Magic Runes. Three of them, locked in chests in the Library, the Armory and the Crypt!' },

    // 2. runes, each from its own chest
    { type: 'toast', text: 'Find 3 Magic Runes (0/3)' },
    ...runeFromChest(1, 'Open the chest in the Library (west)'),
    ...runeFromChest(2, 'Open the chest in the Armory (east)'),
    ...runeFromChest(3, 'Open the chest in the Crypt (south-east)'),

    // 3. place runes
    { type: 'say', who: 'hero', text: 'Three slots by the door. I will place each Rune in its place.', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Place the Runes at the cell door', target: T.cell.slotsTarget, radius: 1.5 },
    { type: 'cam', shot: { kind: 'fixed', pos: [0, 3.4, -20], look: [0, 2.4, -27] } },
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
    { type: 'walk', who: 'lily', to: T.cell.lilyOut, speed: 2, shot: { kind: 'two', a: 'hero', b: 'lily' } },
    { type: 'face', who: 'hero', toward: 'lily' },
    { type: 'face', who: 'lily', toward: 'hero' },
    { type: 'say', who: 'lily', text: 'Thank you, brave Hero! But we are not safe yet.', shot: { kind: 'close', on: 'lily' } },
    { type: 'say', who: 'hero', text: 'Where is Malgrath? What is he doing?', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'lily', text: 'My Magic Crystal is not here. It is hidden beneath the Castle. He wants its power to cover the whole Kingdom in darkness.' },
    { type: 'say', who: 'lily', text: 'We must stop him before the final ritual is complete!', shot: { kind: 'two', a: 'hero', b: 'lily' } },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'say', who: 'hero', text: 'Stay close to me, Princess. Show me the way to the Chamber beneath the Castle.' },
    { type: 'walk', who: 'lily', to: T.cell.lilyLeave, speed: 3, wait: false },
    { type: 'walk', who: 'hero', to: T.cell.hero, speed: 3, shot: { kind: 'follow', on: 'hero' } },
    { type: 'cam', shot: { kind: 'crane', at: [0, -22], from: 2, to: 11, seconds: 5 } },
    { type: 'end', text: 'Princess Rescued!', sub: 'But the expedition is not over yet.' },
  ],
};
