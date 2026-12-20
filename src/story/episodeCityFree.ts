/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ActorDef, Beat, Episode, Vec2 } from './types';
import { GARAGE } from './garageLayout';
import { START } from '../world/worldPlan';
import { ISLAND_CAR } from './islandPlan';

/**
 * CITY GAME MODE (open world, `standalone`: the Play / Continue button on the main menu).
 *
 * There is no story and there are no missions: the game starts in FREE ROAM at once. Walk, jump, fight, take any car, fly the helicopter or
 * the plane, deliver parcels for the Courier Depot, run from the police. The game keeps itself (src/game/saveGame.ts): Continue puts the
 * player back where he stopped. (The old missions city-m1..m4, the welcome talk, Mia, Teacher Rose and the street thugs were removed; the
 * Minecraft story mode is on the `minecraft-story` branch.)
 *
 * NO BLOCKY CHARACTERS in the City: the hero is the realistic rigged human (HumanModel.ts), see heroChoice.ts and the character button.
 *
 * Buttons while walking: ATTACK, JUMP (clears 0.9 m: desks, benches, the school hedge), RUN. The Car Garage is in the corner of the map
 * (garageLayout.ts); the blue car waits inside it. Layout: avenues every 40 m (roads 10 m wide), the School block is x 10..30, z 12..32.
 */

/** Episode id of "free roam starting at a place" (Continue, and the same game for tests). */
export const CITY_ROAM_ID = 'city-roam';

/** The City sounds the missions play (names of the registry in src/game/Sounds.ts; checked by tests/citySounds.test.ts). */
export const CITY_SFX = {
  carDoor: 'car-door',
  engine: 'car-engine-start',
  fight: 'fight',
  missionComplete: 'mission-complete',
} as const;

/** Start by the Car Garage. */
const GARAGE_START: Vec2 = GARAGE.start;
const GARAGE_CAR = { at: GARAGE.car as Vec2, yaw: GARAGE.carYaw, color: 0x2f6fe0, prop: 'garageCar' };

/** Free roaming that never ends (the car stays where it was parked). */
const ROAM: Beat = { type: 'roam', objective: 'Free roam: explore the city', car: GARAGE_CAR };

const SETUP: Beat[] = [{ type: 'hold', who: 'hero', item: 'none' }, { type: 'music', name: 'BG1', volume: 0.25 }];

function cast(heroAt: Vec2): ActorDef[] {
  return [{ id: 'hero', name: 'Jay', skin: 4, pos: heroAt, yaw: Math.PI, hero: true, kind: 'human_3d' }];
}

function cityEpisode(id: string, number: number, label: string, title: string, summary: string, heroAt: Vec2, beats: Beat[]): Episode {
  return { id, number, group: 'City', label, title, summary, scene: 'city', startHour: 10, noCheats: true, standalone: true, actors: cast(heroAt), beats };
}

/** The City game: the menu entry. No cut-scene: the city is open at once. */
export const episodeCityFree: Episode = cityEpisode(
  'city-free',
  18,
  'CITY · GAME',
  'City',
  'The open-world city: walk, drive, fly and explore anywhere. The game keeps itself: Continue puts you back where you stopped.',
  GARAGE_START,
  [...SETUP, { type: 'cam', shot: { kind: 'follow', on: 'hero' } }, ROAM, { type: 'end', text: 'See you!', sub: '' }]
);

/** The same game starting at `at` (default: by the Car Garage): used by Continue (resumeEpisode). */
export function cityRoamEpisode(at: Vec2 = GARAGE_START): Episode {
  return cityEpisode(CITY_ROAM_ID, 22, 'CITY · GAME', 'City', 'The open-world city.', at, [...SETUP, { type: 'cam', shot: { kind: 'follow', on: 'hero' } }, ROAM, { type: 'end', text: 'See you!', sub: '' }]);
}

/** Episode id of the island game (the default world since S10; `?world=city` is the old city, src/world/flag.ts): free roam on the new island, nothing is saved. */
export const ISLAND_EPISODE_ID = 'city-island';

/** The island game (session S2: only the surface; places, roads and people come in the next sessions). The hero starts at the Player Home spot. */
export function islandEpisode(): Episode {
  const ep = cityEpisode(
    ISLAND_EPISODE_ID,
    23,
    'ISLAND · GAME',
    'Island',
    'The new island: free roam on the ground, with the sea all around.',
    [START.x, START.z],
    [...SETUP, { type: 'cam', shot: { kind: 'follow', on: 'hero' } }, { type: 'roam', objective: 'Free roam: explore the island', car: { at: ISLAND_CAR.at, yaw: ISLAND_CAR.yaw, color: 0x2f6fe0, prop: 'garageCar' } }, { type: 'end', text: 'See you!', sub: '' }]
  );
  return { ...ep, world: 'island' };
}
