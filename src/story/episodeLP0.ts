/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Beat, Episode } from './types';

/** The Dark Lord strikes down the royal guards: they fall one by one (scripted, no combat logic). */
const guardsFall = (ids: string[]): Beat[] => [
  ...ids.map((id): Beat => ({ type: 'face', who: id, toward: 'malgrath' })),
  { type: 'face', who: 'malgrath', toward: ids[0] },
  ...ids.map((id): Beat => ({ type: 'anim', who: id, anim: 'attack', seconds: 0.45, sfx: 'sword-swing' })),
  { type: 'anim', who: 'malgrath', anim: 'attack', seconds: 0.7, sfx: 'fire-ball' },
  { type: 'sfx', name: 'hit_sound' },
  { type: 'sfx', name: 'character-Taking-damage' },
  ...ids.map((id): Beat => ({ type: 'vanish', who: id })),
  { type: 'wait', seconds: 0.7 },
];

/**
 * THE LOST PRINCESS - Prologue: The Kingdom of Eldoria (kingdom scene).
 * A cutscene only: the kingdom in peace, Malgrath's attack, Princess Lily taken, the King's call, Aron and his Diamond Sword.
 * Forecourt of the King's Castle (centre -20,-4), Malgrath's portal at (-20,-1), Dark Castle on the mountain far north-east.
 */
