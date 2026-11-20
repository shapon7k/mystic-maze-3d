/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * CITY COURIER - an OPEN-WORLD GTA-style city (scene `city`, see CityBuilder.ts): a 576 m map streamed in 40 m road cells,
 * with scripted traffic and pedestrians. Mia hands Jay a delivery job; he walks to his blue car, then DRIVES wherever he likes
 * to four mission markers, in any order (the minimap shows the way). Nothing violent: it is a courier run.
 * Avenues are every 40 m, so markers sit on intersections; the garage car is parked at (-21, 4.3).
 * Jay is the realistic rigged human from Docs/humans.gltf (`kind: 'human_3d'`, HumanModel.ts); this is the only map that uses it. Mia is still a blocky skin.
 */
export const episodeCity: Episode = {
  id: 'city',
  number: 15,
  group: 'City Courier',
  label: 'CITY COURIER · DRIVE',
  title: 'The Courier Run',
  summary: 'An open-world blocky city with traffic and pedestrians. Take the car, drive anywhere and make four deliveries in any order.',
  scene: 'city',
  startHour: 10,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Jay', skin: 4, pos: [-17, 6.2], yaw: Math.PI, hero: true, kind: 'human_3d' },
    { id: 'mia', name: 'Mia', skin: 1, pos: [-14.6, 6.4], yaw: Math.PI * 0.75 },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.25 },
    { type: 'cam', shot: { kind: 'crane', at: [-10, 0], from: 12, to: 46, seconds: 8 } },
    { type: 'title', text: 'City Courier', sub: 'The Courier Run', seconds: 3.6 },
    { type: 'say', who: 'mia', text: 'Morning, Jay! Four deliveries today and the whole city is yours to drive. Do them in any order you like, but watch the traffic.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'say', who: 'mia', text: 'Your blue car is parked on the road right there. The yellow beams are the delivery spots, and the minimap shows the nearest one. Steer with the stick, and the up and down keys are gas and brake.', shot: { kind: 'two', a: 'hero', b: 'mia' } },
    { type: 'say', who: 'hero', text: 'Got it. I will start with whatever is closest. See you at the garage!', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Get in the blue car', target: [-21, 6.4], radius: 1.8 },
    {
      type: 'drive',
      objective: 'Courier run',
      car: { at: [-21, 4.3], yaw: Math.PI / 2, color: 0x2f6fe0, prop: 'garageCar' },
      ordered: false,
      goals: [
        { id: 'bakery', label: 'Bakery (north-west)', at: [-120, -80], radius: 8 },
        { id: 'bank', label: 'City Bank (north-east)', at: [120, -120], radius: 8 },
        { id: 'hotel', label: 'Grand Hotel (south-east)', at: [160, 120], radius: 8 },
        { id: 'harbour', label: 'Harbour (south-west)', at: [-160, 160], radius: 8 },
      ],
    },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'All deliveries done!' },
    { type: 'appear', who: 'mia', at: [-157, 164] },
    { type: 'face', who: 'mia', toward: 'hero' },
    { type: 'face', who: 'hero', toward: 'mia' },
    { type: 'say', who: 'mia', text: 'Four for four, and the whole city saw you do it! You are the best courier in town.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'end', text: 'Delivered!', sub: 'You finished the courier run.' },
  ],
};
