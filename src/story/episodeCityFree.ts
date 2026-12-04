/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ActorDef, Beat, Episode, Vec2 } from './types';
import { GARAGE } from './garageLayout';

/**
 * CITY MISSIONS (open world, `standalone`: own button on the main menu).
 *
 * The City now starts in FREE ROAM: walk, jump, fight or drive anywhere. Missions are OPTIONAL. The player picks one with the
 * "Missions" button at the top of the screen ("Choose a mission"), and "Close mission" (the X on the mission banner) gives the mission up
 * and goes back to free roam (the hero keeps his place, cash and wanted stars restart).
 *
 * Every mission is its own small episode (picking one restarts the city scene in that episode); each ends in free roam:
 *   city-free   free roam hub (the menu entry): short welcome, then `roam`
 *   city-m1     Mission 1  Drive to the School            `control` (walk to the car) + `drive` (steer to the school gate)
 *   city-m2     Mission 2  School Tour                    `control` into Class 1, a short talk, `explore` Library + Computer Lab
 *   city-m3     Mission 3  Street Trouble                 `give` the Diamond Sword, `control` to the gate, `battle` two street thugs
 *   city-roam   free roam only (used by "Close mission"; starts where the hero stood)
 * Only `city-free` is in EPISODES (menu); the others are in CITY_EXTRA_EPISODES and found by getEpisode().
 * The UI for choosing / closing is src/components/MissionPanel.tsx (wired in App.tsx).
 *
 * NO BLOCKY CHARACTERS in the City: every person is the realistic rigged human (HumanModel.ts): Jay and the street thugs are the male
 * `kind: 'human_3d'`, Mia is the female `'human_3d_f'` and Teacher Rose the female `'human_3d_f2'` (same body, other clothes); the pedestrians on
 * the sidewalks are a mix of both (CityBuilder.ts). The female body needs her model file in the repo (see Docs/human-model.md); without it she is male.
 *
 * SOUNDS: the missions use the City sounds (registry: src/game/Sounds.ts, files: src/assets/sounds/city/), see `CITY_SFX` below:
 * the car door and the engine when the hero takes the car (Mission 1), the street fight when the thugs attack (Mission 3) and the
 * mission-complete sound at the end of every mission.
 *
 * Buttons while walking: ATTACK (sword swing / real hit in a fight), JUMP (clears 0.9 m: desks, benches, the school hedge), DODGE in a fight.
 * Layout: avenues every 40 m (roads 10 m wide), the School block is x 10..30, z 12..32 with the gate at (20, 8); Class 1 is at (13.55, 23).
 * Street lamps stand at (20, 6.8) and the block corners, so the school-gate start is beside the lamp, not on it.
 * The Car Garage is in the corner of the map (garageLayout.ts); the blue car waits inside it.
 */

/** The missions shown in "Choose a mission" (episode ids). */
export const CITY_MISSIONS: { id: string; title: string; sub: string }[] = [
  { id: 'city-m1', title: 'Mission 1', sub: 'Drive to the School' },
  { id: 'city-m2', title: 'Mission 2', sub: 'School Tour' },
  { id: 'city-m3', title: 'Mission 3', sub: 'Street Trouble' },
  { id: 'city-m4', title: 'Mission 4', sub: 'First Flight' },
];
/** Episode id of "free roam only". */
export const CITY_ROAM_ID = 'city-roam';

/** The City sounds the missions play (names of the registry in src/game/Sounds.ts; checked by tests/citySounds.test.ts). */
export const CITY_SFX = {
  carDoor: 'car-door',
  engine: 'car-engine-start',
  fight: 'fight',
  missionComplete: 'mission-complete',
} as const;

const sfx = (name: string, volume?: number): Beat => ({ type: 'sfx', name, volume });

const GARAGE_CAR = { at: GARAGE.car as Vec2, yaw: GARAGE.carYaw, color: 0x2f6fe0, prop: 'garageCar' };
/** Start by the Car Garage. */
const GARAGE_START: Vec2 = GARAGE.start;
const SCHOOL_GATE_START: Vec2 = [23.5, 6.5];

/** Free roaming that never ends (the car stays where it was parked). */
const ROAM: Beat = { type: 'roam', objective: 'Free roam: explore the city', car: GARAGE_CAR };

const SETUP: Beat[] = [
  { type: 'hold', who: 'hero', item: 'none' },
  { type: 'hold', who: 'mia', item: 'none' },
  { type: 'hold', who: 'teacher', item: 'none' },
  { type: 'music', name: 'BG1', volume: 0.25 },
];

