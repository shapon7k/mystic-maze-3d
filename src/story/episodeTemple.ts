/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode, Beat, Vec2 } from './types';
import { fight, approach, ouch, chestShot } from './lostPrincess';
import { TEMPLE as T } from './templeLayout';

type HK = keyof typeof T.husks;
const hidden = (id: HK, n: string) => ({ id, name: n, kind: 'husk' as const, skin: 0, pos: T.husks[id].from, yaw: 0, hidden: true });
const come = (id: HK, wait = false): Beat => ({ type: 'walk', who: id, to: T.husks[id].to, speed: 3.2, wait });
/** Puts Kiko beside the hero (he is not tracked across the long walks). */
const kikoAt = (p: Vec2): Beat => ({ type: 'appear', who: 'kiko', at: p });
const chest = (n: 1 | 2 | 3 | 4 | 5, objective: string, text: string, icon: 'key' | 'potion' | 'diamond' | 'apple' | 'ender-pearl'): Beat[] => [
  { type: 'control', objective, target: T.chests[n].target, radius: T.chestRadius },
  ...chestShot(T.chests[n].chest, n === 1 ? 'left' : 'right'),
  { type: 'sfx', name: 'chest-open-and-close' },
  { type: 'prop', name: 'chest' + n, show: false },
  { type: 'prop', name: 'chest' + n + 'Open', show: true },
  { type: 'toast', text: 'From the chest: ' + text, icon },
  { type: 'wait', seconds: 0.8 },
];

/**
 * MINECRAFT BASICS - Secret of the Desert Temple (scene `temple`, dusk; see TempleBuilder.ts / templeLayout.ts).
 * 2 Husks at the entrance -> Hall -> west room chest (Temple Key) -> east room (2 Husks) chest (Health Potion)
 * -> Vault door -> Treasure chamber chests (Diamond, Golden Apple, Ender Pearl) -> Kiko steps on the pressure plate!
 * -> run for the exit -> the TNT trap blows. Every pickup comes out of a chest. Fights and the blast are scripted.
 */