export const episodeLP0: Episode = {
  id: 'lp0',
  number: 9,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · PROLOGUE',
  title: 'The Kingdom of Eldoria',
  summary: 'A peaceful kingdom, a Dark Lord, and a Princess who is taken. The Hero steps forward.',
  scene: 'kingdom',
  startHour: 9,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: [-20, 14], yaw: Math.PI, hero: true, hidden: true },
    { id: 'king', name: 'The King', skin: 4, pos: [-22, -6.5], yaw: 0 },
    { id: 'lily', name: 'Princess Lily', skin: 1, pos: [-18.6, -6.8], yaw: 0 },
    { id: 'g1', name: 'Royal Guard', skin: 5, weapon: 1, pos: [-26.5, -6], yaw: 0 },
    { id: 'g2', name: 'Royal Guard', skin: 5, weapon: 1, pos: [-13.5, -6], yaw: 0 },
    { id: 'g3', name: 'Royal Guard', skin: 5, weapon: 1, pos: [-22, -9.4], yaw: 0 },
    { id: 'v1', name: 'Villager', skin: 6, pos: [-27, 1], yaw: 0.6, wander: true },
    { id: 'v2', name: 'Villager', skin: 3, pos: [-13, 1], yaw: -0.6, wander: true },
    { id: 'v3', name: 'Villager', skin: 7, pos: [-16, 3.5], yaw: -0.3, wander: true },
    { id: 'cow', name: 'Cow', skin: 0, kind: 'cow', pos: [-26, 12], wander: true },
    { id: 'sheep', name: 'Sheep', skin: 0, kind: 'sheep', pos: [-28, 17], wander: true },
    { id: 'malgrath', name: 'Dark Lord Malgrath', skin: 2, weapon: 5, scale: 1.25, pos: [-20, -1], yaw: Math.PI, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.5, loop: false },
    { type: 'cam', shot: { kind: 'crane', at: [-20, -4], from: 4, to: 20, seconds: 13 } },
    { type: 'title', text: 'THE LOST PRINCESS', sub: "A Hero's Journey", seconds: 3.6 },
    { type: 'title', text: 'Kingdom of Eldoria', sub: 'Far away, there was a beautiful kingdom.', seconds: 4 },
    { type: 'title', text: 'Princess Lily', sub: 'She was brave, kind and clever. Everyone in the kingdom loved her.', seconds: 4.4 },
    { type: 'say', who: 'king', text: 'Lily, my daughter. Listen to them: the whole kingdom is singing your name.', shot: { kind: 'two', a: 'king', b: 'lily' } },
    { type: 'anim', who: 'v1', anim: 'cheer', seconds: 1.2 },
    { type: 'anim', who: 'lily', anim: 'wave', seconds: 1.3 },
    { type: 'say', who: 'lily', text: 'And I love every one of them, Father.', shot: { kind: 'close', on: 'lily' } },

    // the attack
    { type: 'music', name: 'cave_sound2', volume: 0.4 },
    { type: 'time', hour: 19, seconds: 4 },
    { type: 'prop', name: 'darkClouds', show: true },
    { type: 'cam', shot: { kind: 'wide', at: [-20, -4] } },
    { type: 'sfx', name: 'fire-ball' },
    { type: 'say', who: 'king', text: 'What is this darkness? The sky... it is turning black!', shot: { kind: 'close', on: 'king' } },
    { type: 'prop', name: 'portal', show: true },
    { type: 'appear', who: 'malgrath' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'cam', shot: { kind: 'two', a: 'king', b: 'malgrath' } },
    { type: 'say', who: 'malgrath', text: 'Kneel, people of Eldoria! This kingdom now belongs to Dark Lord Malgrath!', shot: { kind: 'close', on: 'malgrath' } },
    { type: 'prop', name: 'fires', show: true },
    { type: 'vanish', who: 'v1' },
    { type: 'vanish', who: 'v2' },
    { type: 'vanish', who: 'v3' },
    { type: 'sfx', name: 'character-Taking-damage', volume: 0.5 },
    { type: 'say', who: 'king', text: 'Guards! Stop him!', shot: { kind: 'close', on: 'king' } },
    { type: 'walk', who: 'g1', to: [-23, -3.2], speed: 3.4, wait: false },
    { type: 'walk', who: 'g2', to: [-17, -3.2], speed: 3.4, wait: false },
    { type: 'walk', who: 'g3', to: [-20, -4.8], speed: 3.4, shot: { kind: 'wide', at: [-20, -4] } },
    ...guardsFall(['g1', 'g2', 'g3']),
    { type: 'walk', who: 'lily', to: [-19.8, -4.4], speed: 2.6, shot: { kind: 'two', a: 'lily', b: 'malgrath' } },
    { type: 'say', who: 'lily', text: 'Leave my people alone, Malgrath!', shot: { kind: 'close', on: 'lily' } },
    { type: 'say', who: 'malgrath', text: 'Give me the Magic Crystal, Princess. With it, this whole kingdom will bow to me!', shot: { kind: 'close', on: 'malgrath' } },
    { type: 'say', who: 'lily', text: 'Never!', shot: { kind: 'close', on: 'lily' } },
    { type: 'anim', who: 'malgrath', anim: 'attack', seconds: 0.8, sfx: 'fire-ball' },
    { type: 'anim', who: 'lily', anim: 'defend', seconds: 0.6 },
    { type: 'vanish', who: 'lily' },
    { type: 'sfx', name: 'fire-ball' },
    { type: 'say', who: 'malgrath', text: 'You will see my castle soon enough. Come and get her, if you dare!', shot: { kind: 'close', on: 'malgrath' } },
    { type: 'vanish', who: 'malgrath' },
    { type: 'prop', name: 'portal', show: false },
    { type: 'sfx', name: 'fire-ball' },
    { type: 'wait', seconds: 0.8 },
    { type: 'say', who: 'king', text: 'LILY!!!', shot: { kind: 'close', on: 'king' } },

    // the Dark Castle on the mountain
    { type: 'cam', shot: { kind: 'fixed', pos: [26, 10, -26], look: [49, 70, -78] } },
    { type: 'title', text: 'The Dark Castle', sub: 'Malgrath carried the Princess to his castle on a massive mountain, surrounded by dense forest, dangerous rivers and monsters.', seconds: 6 },
    { type: 'title', text: 'The Tower', sub: 'He locked Lily in a tall tower. He wants the Magic Crystal she carries, to rule the whole kingdom.', seconds: 5.6 },

    // the next morning
    { type: 'music', name: 'BG1', volume: 0.35 },
    { type: 'time', hour: 7.5, seconds: 3 },
    { type: 'prop', name: 'darkClouds', show: false },
    { type: 'prop', name: 'fires', show: false },
    { type: 'appear', who: 'v1' },
    { type: 'appear', who: 'v2' },
    { type: 'appear', who: 'v3' },
    { type: 'cam', shot: { kind: 'crane', at: [-20, -4], from: 3, to: 13, seconds: 8 } },
    { type: 'say', who: 'king', text: 'Whoever frees my daughter and brings her home shall be the greatest Hero of the kingdom!', shot: { kind: 'close', on: 'king' } },
    { type: 'title', text: 'Many warriors tried', sub: 'But none returned from the Castle.', seconds: 3.8 },

    // Aron steps forward
    { type: 'appear', who: 'hero', at: [-20, 14] },
    { type: 'walk', who: 'hero', to: [-20, -1.2], speed: 3.2, shot: { kind: 'follow', on: 'hero' } },
    { type: 'face', who: 'king', toward: 'hero' },
    { type: 'face', who: 'hero', toward: 'king' },
    { type: 'say', who: 'hero', text: 'I will find the Princess. I will defeat the Dark Lord. And I will bring her home.', shot: { kind: 'two', a: 'hero', b: 'king' } },
    { type: 'say', who: 'king', text: 'Brave young man, you will not go empty-handed. Take this sword from the royal armory.', shot: { kind: 'close', on: 'king' } },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Received: Diamond Sword', icon: 'diamond' },
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.9, sfx: 'sword-swing' },
    { type: 'say', who: 'hero', text: 'A Diamond Sword. Thank you, my King. I will not fail.', shot: { kind: 'close', on: 'hero' } },

    // the road begins
    { type: 'walk', who: 'hero', to: [-20, 8], speed: 3.4, shot: { kind: 'follow', on: 'hero' } },
    { type: 'walk', who: 'hero', to: [2, 8], speed: 3.4, shot: { kind: 'follow', on: 'hero' } },
    { type: 'cam', shot: { kind: 'fixed', pos: [-16, 7, 20], look: [2, 1.5, 8] } },
    { type: 'wait', seconds: 2.5 },
    { type: 'end', text: 'The Adventure Begins', sub: 'Aron sets out to find Princess Lily' },
  ],
};
