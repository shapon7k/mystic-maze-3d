/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * THE HARVEST ROAD - Level 4: The Rider's Road (Karim delivers). Village scene, golden hour; the long north-south road is the delivery route.
 * Control targets proven open: (0,22), (0,9), (2.5,2.5), (0,-26).
 */
export const episodeHR4: Episode = {
  id: 'hr4',
  number: 19,
  group: 'The Harvest Road',
  label: 'THE HARVEST ROAD · LEVEL 4',
  title: "The Rider's Road",
  summary: 'A delivery request pings on Karim’s Rider app. Pick up the paper bags and bring them home before sunset.',
  scene: 'village',
  startHour: 16.5,
  moonPhase: 0.25,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Karim', skin: 2, pos: [0, 40], yaw: Math.PI, hero: true },
    { id: 'rahim', name: 'Rahim', skin: 3, pos: [3.2, 0.5], yaw: Math.PI * 0.5 },
    { id: 'sumi', name: 'Sumi', skin: 4, pos: [-1.2, -22], yaw: 0 },
    { id: 'fog1', name: 'Fog Wisp', skin: 7, pos: [-6, 14], yaw: 0, hidden: true },
  ],
  beats: [
    { type: 'music', name: 'BG1', volume: 0.35 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 14], from: 3, to: 15, seconds: 7 } },
    { type: 'title', text: 'Level 4', sub: "The Rider's Road", seconds: 3.6 },
    { type: 'sfx', name: 'bell' },
    { type: 'toast', text: 'Delivery request: Shonapur → City', icon: 'arrow' },
    { type: 'say', who: 'hero', text: 'Pickup, then straight to the city. No detours.', shot: { kind: 'close', on: 'hero' } },
    { type: 'toast', text: 'Accepted on BuyNow Rides' },

    { type: 'control', objective: 'Ride to Rahim’s stall to pick up', target: [2.5, 2.5], radius: 3.8 },
    { type: 'face', who: 'rahim', toward: 'hero' },
    { type: 'say', who: 'rahim', text: 'Keep them cool and fresh, brother.', shot: { kind: 'two', a: 'rahim', b: 'hero' } },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Picked up: 2 paper bags' },

    // the road
    { type: 'time', hour: 18, seconds: 30 },
    { type: 'appear', who: 'fog1' },
    { type: 'sfx', name: 'cave_sound1', volume: 0.5 },
    { type: 'say', who: 'hero', text: 'Fog Wisps drifting over the road. The Baron is not happy.', shot: { kind: 'close', on: 'hero' } },
    { type: 'walk', who: 'fog1', to: [-6, 4], speed: 2.4, wait: false },
    { type: 'control', objective: 'Dodge the fog: reach the north road', target: [0, -26], radius: 4 },
    { type: 'vanish', who: 'fog1' },
    { type: 'toast', text: 'The Wisps fade in the evening light' },

    // the door
    { type: 'face', who: 'sumi', toward: 'hero' },
    { type: 'cam', shot: { kind: 'two', a: 'hero', b: 'sumi' } },
    { type: 'sfx', name: 'door-open' },
    { type: 'say', who: 'sumi', text: 'You came so fast! Thank you.', shot: { kind: 'close', on: 'sumi' } },
    { type: 'anim', who: 'sumi', anim: 'wave', seconds: 1.2, sfx: 'villager-sound-effect' },
    { type: 'toast', text: 'Delivered · Cash collected', icon: 'apple' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'end', text: 'Level Complete!', sub: 'Fresh vegetables reached the door' },
  ],
};
