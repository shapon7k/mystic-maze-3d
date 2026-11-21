/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * THE GARAGE: an indoor showroom (scene `garage`, see GarageBuilder.ts). Four cars turn slowly on lit turntables. Jay walks up to a car
 * to see its name, repaints it with the colour palette and picks one (`garage` beat). The pick is saved and the City Courier drive uses it.
 * Layout: the roll-up door is at z = +13 (Jay starts near it), the turntables are in a row at z = -4 (x = -13.5, -4.5, 4.5, 13.5).
 */
export const episodeGarage: Episode = {
  id: 'garage',
  number: 17,
  group: 'The Garage',
  label: 'THE GARAGE',
  title: 'Choose Your Car',
  summary: 'Step into a car garage: look at four cars on turntables, repaint them in any colour and choose the one you will drive.',
  scene: 'garage',
  startHour: 22,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Jay', skin: 4, pos: [0, 9], yaw: Math.PI, hero: true },
    { id: 'mia', name: 'Mia', skin: 1, pos: [2.4, 8.2], yaw: Math.PI * 0.85 },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.2 },
    { type: 'cam', shot: { kind: 'crane', at: [0, -2], from: 7, to: 22, seconds: 7 } },
    { type: 'title', text: 'The Garage', sub: 'Choose Your Car', seconds: 3.4 },
    { type: 'say', who: 'mia', text: 'This is the garage, Jay! Four cars, all ready to drive.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'say', who: 'mia', text: 'Walk up to any car on the turntables. You can repaint it with the paint colours and then choose it.', shot: { kind: 'two', a: 'hero', b: 'mia' } },
    { type: 'say', who: 'hero', text: 'A red sports car... or maybe a green SUV? Let me take a closer look!', shot: { kind: 'close', on: 'hero' } },
    { type: 'garage', objective: 'Pick a car: walk up to it, choose a colour, then tap Choose this car' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Your car is ready!' },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'end', text: 'Nice ride!', sub: 'The City Courier drive will now use your car.' },
  ],
};
