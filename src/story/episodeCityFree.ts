/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * CITY (open world): the City map as a game of its own (own button on the main menu, `standalone`). No story, no missions: jog around
 * the whole 576 m city, get into the blue car near the start (Get in car button / E) and drive anywhere, get out again. The minimap
 * shows the streets; the Exit button leaves the game. Same scene as City Courier (CityBuilder.ts).
 */
export const episodeCityFree: Episode = {
  id: 'city-free',
  number: 18,
  group: 'City',
  label: 'CITY · OPEN WORLD',
  title: 'City',
  summary: 'The open-world city on its own: walk or drive anywhere, no missions.',
  scene: 'city',
  startHour: 10,
  noCheats: true,
  standalone: true,
  actors: [{ id: 'hero', name: 'Jay', skin: 4, pos: [-17, 6.2], yaw: Math.PI, hero: true, kind: 'human_3d' }],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.25 },
    { type: 'cam', shot: { kind: 'crane', at: [-10, 0], from: 12, to: 40, seconds: 5 } },
    { type: 'title', text: 'City', sub: 'Open World', seconds: 2.6 },
    { type: 'toast', text: 'Walk up to the blue car and tap Get in car' },
    { type: 'roam', objective: 'Explore the city', car: { at: [-21, 4.3], yaw: Math.PI / 2, color: 0x2f6fe0, prop: 'garageCar' } },
    { type: 'end', text: 'See you!', sub: '' },
  ],
};
