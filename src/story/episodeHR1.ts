/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * THE HARVEST ROAD - Level 1: The Green Field (Rahim opens his SellNow stall). Wild scene, morning.
 * Uses only control targets already proven open in Day 1 (oak (-5,12.4), animals (7.5,18), building site (2,11)).
 */
export const episodeHR1: Episode = {
  id: 'hr1',
  number: 16,
  group: 'The Harvest Road',
  label: 'THE HARVEST ROAD · LEVEL 1',
  title: 'The Green Field',
  summary: 'Rahim picks the harvest, packs it, and opens his stall with the Lantern: his own name, his own price.',
  scene: 'wild',
  startHour: 8,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Rahim', skin: 3, pos: [0, 36], yaw: Math.PI, hero: true },
    { id: 'lantern', name: 'The Lantern', skin: 4, pos: [1.6, 30], yaw: Math.PI },
    { id: 'cow', name: 'Cow', skin: 0, kind: 'cow', pos: [-3, 24], yaw: 0.6, wander: true },
    { id: 'sheep', name: 'Sheep', skin: 0, kind: 'sheep', pos: [9, 19], yaw: 2.4, wander: true },
  ],
  beats: [
    { type: 'music', name: 'BG1', volume: 0.35 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 14], from: 3, to: 17, seconds: 7 } },
    { type: 'title', text: 'Level 1', sub: 'The Green Field', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'The Lantern shines in my hands. Let me see what it can do.', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'lantern', text: 'Choose a name for your goods, set your price, and add a photo. I will show them to the city.', shot: { kind: 'two', a: 'hero', b: 'lantern' } },
    { type: 'say', who: 'hero', text: 'My price... on my own?' },
    { type: 'say', who: 'lantern', text: 'Yes. No commission. Ever.' },

    // 1. pick the harvest
    { type: 'toast', text: 'Task: collect 5 tomatoes, 5 amaranth, 3 pumpkins' },
    { type: 'control', objective: 'Pick tomatoes by the oak tree', target: [-5, 12.4], radius: 1.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8, sfx: 'tool-break' },
    { type: 'toast', text: 'Tomatoes: 5 / 5' },
    { type: 'control', objective: 'Pick red amaranth near the animals', target: [7.5, 18], radius: 3.4 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8, sfx: 'tool-break' },
    { type: 'toast', text: 'Red amaranth: 5 / 5' },
    { type: 'say', who: 'hero', text: 'Sweet pumpkins next, then the stall.', shot: { kind: 'close', on: 'hero' } },

    // 2. pack and open the stall
    { type: 'control', objective: 'Carry the baskets to the stall', target: [2, 11], radius: 2.8 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Baskets packed' },
    { type: 'face', who: 'hero', toward: 'lantern' },
    { type: 'say', who: 'lantern', text: 'Tap me to open the stall.', shot: { kind: 'two', a: 'hero', b: 'lantern' } },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Your stall is live!', icon: 'apple' },
    { type: 'say', who: 'hero', text: 'My stall. My price. My name on it.', shot: { kind: 'close', on: 'hero' } },
    { type: 'cam', shot: { kind: 'crane', at: [2, 8], from: 2, to: 14, seconds: 5 } },
    { type: 'end', text: 'Level Complete!', sub: 'Rahim’s SellNow stall is open' },
  ],
};
