/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, ouch, chestShot } from './lostPrincess';
import { MANSION as M } from './mansionLayout';

/**
 * MINECRAFT BASICS - Raid on Woodland Mansion! (scene `mansion`, night; see MansionBuilder.ts / mansionLayout.ts).
 * Trail -> front door -> Great Hall (2 Vindicators) -> library chest (Iron Key) -> dining chest (Golden Apple)
 * -> Evoker's iron door -> Vindicator + Evoker -> Totem of Undying chest. Every pickup comes out of a chest.
 */
export const episodeMansion: Episode = {
  id: 'mansion',
  number: 10,
  group: 'Minecraft Basics',
  label: 'MINECRAFT BASICS',
  title: 'Raid on Woodland Mansion!',
  summary: 'A dark oak mansion deep in the forest, full of Illagers. Find the keys, beat the Evoker, take the Totem.',
  scene: 'mansion',
  startHour: 20,
  moonPhase: 0.5,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'You', skin: 0, pos: M.spawn as [number, number], yaw: Math.PI, hero: true, weapon: 4 },
    { id: 'kiko', name: 'Kiko', skin: 3, pos: M.kiko as [number, number], yaw: Math.PI },
    { id: 'v1', name: 'Vindicator', kind: 'vindicator', skin: 0, pos: M.foes.v1 as [number, number], yaw: 0, hidden: true },
    { id: 'v2', name: 'Vindicator', kind: 'vindicator', skin: 0, pos: M.foes.v2 as [number, number], yaw: 0, hidden: true },
    { id: 'v3', name: 'Vindicator', kind: 'vindicator', skin: 0, pos: M.foes.v3 as [number, number], yaw: 0, hidden: true },
    { id: 'evoker', name: 'Evoker', kind: 'evoker', skin: 0, pos: M.foes.evoker as [number, number], yaw: 0, scale: 1.1, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 0], from: 3, to: 26, seconds: 8 } },
    { type: 'title', text: 'Raid on Woodland Mansion!', sub: 'Minecraft Basics', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'The Woodland Mansion. Dark oak walls, and not one window without a glow behind it.', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'kiko', text: 'Illagers live in there. Vindicators with axes... and an Evoker. Stay close!', shot: { kind: 'two', a: 'hero', b: 'kiko' } },

    { type: 'control', objective: 'Follow the trail to the mansion', target: [0, 26], radius: 3 },
    { type: 'control', objective: 'Reach the front door', target: M.frontDoor.target as [number, number], radius: 2 },
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'frontDoor', show: false },
    { type: 'prop', name: 'frontDoorOpen', show: true },
    { type: 'wait', seconds: 0.8 },

    // great hall
    { type: 'control', objective: 'Enter the Great Hall', target: M.hall.enter as [number, number], radius: 2.5 },
    { type: 'appear', who: 'v1' },
    { type: 'appear', who: 'v2' },
    { type: 'sfx', name: 'villager-sound-effect' },
    { type: 'say', who: 'v1', text: 'Hrrmm! Intruder!', shot: { kind: 'close', on: 'v1' } },
    approach(M.foes.v1 as [number, number], M.fightFrom.v1 as [number, number]),
    ...fight('v1', 2, 'villager-sound-effect'),
    ...ouch(),
    approach(M.foes.v2 as [number, number], M.fightFrom.v2 as [number, number]),
    ...fight('v2', 2, 'villager-sound-effect'),
    { type: 'toast', text: 'The hall is clear' },

    // library: Iron Key
    { type: 'say', who: 'hero', text: 'A locked iron door at the far end. There must be a key in one of the side rooms.', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Search the library (west)', target: M.chests[1].target as [number, number], radius: M.chestRadius },
    ...chestShot(M.chests[1].chest, 'left'),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'chest1', show: false },
    { type: 'prop', name: 'chest1Open', show: true },
    { type: 'toast', text: 'From the chest: Iron Key', icon: 'key' },
    { type: 'wait', seconds: 0.8 },

    // dining room: Golden Apple
    { type: 'control', objective: 'Search the dining room (east)', target: M.chests[2].target as [number, number], radius: M.chestRadius },
    ...chestShot(M.chests[2].chest),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'chest2', show: false },
    { type: 'prop', name: 'chest2Open', show: true },
    { type: 'toast', text: 'From the chest: Golden Apple', icon: 'apple' },
    { type: 'wait', seconds: 0.8 },

    // the Evoker's door
    { type: 'control', objective: 'Unlock the Evoker’s door', target: M.evokerDoor.target as [number, number], radius: 2 },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Used: Iron Key', icon: 'key' },
    { type: 'wait', seconds: 0.8 },
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'evokerDoor', show: false },
    { type: 'prop', name: 'evokerDoorOpen', show: true },

    // the chamber
    { type: 'control', objective: 'Enter the Evoker’s chamber', target: M.chamber.enter as [number, number], radius: 2.5 },
    { type: 'appear', who: 'v3' },
    { type: 'appear', who: 'evoker' },
    { type: 'sfx', name: 'cave_sound1' },
    { type: 'face', who: 'evoker', toward: 'hero' },
    { type: 'say', who: 'evoker', text: 'Undying... the Totem is mine! Vindicator, crush him!', shot: { kind: 'close', on: 'evoker' } },
    approach(M.foes.v3 as [number, number], M.fightFrom.v3 as [number, number]),
    ...fight('v3', 2, 'villager-sound-effect'),
    ...ouch(),
    { type: 'say', who: 'hero', text: 'Now you, Evoker!', shot: { kind: 'close', on: 'hero' } },
    approach(M.foes.evoker as [number, number], M.fightFrom.evoker as [number, number]),
    ...fight('evoker', 3, 'villager-sound-effect'),
    { type: 'vanish', who: 'evoker' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'The Evoker is defeated' },

    // the Totem
    { type: 'control', objective: 'Open the Totem chest', target: M.chests[3].target as [number, number], radius: M.chestRadius },
    ...chestShot(M.chests[3].chest),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'prop', name: 'chest3', show: false },
    { type: 'prop', name: 'chest3Open', show: true },
    { type: 'toast', text: 'From the chest: Totem of Undying', icon: 'diamond' },
    { type: 'wait', seconds: 0.8 },
    { type: 'say', who: 'kiko', text: 'You did it! The Totem of Undying!', shot: { kind: 'two', a: 'hero', b: 'kiko' } },
    { type: 'cam', shot: { kind: 'crane', at: [0, -10], from: 2, to: 16, seconds: 6 } },
    { type: 'end', text: 'Raid Complete!', sub: 'The Woodland Mansion is yours.' },
  ],
};
