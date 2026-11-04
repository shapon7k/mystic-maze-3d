/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, ouch, chestShot } from './lostPrincess';

/**
 * THE LOST PRINCESS - Level 4: The Dark Castle (Map 4, scene `darkcastle`, night; see DarkCastleBuilder.ts).
 * Start (0,41) -> Lava Bridge (0,32) -> main gate (0,26) -> courtyard; seals at (-14,10) (14,10) (0,-8);
 * Princess's Tower door at (22,-14). Chests (items are taken from them): (8.5,18) potion, (9,-1) arrows, (28,-10) apple.
 * No Cheat Blocks here (noCheats).
 */
export const episodeLP4: Episode = {
  id: 'lp4',
  number: 6,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · LEVEL 4',
  title: 'The Dark Castle',
  summary: 'Black walls, blue light in the tower windows, and Dark Knights at the gate.',
  scene: 'darkcastle',
  startHour: 20.5,
  moonPhase: 0.38,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: [0, 41], yaw: Math.PI, hero: true },
    { id: 'k1', name: 'Dark Knight', skin: 7, weapon: 5, pos: [-3.4, 21.5], yaw: 0, hidden: false },
    { id: 'k2', name: 'Dark Knight', skin: 7, weapon: 5, pos: [3.4, 21.5], yaw: 0 },
    { id: 'k3', name: 'Dark Knight', skin: 7, weapon: 5, pos: [-5, 10], yaw: 0, hidden: true },
    { id: 'malgrath', name: 'Dark Lord Malgrath', skin: 2, weapon: 5, scale: 1.25, pos: [22, -12.8], yaw: 0, hidden: true },
  ],
  beats: [
    { type: 'give', who: 'hero', weapon: 4, toast: '' },
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'cam', shot: { kind: 'crane', at: [10, 14], from: 3, to: 22, seconds: 8 } },
    { type: 'title', text: 'Level 4', sub: 'The Dark Castle', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'At last, the Dark Castle. Black stone walls, and blue light in the windows of the tall tower.', shot: { kind: 'close', on: 'hero' } },
    { type: 'cam', shot: { kind: 'fixed', pos: [-9, 10, 44], look: [22, 12, -14] } },
    { type: 'say', who: 'hero', text: 'Princess Lily... I can see her in the tower. But the gate is guarded by Dark Knights.' },

    // 0. the lava moat and the bridge
    { type: 'say', who: 'hero', text: 'A moat of lava, and only one narrow bridge across it. Careful now.', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Cross the Lava Bridge', target: [0, 32.2], radius: 1.6 },

    // 1. main gate
    { type: 'control', objective: 'Open the Castle’s main gate', target: [0, 28.4], radius: 2.2 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Used: Ancient Key', icon: 'diamond' },
    { type: 'wait', seconds: 1 },
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'gate', show: false },
    { type: 'prop', name: 'gateOpen', show: true },
    { type: 'wait', seconds: 0.8 },

    // 2. dark knights
    { type: 'face', who: 'k1', toward: 'hero' },
    { type: 'face', who: 'k2', toward: 'hero' },
    { type: 'say', who: 'k1', text: 'Intruder! The Dark Lord has ordered: no one enters!', shot: { kind: 'wide', at: [0, 23] } },
    { type: 'say', who: 'hero', text: 'Then I will open the way myself.' },
    { type: 'walk', who: 'hero', to: [0, 25], speed: 3 },
    approach([-3.4, 21.5], [0, 25]),
    ...fight('k1', 2, 'skeleton-noise'),
    ...ouch(),
    approach([3.4, 21.5], [-1, 23]),
    ...fight('k2', 2, 'skeleton-noise'),
    { type: 'toast', text: 'The gate guards are defeated' },

    // supplies: every item the hero picks up comes out of a chest
    { type: 'control', objective: 'Open the supply chest by the gate', target: [8.5, 19.8], radius: 1.6 },
    ...chestShot([8.5, 18]),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'chest1', show: false },
    { type: 'prop', name: 'chest1Open', show: true },
    { type: 'toast', text: 'From the chest: Health Potion', icon: 'potion' },
    { type: 'wait', seconds: 0.8 },

    // 3. courtyard
    { type: 'control', objective: 'Cross the Courtyard', target: [-10, 14], radius: 3.5 },
    { type: 'appear', who: 'k3' },
    { type: 'sfx', name: 'skeleton-noise' },
    { type: 'say', who: 'k3', text: 'You will go no further!', shot: { kind: 'close', on: 'k3' } },
    approach([-5, 10], [-10, 14]),
    ...fight('k3', 2, 'skeleton-noise'),

    // 4. three magic seals
    { type: 'say', who: 'hero', text: 'Three blue Magic Seals glow on the ground. They must be deactivated to open the Tower.', shot: { kind: 'close', on: 'hero' } },
    { type: 'toast', text: 'Deactivate 3 Magic Seals (0/3)' },
    { type: 'control', objective: 'Deactivate the first Magic Seal', target: [-14, 10], radius: 1.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8, sfx: 'sword-swing' },
    { type: 'prop', name: 'seal1', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Seals 1/3' },
    { type: 'control', objective: 'Deactivate the second Magic Seal', target: [14, 10], radius: 1.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8, sfx: 'sword-swing' },
    { type: 'prop', name: 'seal2', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Seals 2/3' },
    { type: 'control', objective: 'Open the chest in the courtyard', target: [9, 1.4], radius: 1.6 },
    ...chestShot([9, -1]),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'chest2', show: false },
    { type: 'prop', name: 'chest2Open', show: true },
    { type: 'toast', text: 'From the chest: Arrows x16', icon: 'arrow' },
    { type: 'wait', seconds: 0.8 },
    { type: 'control', objective: 'Deactivate the third Magic Seal', target: [0, -8], radius: 1.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8, sfx: 'sword-swing' },
    { type: 'prop', name: 'seal3', show: false },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Magic Seals 3/3' },
    { type: 'control', objective: 'Open the chest by the Tower', target: [26, -10], radius: 1.6 },
    ...chestShot([28, -10]),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'chest3', show: false },
    { type: 'prop', name: 'chest3Open', show: true },
    { type: 'toast', text: 'From the chest: Golden Apple', icon: 'apple' },
    { type: 'wait', seconds: 0.8 },

    // 5. the tower, and the twist
    { type: 'control', objective: 'Reach the Princess’s Tower door', target: [22, -8.6], radius: 2.4 },
    { type: 'sfx', name: 'cave_sound1' },
    { type: 'appear', who: 'malgrath' },
    { type: 'face', who: 'hero', toward: 'malgrath' },
    { type: 'face', who: 'malgrath', toward: 'hero' },
    { type: 'cam', shot: { kind: 'two', a: 'hero', b: 'malgrath' } },
    { type: 'say', who: 'malgrath', text: 'You are too late, Hero. By midnight, the Crystal will belong to me!', shot: { kind: 'close', on: 'malgrath' } },
    { type: 'say', who: 'hero', text: 'Not while I still stand, Malgrath!', shot: { kind: 'close', on: 'hero' } },
    { type: 'cam', shot: { kind: 'two', a: 'hero', b: 'malgrath' } },
    { type: 'anim', who: 'malgrath', anim: 'attack', seconds: 0.7, sfx: 'sword-swing' },
    { type: 'anim', who: 'hero', anim: 'defend', seconds: 0.5 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.7, sfx: 'sword-swing' },
    { type: 'sfx', name: 'hit_sound' },
    { type: 'anim', who: 'malgrath', anim: 'attack', seconds: 0.7, sfx: 'sword-swing' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.7, sfx: 'sword-swing' },
    { type: 'sfx', name: 'hit_sound' },
    { type: 'sfx', name: 'cave_sound2' },
    { type: 'say', who: 'malgrath', text: 'Enough! A magical Barrier will hold you. Run, little hero... and watch your Princess fade!' },
    { type: 'vanish', who: 'malgrath' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'say', who: 'hero', text: 'He escaped! Now I must reach the Princess, quickly!', shot: { kind: 'close', on: 'hero' } },
    { type: 'prop', name: 'towerDoor', show: false },
    { type: 'sfx', name: 'door-open' },
    { type: 'toast', text: 'The Tower door is open' },
    { type: 'cam', shot: { kind: 'crane', at: [22, -12], from: 2, to: 12, seconds: 6 } },
    { type: 'end', text: 'Level Complete!', sub: 'Malgrath escaped. Hurry to the Tower!' },
  ],
};