export const episodeTemple: Episode = {
  id: 'temple',
  number: 13,
  group: 'Minecraft Basics',
  label: 'MINECRAFT BASICS',
  title: 'Secret of the Desert Temple',
  summary: 'A sandstone pyramid hides a treasure chamber, and a pressure plate you must never step on.',
  scene: 'temple',
  startHour: 17.5,
  moonPhase: 0.6,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'You', skin: 0, pos: T.spawn, yaw: Math.PI, hero: true, weapon: 4 },
    { id: 'kiko', name: 'Kiko', skin: 3, pos: T.kiko, yaw: Math.PI },
    hidden('h1', 'Husk'), hidden('h2', 'Husk'), hidden('h3', 'Husk'), hidden('h4', 'Husk'),
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.3 },
    { type: 'cam', shot: { kind: 'crane', at: [0, -4], from: 3, to: 20, seconds: 8 } },
    { type: 'title', text: 'Secret of the Desert Temple', sub: 'Minecraft Basics', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'A sandstone pyramid in the middle of the dunes. Nobody comes out of here with empty hands... or at all.', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'kiko', text: 'There is treasure inside! But old temples have traps. Whatever you do — never step on a pressure plate!', shot: { kind: 'two', a: 'hero', b: 'kiko' } },

    { type: 'control', objective: 'Cross the dunes to the temple', target: [0, 22], radius: 3 },
    kikoAt([2.2, 24]),
    { type: 'control', objective: 'Reach the temple entrance', target: T.entrance.target, radius: 2 },
    kikoAt([2.6, 12]),

    // husks at the door
    { type: 'appear', who: 'h1' },
    { type: 'appear', who: 'h2' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'say', who: 'kiko', text: 'Husks! The desert zombies — they do not burn in the sun!', shot: { kind: 'wide', at: [0, 8] } },
    come('h1'),
    come('h2', true),
    approach(T.husks.h1.to, T.heroEntrance),
    ...fight('h1', 2),
    ...ouch(),
    approach(T.husks.h2.to, [-1, 8]),
    ...fight('h2', 2),
    { type: 'toast', text: 'The entrance is clear' },

    // hall and west room
    { type: 'control', objective: 'Enter the Hall', target: T.hall.enter, radius: 2.5 },
    kikoAt([-1.2, 1.4]),
    { type: 'say', who: 'kiko', text: 'Look at the terracotta floor! The west room first — a chest, maybe a key.', shot: { kind: 'two', a: 'hero', b: 'kiko' } },
    { type: 'control', objective: 'Enter the west room', target: T.westRoom.enter, radius: 1.8 },
    ...chest(1, 'Open the west chest', 'Temple Key', 'key'),

    // east room: ambush
    { type: 'control', objective: 'Enter the east room', target: T.eastRoom.enter, radius: 1.8 },
    { type: 'appear', who: 'h3' },
    { type: 'appear', who: 'h4' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'say', who: 'hero', text: 'More Husks in the dark!', shot: { kind: 'close', on: 'hero' } },
    come('h3'),
    come('h4', true),
    approach(T.husks.h3.to, T.heroEast),
    ...fight('h3', 2),
    ...ouch(),
    approach(T.husks.h4.to, [6.8, -3]),
    ...fight('h4', 2),
    ...chest(2, 'Open the east chest', 'Health Potion', 'potion'),

    // vault door
    { type: 'control', objective: 'Unlock the Vault door', target: T.vaultDoor.target, radius: 2 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Used: Temple Key', icon: 'key' },
    { type: 'wait', seconds: 0.8 },
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'vaultDoor', show: false },
    { type: 'prop', name: 'vaultDoorOpen', show: true },
    { type: 'wait', seconds: 0.8 },

    // treasure chamber
    { type: 'control', objective: 'Enter the Treasure chamber', target: T.chamber.enter, radius: 2.4 },
    kikoAt([-1.6, -9]),
    { type: 'say', who: 'kiko', text: 'Three chests... and a stone plate in the middle. Do NOT step on it!', shot: { kind: 'two', a: 'hero', b: 'kiko' } },
    ...chest(3, 'Open the left chest', 'Diamond', 'diamond'),
    ...chest(4, 'Open the right chest', 'Golden Apple', 'apple'),
    ...chest(5, 'Open the back chest', 'Ender Pearl', 'ender-pearl'),

    // the trap
    { type: 'say', who: 'hero', text: 'That is the lot! Time to get out of here.', shot: { kind: 'close', on: 'hero' } },
    kikoAt([-1.8, -12.4]),
    { type: 'cam', shot: { kind: 'wide', at: [0, -13] } },
    { type: 'say', who: 'kiko', text: 'Hey, what is this stone button on the...', shot: { kind: 'two', a: 'kiko', b: 'hero' } },
    { type: 'walk', who: 'kiko', to: T.plate, speed: 1.8 },
    { type: 'sfx', name: 'hit_sound' },
    { type: 'prop', name: 'tnt', show: true },
    { type: 'toast', text: 'Pressure plate pressed!' },
    { type: 'sfx', name: 'fire-ball' },
    { type: 'say', who: 'hero', text: 'KIKO! RUN!!', shot: { kind: 'close', on: 'hero' } },
    { type: 'appear', who: 'kiko', at: [1.6, 8] },
    { type: 'control', objective: 'RUN! Get out of the temple!', target: T.exit, radius: 3 },
    { type: 'cam', shot: { kind: 'fixed', pos: [-6, 5, 30], look: [0, 4, -8] } },
    { type: 'wait', seconds: 1.2 },
    { type: 'sfx', name: 'fire-ball' },
    { type: 'prop', name: 'tnt', show: false },
    { type: 'prop', name: 'blast', show: true },
    { type: 'sfx', name: 'fire-ball' },
    { type: 'wait', seconds: 2.2 },
    { type: 'prop', name: 'blast', show: false },
    { type: 'say', who: 'kiko', text: 'I... may have pressed it.', shot: { kind: 'two', a: 'kiko', b: 'hero' } },
    { type: 'say', who: 'hero', text: 'Told you. At least the treasure is ours!', shot: { kind: 'close', on: 'hero' } },
    { type: 'end', text: 'Treasure Hunter!', sub: 'Survived the Desert Temple.' },
  ],
};
