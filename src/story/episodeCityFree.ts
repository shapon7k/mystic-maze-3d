/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ActorDef, Beat, Episode, Vec2 } from './types';
import { START } from '../world/worldPlan';
import { ISLAND_CAR } from './islandPlan';

/**
 * CITY GAME MODE (open world, `standalone`: the Play / Continue button on the main menu).
 *
 * There is no story and there are no missions: the game starts in FREE ROAM at once. Walk, jump, fight, take any car, fly the helicopter or
 * the plane, run from the police. The old square city was removed in S10 B1; the world is the island (src/world/, IslandBuilder.ts). (The old missions city-m1..m4, the welcome talk, Mia, Teacher Rose and the street thugs were removed; the
 * Minecraft story mode is on the `minecraft-story` branch.)
 *
 * NO BLOCKY CHARACTERS in the City: the hero is the realistic rigged human (HumanModel.ts), see heroChoice.ts and the character button.
 *
 * Buttons while walking: ATTACK, JUMP (clears 0.9 m: desks, benches, the school hedge), RUN. The blue car is parked on the street by the start.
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

/** Start: the Player Home spot of the island; the blue car is parked on the street beside it (islandPlan.ts). */
const ISLAND_START: Vec2 = [START.x, START.z];
const ISLAND_START_CAR = { at: ISLAND_CAR.at as Vec2, yaw: ISLAND_CAR.yaw, color: 0x2f6fe0, prop: 'garageCar' };

/** Free roaming that never ends (the car stays where it was parked). */
const ROAM: Beat = { type: 'roam', objective: 'Free roam: explore the island', car: ISLAND_START_CAR };

const SETUP: Beat[] = [{ type: 'hold', who: 'hero', item: 'none' }, { type: 'music', name: 'BG1', volume: 0.25 }];

function cast(heroAt: Vec2): ActorDef[] {
  return [{ id: 'hero', name: 'Jay', skin: 4, pos: heroAt, yaw: Math.PI, hero: true, kind: 'human_3d' }];
}

function cityEpisode(id: string, number: number, heroAt: Vec2): Episode {
  return {
    id,
    number,
    group: 'City',
    label: 'ISLAND · GAME',
    title: 'Island',
    summary: 'The open-world island: walk, drive, fly and explore anywhere.',
    scene: 'city',
    world: 'island',
    startHour: 10,
    noCheats: true,
    standalone: true,
    actors: cast(heroAt),
    beats: [...SETUP, { type: 'cam', shot: { kind: 'follow', on: 'hero' } }, ROAM, { type: 'end', text: 'See you!', sub: '' }],
  };
}

/** Episode id of the game (the menu entry). */
export const ISLAND_EPISODE_ID = 'city-free';

/** The game: free roam on the island, no cut-scene. Nothing is saved yet. */
export function islandEpisode(): Episode {
  return cityEpisode(ISLAND_EPISODE_ID, 18, ISLAND_START);
}

/** The menu entry. */
export const episodeCityFree: Episode = islandEpisode();

/** The same game with the hero at `at` (default: the start): used by tests and by the Dead Drop story resume. */
export function cityRoamEpisode(at: Vec2 = ISLAND_START): Episode {
  return cityEpisode(CITY_ROAM_ID, 22, at);
}
