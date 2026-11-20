/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * CITY COURIER - a small GTA-style city (scene `city`, see CityBuilder.ts): one bounded map with avenues, towers, a park,
 * scripted traffic and pedestrians. Mia hands Jay a delivery job; he walks to his blue car, then DRIVES to four mission
 * markers in order (the minimap shows the way). Nothing violent: it is a courier run.
 * Avenues cross at (-30,-30), (30,-30), (30,30) and (-30,0); the garage car is parked at (-21,2.4).
 */
export const episodeCity: Episode = {
  id: 'city',
  number: 15,
  group: 'City Courier',
  label: 'CITY COURIER · DRIVE',
  title: 'The Courier Run',
  summary: 'A small blocky city with traffic and pedestrians. Take the car, follow the markers on the minimap and make four deliveries.',
  scene: 'city',
  startHour: 10,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Jay', skin: 4, pos: [-17, 6.2], yaw: Math.PI, hero: true },
    { id: 'mia', name: 'Mia', skin: 1, pos: [-14.6, 6.4], yaw: Math.PI * 0.75 },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.25 },
    { type: 'cam', shot: { kind: 'crane', at: [-10, 0], from: 12, to: 46, seconds: 8 } },
    { type: 'title', text: 'City Courier', sub: 'The Courier Run', seconds: 3.6 },
    { type: 'say', who: 'mia', text: 'Morning, Jay! Four deliveries today and the whole city is waiting. Traffic is busy, so drive carefully.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'say', who: 'mia', text: 'Your blue car is parked on the road right there. The yellow beam on your minimap shows where to go next. Steer with the stick, and the up and down keys are gas and brake.', shot: { kind: 'two', a: 'hero', b: 'mia' } },
    { type: 'say', who: 'hero', text: 'Got it. First stop, the Harbour Bakery. See you at the garage!', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Get in the blue car', target: [-21, 4.9], radius: 1.8 },
    {
      type: 'drive',
      objective: 'Courier run',
      car: { at: [-21, 2.4], yaw: Math.PI / 2, color: 0x2f6fe0, prop: 'garageCar' },
      goals: [
        { id: 'bakery', label: 'Pick up the parcels at the Bakery (north-west)', at: [-30, -30], radius: 6 },
        { id: 'bank', label: 'Deliver to the City Bank (north-east)', at: [30, -30], radius: 6 },
        { id: 'hotel', label: 'Deliver to the Grand Hotel (south-east)', at: [30, 30], radius: 6 },
        { id: 'garage', label: 'Return to the Garage (west)', at: [-30, 0], radius: 6 },
      ],
    },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'All deliveries done!' },
    { type: 'appear', who: 'mia', at: [-27, 7.4] },
    { type: 'face', who: 'mia', toward: 'hero' },
    { type: 'face', who: 'hero', toward: 'mia' },
    { type: 'say', who: 'mia', text: 'Four for four, and not a scratch on the car! You are the best courier in town.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'end', text: 'Delivered!', sub: 'You finished the courier run.' },
  ],
};
