/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * THE HARVEST ROAD - Level 2: The City Kitchen (Sumi opens BuyNow and orders). Village scene, evening.
 * Control targets are the ones proven open in Episode 1 / Village Raid: (0,22), (0,9), (2.5,2.5).
 */
export const episodeHR2: Episode = {
  id: 'hr2',
  number: 17,
  group: 'The Harvest Road',
  label: 'THE HARVEST ROAD · LEVEL 2',
  title: 'The City Kitchen',
  summary: 'Sumi’s little son is hungry. She opens BuyNow and finds fresh vegetables straight from Rahim’s stall.',
  scene: 'village',
  startHour: 17,
  moonPhase: 0.25,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Sumi', skin: 4, pos: [0, 40], yaw: Math.PI, hero: true },
    { id: 'nabil', name: 'Nabil', skin: 5, pos: [-1.2, 12], yaw: 0 },
    { id: 'lantern', name: 'The Lantern', skin: 4, pos: [1.6, 30], yaw: Math.PI },
    { id: 'rahim', name: 'Rahim', skin: 3, pos: [3.2, 0.5], yaw: Math.PI * 0.5 },
  ],
  beats: [
    { type: 'music', name: 'BG1', volume: 0.3 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 14], from: 3, to: 15, seconds: 7 } },
    { type: 'title', text: 'Level 2', sub: 'The City Kitchen', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'Wilted vegetables again. Nabil needs something fresh tonight.', shot: { kind: 'close', on: 'hero' } },
    { type: 'walk', who: 'hero', to: [0, 22], speed: 2.6, shot: { kind: 'follow', on: 'hero' } },
    { type: 'sfx', name: 'bell' },
    { type: 'toast', text: 'A green icon glows: BuyNow', icon: 'diamond' },
    { type: 'say', who: 'lantern', text: 'Fresh from the field, and the price is fair. Look at the stalls nearby.', shot: { kind: 'two', a: 'hero', b: 'lantern' } },

    { type: 'control', objective: 'Browse the stalls', target: [0, 9], radius: 1.8 },
    { type: 'toast', text: 'Stall found: Rahim · Tomatoes · Amaranth · Pumpkin' },
    { type: 'say', who: 'hero', text: 'Direct from the farmer. Tomatoes, amaranth and a pumpkin, please.', shot: { kind: 'close', on: 'hero' } },
    { type: 'toast', text: 'Basket: 3 items' },
    { type: 'toast', text: 'Delivery: Home delivery' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Order placed' },
    { type: 'say', who: 'nabil', text: 'Mama, will we eat tomatoes tonight?', shot: { kind: 'close', on: 'nabil' } },
    { type: 'say', who: 'hero', text: 'Yes, my love. Fresh ones.' },

    // Rahim's side: the order arrives
    { type: 'control', objective: 'See the order on Rahim’s phone', target: [2.5, 2.5], radius: 3.8 },
    { type: 'face', who: 'rahim', toward: 'hero' },
    { type: 'sfx', name: 'bell' },
    { type: 'toast', text: 'New order! Accept', icon: 'apple' },
    { type: 'say', who: 'rahim', text: 'A new order! Accept. Now pack it fresh.', shot: { kind: 'close', on: 'rahim' } },
    { type: 'anim', who: 'rahim', anim: 'cheer', seconds: 1.2 },
    { type: 'toast', text: 'Status: Placed → Accepted → Packed' },
    { type: 'end', text: 'Level Complete!', sub: 'The order is packed. Next: the Baron’s Gate' },
  ],
};