function cast(heroAt: Vec2): ActorDef[] {
  return [
    { id: 'hero', name: 'Jay', skin: 4, pos: heroAt, yaw: Math.PI, hero: true, kind: 'human_3d' },
    { id: 'mia', name: 'Mia', skin: 1, kind: 'human_3d_f', pos: GARAGE.mia, yaw: Math.PI * 0.75 },
    { id: 'teacher', name: 'Teacher Rose', skin: 2, kind: 'human_3d_f2', pos: [13.55, 27.6], yaw: Math.PI },
    { id: 'thug1', name: 'Street Thug', skin: 0, kind: 'human_3d', pos: [15, 2.5], yaw: Math.PI, hidden: true },
    { id: 'thug2', name: 'Street Thug', skin: 0, kind: 'human_3d', pos: [25, 2.5], yaw: Math.PI, hidden: true },
  ];
}

function cityEpisode(id: string, number: number, label: string, title: string, summary: string, heroAt: Vec2, beats: Beat[]): Episode {
  return { id, number, group: 'City', label, title, summary, scene: 'city', startHour: 10, noCheats: true, standalone: true, actors: cast(heroAt), beats };
}

/** Free roam hub: the menu entry. A short welcome, then the city is open. */
export const episodeCityFree: Episode = cityEpisode(
  'city-free',
  18,
  'CITY · MISSIONS',
  'City Missions',
  'The open-world city: free roam from the start. Walk, jump, fight and drive anywhere, or tap Missions to choose a mission (drive to the School, school tour, street trouble).',
  GARAGE_START,
  [
    ...SETUP,
    { type: 'cam', shot: { kind: 'crane', at: GARAGE.center, from: 12, to: 40, seconds: 5 } },
    { type: 'title', text: 'City Missions', sub: 'Welcome to the City', seconds: 3 },
    { type: 'say', who: 'mia', text: 'Welcome to the city, Jay! It is all yours: walk, jump, fight, or take the blue car from the garage and drive anywhere. Check the map in the top-left corner.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'say', who: 'mia', text: 'Want a mission? Tap Missions at the top of the screen and choose one any time. You can close a mission and go back to free roam whenever you like.', shot: { kind: 'two', a: 'hero', b: 'mia' } },
    { type: 'toast', text: 'Free roam. Tap Missions to choose a mission' },
    ROAM,
    { type: 'end', text: 'See you!', sub: '' },
  ]
);

/** Mission 1: walk into the garage to the blue car, then drive to the School gate. Ends in free roam. */
const episodeMission1 = cityEpisode(
  'city-m1',
  19,
  'CITY · MISSION 1',
  'Mission 1: Drive to the School',
  'Take the blue car from the Car Garage and drive to the School. Then free roam.',
  GARAGE_START,
  [
    ...SETUP,
    { type: 'cam', shot: { kind: 'follow', on: 'hero' } },
    { type: 'title', text: 'Mission 1', sub: 'Drive to the School', seconds: 2.4 },
    { type: 'control', objective: 'Mission 1: walk to the blue car', target: GARAGE.atCar, radius: 1.8 },
    sfx(CITY_SFX.carDoor, 0.8), // the hero gets in ...
    sfx(CITY_SFX.engine, 0.8), // ... and starts the engine
    {
      type: 'drive',
      objective: 'Mission 1: drive to the School',
      car: GARAGE_CAR,
      goals: [{ id: 'school-gate', label: 'School gate', at: [20, 2.2], radius: 5 }],
    },
    sfx(CITY_SFX.carDoor, 0.8), // ... and out again at the school gate
    sfx(CITY_SFX.missionComplete),
    { type: 'toast', text: 'Mission 1 complete! Free roam' },
    ROAM,
    { type: 'end', text: 'See you!', sub: '' },
  ]
);

/** Mission 2: walk into Class 1, talk to Teacher Rose, visit the Library and the Computer Lab. Starts at the School gate. */
const episodeMission2 = cityEpisode(
  'city-m2',
  20,
  'CITY · MISSION 2',
  'Mission 2: School Tour',
  'Find Class 1, then visit the Library and the Computer Lab. Then free roam.',
  SCHOOL_GATE_START,
  [
    ...SETUP,
    { type: 'cam', shot: { kind: 'follow', on: 'hero' } },
    { type: 'title', text: 'Mission 2', sub: 'School Tour', seconds: 2.4 },
    { type: 'control', objective: 'Mission 2: walk into the School and find Class 1', target: [13.55, 23], radius: 1.7 },
    { type: 'face', who: 'teacher', toward: 'hero' },
    { type: 'face', who: 'hero', toward: 'teacher' },
    { type: 'say', who: 'teacher', text: 'Welcome, Jay! This is Class 1. Have a look around: the Library and the Computer Lab are next door.', shot: { kind: 'two', a: 'teacher', b: 'hero' } },
    { type: 'say', who: 'teacher', text: 'Tip: tap JUMP to climb onto the desks and benches. The hedge outside is low enough to jump over too.', shot: { kind: 'two', a: 'hero', b: 'teacher' } },
    {
      type: 'explore',
      objective: 'Mission 2: tour the School',
      goals: [
        { id: 'library', label: 'Library', at: [20, 23.5], radius: 2.4 },
        { id: 'lab', label: 'Computer Lab', at: [26.7, 23], radius: 2.4 },
      ],
    },
    sfx(CITY_SFX.missionComplete),
    { type: 'toast', text: 'Mission 2 complete! Free roam' },
    ROAM,
    { type: 'end', text: 'See you!', sub: '' },
  ]
);

/** Mission 3: take the Diamond Sword, run to the School gate and beat two street thugs. Starts at the School gate. */
const episodeMission3 = cityEpisode(
  'city-m3',
  21,
  'CITY · MISSION 3',
  'Mission 3: Street Trouble',
  'Two street thugs block the School gate! Take the Diamond Sword and drive them away. Then free roam.',
  SCHOOL_GATE_START,
  [
    ...SETUP,
    { type: 'cam', shot: { kind: 'follow', on: 'hero' } },
    { type: 'title', text: 'Mission 3', sub: 'Street Trouble', seconds: 2.4 },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Diamond Sword' },
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'toast', text: 'Street thugs are on the road! Tap ATTACK to hit and DODGE to roll away' },
    { type: 'control', objective: 'Mission 3: run to the School gate', target: [20, 10], radius: 2 },
    { type: 'appear', who: 'thug1' },
    { type: 'appear', who: 'thug2' },
    { type: 'say', who: 'hero', text: 'Two thugs, right on the road! Here we go.', shot: { kind: 'close', on: 'hero' } },
    sfx(CITY_SFX.fight, 0.6), // the street fight starts
    { type: 'battle', foes: [{ id: 'thug1', hits: 3 }, { id: 'thug2', hits: 3 }] },
    sfx(CITY_SFX.missionComplete),
    { type: 'toast', text: 'Mission 3 complete: the street is safe! Free roam' },
    ROAM,
    { type: 'end', text: 'See you!', sub: '' },
  ]
);

