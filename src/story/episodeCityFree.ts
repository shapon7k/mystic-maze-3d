/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * CITY MISSIONS (open world, `standalone`: own button on the main menu). The open-world City played like the story mode: cut-scenes,
 * dialogue and four missions, then free roaming for as long as you like. The minimap (top-left, tap it for the whole city) marks the
 * mission target and the landmarks: the SCHOOL and the CAR GARAGE (where the blue car starts, (-21, 4.3)).
 *
 *   Mission 1  Drive to the School            `control` (walk to the car) + `drive` (steer to the school gate)
 *   Mission 2  School Tour                    `control` into Class 1, a short talk, `explore` Library + Computer Lab (jump onto desks and benches)
 *   Mission 3  Street Trouble                 `give` the Diamond Sword, `control` to the gate, `battle` two zombies (Attack / Dodge / Jump)
 *   Mission 4  Free roam                      `roam`: walk, jump, fight and drive anywhere; the car stays where it was parked
 *
 * Buttons while walking: ATTACK (sword swing / real hit in a fight), JUMP (clears 0.9 m: desks, benches, the school hedge), DODGE in a fight.
 * Layout: avenues every 40 m (roads 10 m wide), the School block is x 10..30, z 12..32 with the gate at (20, 8); Class 1 is at (13.55, 23).
 */
export const episodeCityFree: Episode = {
  id: 'city-free',
  number: 18,
  group: 'City',
  label: 'CITY · MISSIONS',
  title: 'City Missions',
  summary: 'The open-world city with four missions: drive to the School, tour it, drive off the zombies, then roam free. Attack, jump and a minimap with the School and the Car Garage.',
  scene: 'city',
  startHour: 10,
  noCheats: true,
  standalone: true,
  actors: [
    { id: 'hero', name: 'Jay', skin: 4, pos: [-17, 6], yaw: Math.PI, hero: true, kind: 'human_3d' },
    { id: 'mia', name: 'Mia', skin: 1, pos: [-14.6, 6.4], yaw: Math.PI * 0.75 },
    { id: 'teacher', name: 'Teacher Rose', skin: 2, pos: [13.55, 27.6], yaw: Math.PI },
    { id: 'zombie1', name: 'Zombie', skin: 0, kind: 'zombie', pos: [15, 2.5], yaw: Math.PI, hidden: true },
    { id: 'zombie2', name: 'Zombie', skin: 0, kind: 'zombie', pos: [25, 2.5], yaw: Math.PI, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'hold', who: 'mia', item: 'none' },
    { type: 'hold', who: 'teacher', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.25 },
    { type: 'cam', shot: { kind: 'crane', at: [-10, 0], from: 12, to: 40, seconds: 5 } },
    { type: 'title', text: 'City Missions', sub: 'Welcome to the City', seconds: 3 },

    // ---------------------------------------------------------------- Mission 1: Drive to the School
    { type: 'say', who: 'mia', text: 'Welcome to the city, Jay! You are standing at the Car Garage. Check the map in the top-left corner: the School is marked there.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'say', who: 'mia', text: 'Mission 1: take the blue car and drive to the School. Teacher Rose is waiting in Class 1. Tap the map any time to see the whole city.', shot: { kind: 'two', a: 'hero', b: 'mia' } },
    { type: 'say', who: 'hero', text: 'Easy. Blue car, then the School. See you later, Mia!', shot: { kind: 'close', on: 'hero' } },
    { type: 'title', text: 'Mission 1', sub: 'Drive to the School', seconds: 2.4 },
    { type: 'control', objective: 'Mission 1: walk to the blue car', target: [-21, 6.4], radius: 1.8 },
    {
      type: 'drive',
      objective: 'Mission 1: drive to the School',
      car: { at: [-21, 4.3], yaw: Math.PI / 2, color: 0x2f6fe0, prop: 'garageCar' },
      goals: [{ id: 'school-gate', label: 'School gate', at: [20, 2.2], radius: 5 }],
    },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Mission 1 complete!' },

    // ---------------------------------------------------------------- Mission 2: School Tour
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
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Mission 2 complete!' },

    // ---------------------------------------------------------------- Mission 3: Street Trouble
    { type: 'face', who: 'teacher', toward: 'hero' },
    { type: 'say', who: 'teacher', text: 'Oh no, I hear zombies out on the street! Take this sword and drive them away from the School gate. Tap ATTACK to hit and DODGE to roll away.', shot: { kind: 'two', a: 'teacher', b: 'hero' } },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Diamond Sword' },
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'title', text: 'Mission 3', sub: 'Street Trouble', seconds: 2.4 },
    { type: 'control', objective: 'Mission 3: run to the School gate', target: [20, 10], radius: 2 },
    { type: 'appear', who: 'zombie1' },
    { type: 'appear', who: 'zombie2' },
    { type: 'say', who: 'hero', text: 'Zombies, right on the road! Here we go.', shot: { kind: 'close', on: 'hero' } },
    { type: 'battle', foes: [{ id: 'zombie1', hits: 3 }, { id: 'zombie2', hits: 3 }], cry: 'zombie-sounds' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Mission 3 complete: the street is safe!' },

    // ---------------------------------------------------------------- Mission 4: Free roam
    { type: 'appear', who: 'mia', at: [17, 6.2] },
    { type: 'face', who: 'mia', toward: 'hero' },
    { type: 'face', who: 'hero', toward: 'mia' },
    { type: 'say', who: 'mia', text: 'You did it, Jay! The School is safe and the whole city is yours now. Walk, jump, fight or take the car and drive anywhere.', shot: { kind: 'two', a: 'mia', b: 'hero' } },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'title', text: 'Mission 4', sub: 'Free roam', seconds: 2.4 },
    { type: 'toast', text: 'Walk up to your car and tap Get in car' },
    { type: 'roam', objective: 'Free roam: explore the city', car: { at: [-21, 4.3], yaw: Math.PI / 2, color: 0x2f6fe0, prop: 'garageCar' } },
    { type: 'end', text: 'See you!', sub: '' },
  ],
};
