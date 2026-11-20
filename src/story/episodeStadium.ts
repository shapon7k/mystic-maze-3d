/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * SUNNY PARK - an OPEN-WORLD park on foot (scene `stadium`, see StadiumBuilder.ts): a playground, a pond, a cafe, a car park and a
 * full-size football stadium. Jay walks anywhere and discovers five places in any order (`explore` beat, no foes).
 * Layout: the avenue runs north-south at x = 0, the plaza with the fountain is at z 25..47, the stadium (pitch centre (0, -70)) is
 * to the north, the playground to the east (x 30..80), the pond and cafe to the west, the car park far north-west.
 */
export const episodeStadium: Episode = {
  id: 'park',
  number: 16,
  group: 'Sunny Park',
  label: 'SUNNY PARK · OPEN WORLD',
  title: 'Playground & Stadium',
  summary: 'An open-world park: swing on the playground, walk onto the pitch of a big football stadium, visit the pond, the cafe and the car park.',
  scene: 'stadium',
  startHour: 15,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Jay', skin: 4, pos: [0, 18], yaw: Math.PI, hero: true },
    { id: 'mia', name: 'Mia', skin: 1, pos: [2.6, 17.4], yaw: Math.PI * 0.8 },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.25 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 22], from: 12, to: 50, seconds: 8 } },
    { type: 'title', text: 'Sunny Park', sub: 'Playground & Stadium', seconds: 3.6 },
    { type: 'say', who: 'mia', text: 'Welcome to Sunny Park, Jay! The whole park is open, so go wherever you like.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'say', who: 'mia', text: 'The playground is to the east, the big football stadium is straight north, and the pond and the cafe are to the west. The yellow beams show the places to find.', shot: { kind: 'two', a: 'hero', b: 'mia' } },
    { type: 'say', who: 'hero', text: 'A real stadium! I am going to walk right onto the pitch. See you later!', shot: { kind: 'close', on: 'hero' } },
    {
      type: 'explore',
      objective: 'Explore Sunny Park',
      goals: [
        { id: 'playground', label: 'Playground', at: [50, 40], radius: 6 },
        { id: 'pitch', label: 'Stadium pitch', at: [0, -70], radius: 6 },
        { id: 'cafe', label: 'Cafe', at: [-24, 35], radius: 5 },
        { id: 'pond', label: 'Pond', at: [-57, 36], radius: 5 },
        { id: 'carpark', label: 'Car park', at: [-88, -77], radius: 6 },
      ],
    },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'You found every place!' },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'end', text: 'What a day!', sub: 'You explored all of Sunny Park.' },
  ],
};