/** Mission 4: walk to the plane on the Airport runway and fly through the rings, then land (the flight itself: PlaneMission.ts, run by CityDirector). */
const episodeMission4 = cityEpisode(
  'city-m4',
  23,
  'CITY · MISSION 4',
  'Mission 4: First Flight',
  'Take the plane at the Airport, fly through the rings over the city and land again. Then free roam.',
  [10, 270],
  [
    ...SETUP,
    { type: 'cam', shot: { kind: 'follow', on: 'hero' } },
    { type: 'title', text: 'Mission 4', sub: 'First Flight', seconds: 2.4 },
    { type: 'control', objective: 'Mission 4: walk to the plane', target: [-8, 267], radius: 2.5 },
    { type: 'toast', text: 'Speed up, hold UP at 24+ m/s, fly through the yellow rings' },
    { type: 'roam', objective: 'Mission 4: get in the plane', car: GARAGE_CAR },
    { type: 'end', text: 'See you!', sub: '' },
  ]
);

/** Free roam only (used by "Close mission"): no cut-scene, the hero starts at `at` (default: by the Car Garage). */
export function cityRoamEpisode(at: Vec2 = GARAGE_START): Episode {
  return cityEpisode(
    CITY_ROAM_ID,
    22,
    'CITY · FREE ROAM',
    'City Free Roam',
    'Free roam in the city. Tap Missions to choose a mission.',
    at,
    [...SETUP, { type: 'cam', shot: { kind: 'follow', on: 'hero' } }, { type: 'toast', text: 'Free roam. Tap Missions to choose a mission' }, ROAM, { type: 'end', text: 'See you!', sub: '' }]
  );
}

/** Episodes that are not in the main menu (found by getEpisode): the three missions and the default free-roam episode. */
export const CITY_EXTRA_EPISODES: Episode[] = [episodeMission1, episodeMission2, episodeMission3, episodeMission4, cityRoamEpisode()];
