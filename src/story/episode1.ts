/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * Episode 1 - "The Lantern Keeper".
 * Village layout: a dirt path runs north-south along x = 0 (south entrance z = +34, Labyrinth gate z = -34),
 * the campfire is at the centre. Add more episodes by creating another file like this one and
 * listing it in `src/story/episodes.ts`.
 */
export const episode1: Episode = {
  id: 'ep1',
  number: 2,
  group: 'Minecraft Basics',
  title: 'The Lantern Keeper',
  summary: 'A traveller reaches the dark village of Lanternvale. Its Heart Crystal has vanished into the Labyrinth.',
  actors: [
    { id: 'hero', name: 'You', skin: 0, pos: [0, 40], yaw: Math.PI, hero: true },
    { id: 'kiko', name: 'Kiko', skin: 3, pos: [-16, 14], yaw: Math.PI * 0.5 },
    { id: 'bran', name: 'Elder Bran', skin: 6, pos: [3.2, 0.5], yaw: Math.PI * 0.5 },
  ],
  beats: [
    { type: 'cam', shot: { kind: 'crane', at: [0, 14], from: 3, to: 15, seconds: 7 } },
    { type: 'title', text: 'Episode 1', sub: 'The Lantern Keeper', seconds: 3.6 },
    { type: 'walk', who: 'hero', to: [0, 18], speed: 2.4, shot: { kind: 'follow', on: 'hero' } },
    { type: 'say', who: 'hero', text: 'So this is Lanternvale... the last village before the Labyrinth.', shot: { kind: 'close', on: 'hero' } },

    { type: 'walk', who: 'kiko', to: [-3, 17], speed: 4.2, wait: false, shot: { kind: 'two', a: 'hero', b: 'kiko' } },
    { type: 'wait', seconds: 3.2 },
    { type: 'face', who: 'hero', toward: 'kiko' },
    { type: 'anim', who: 'kiko', anim: 'wave', seconds: 1.4, sfx: 'villager-sound-effect' },
    { type: 'say', who: 'kiko', text: "Hey! A traveller! Nobody has come down the old road in ages. I'm Kiko!" },
    { type: 'say', who: 'hero', text: "I'm looking for the Elder. They say the village lanterns have gone dark." },
    { type: 'say', who: 'kiko', text: "They have! Ever since the Heart Crystal vanished. Elder Bran is by the campfire. Go, go!" },
    { type: 'anim', who: 'kiko', anim: 'cheer', seconds: 1.2 },

    { type: 'control', objective: 'Walk to Elder Bran at the campfire', target: [2.5, 2.5], radius: 3.8 },

    { type: 'face', who: 'bran', toward: 'hero' },
    { type: 'face', who: 'hero', toward: 'bran' },
    { type: 'say', who: 'bran', text: 'Welcome, traveller. Come close. The dusk grows long and the lanterns burn low.', shot: { kind: 'close', on: 'bran' } },
    { type: 'say', who: 'hero', text: 'Kiko says the Heart Crystal is gone.' },
    { type: 'say', who: 'bran', text: 'It was carried into the Labyrinth beneath the north gate. Its halls shift in the dark, and no map survives.' },
    { type: 'say', who: 'bran', text: 'Find the glowing portal at its heart. Trust only your memory, and your courage.' },
    { type: 'sfx', name: 'bell' },
    { type: 'give', who: 'hero', weapon: 1, toast: 'Received: Frost Sword' },
    { type: 'say', who: 'bran', text: 'Take this blade. The wanderers are harmless, but the shadows beyond are not.', shot: { kind: 'two', a: 'bran', b: 'hero' } },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 1.0, sfx: 'sword-swing' },
    { type: 'say', who: 'hero', text: "I won't let the lanterns die.", shot: { kind: 'close', on: 'hero' } },

    { type: 'control', objective: 'Walk to the north gate', target: [0, -26], radius: 4 },

    { type: 'cam', shot: { kind: 'fixed', pos: [9, 3, -17], look: [0, 3.2, -34] } },
    { type: 'say', who: 'hero', text: 'The Labyrinth... Time to end this darkness.', shot: { kind: 'close', on: 'hero' } },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.4 },
    { type: 'cam', shot: { kind: 'crane', at: [0, -30], from: 2, to: 11, seconds: 6 } },
    { type: 'end', text: 'To be continued', sub: 'Episode 2 is coming soon' },
  ],
};
