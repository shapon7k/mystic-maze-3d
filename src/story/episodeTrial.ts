/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, ouch, chestShot } from './lostPrincess';
import { TRIAL as T } from './trialLayout';

const Z = T.zombies;
type ZK = keyof typeof Z;
const hidden = (id: ZK, n: string) => ({ id, name: n, kind: 'zombie' as const, skin: 0, pos: Z[id].from, yaw: 0, hidden: true });

/** Sends zombie `id` to its spot beside the hero. */
const come = (id: ZK, wait = false) => ({ type: 'walk' as const, who: id, to: Z[id].to, speed: 3.4, wait });

/**
 * MINECRAFT BASICS - Trial Chambers (scene `trial`, underground; see TrialBuilder.ts / trialLayout.ts).
 * Door1 -> Room A: Trial Spawner (2 zombie waves) -> Trial Key -> Vault 1 (Golden Apple) -> door2 -> Room B: ominous Trial Spawner
 * (Bogged skeletons + zombies) -> Ominous Trial Key -> door3 -> Ominous Vault (Heavy Core).
 * Keys are ejected by the spawners; vault rewards come out of the vaults. All fights are scripted.
 */
export const episodeTrial: Episode = {
  id: 'trial',
  number: 12,
  group: 'Minecraft Basics',
  label: 'MINECRAFT BASICS',
  title: 'Trial Chambers',
  summary: 'Deep under the stone, an ancient copper vault waits for anyone who can pass its trials.',
  scene: 'trial',
  startHour: 1,
  moonPhase: 0,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'You', skin: 0, pos: T.spawn, yaw: Math.PI, hero: true, weapon: 4 },
    { id: 'kiko', name: 'Kiko', skin: 3, pos: T.kiko, yaw: Math.PI },
    hidden('z1', 'Zombie'), hidden('z2', 'Zombie'), hidden('z3', 'Zombie'), hidden('z4', 'Zombie'), hidden('z5', 'Zombie'),
    hidden('z6', 'Zombie'), hidden('z7', 'Zombie'),
    { id: 'skb1', name: 'Bogged', kind: 'bogged', skin: 0, pos: T.bogged.skb1, yaw: 0, hidden: true },
    { id: 'skb2', name: 'Bogged', kind: 'bogged', skin: 0, pos: T.bogged.skb2, yaw: 0, hidden: true },
    { id: 'skb3', name: 'Bogged', kind: 'bogged', skin: 0, pos: T.bogged.skb3, yaw: 0, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'cam', shot: { kind: 'fixed', pos: [0, 3.4, 40.6], look: [0, 2, 20] } },
    { type: 'title', text: 'Trial Chambers', sub: 'Minecraft Basics', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'Tuff brick and copper, as far as the light reaches. These are the Trial Chambers.', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'kiko', text: 'Legends say a Trial Spawner guards every room. Beat its waves and it drops a Trial Key — for the Vault!', shot: { kind: 'two', a: 'hero', b: 'kiko' } },

    { type: 'control', objective: 'Walk down the corridor', target: [0, 30], radius: 3 },
    { type: 'control', objective: 'Open the first copper door', target: T.door1.target, radius: 2 },
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'door1', show: false },
    { type: 'prop', name: 'door1Open', show: true },
    { type: 'wait', seconds: 0.8 },

    // trial A: zombies
    { type: 'control', objective: 'Approach the Trial Spawner', target: T.spawnerA.target, radius: 2 },
    { type: 'sfx', name: 'cave_sound1' },
    { type: 'prop', name: 'spawnerA', show: false },
    { type: 'prop', name: 'spawnerAOn', show: true },
    { type: 'toast', text: 'Trial begins — Wave 1 of 2' },
    { type: 'appear', who: 'z1' },
    { type: 'appear', who: 'z2' },
    { type: 'sfx', name: 'zombie-sounds' },
    come('z1'),
    come('z2', true),
    approach(Z.z1.to, T.spawnerA.hero),
    ...fight('z1', 2),
    ...ouch(),
    approach(Z.z2.to, [-1, 19.5]),
    ...fight('z2', 2),
    { type: 'toast', text: 'Wave 1 cleared' },
    { type: 'toast', text: 'Trial — Wave 2 of 2' },
    { type: 'appear', who: 'z3' },
    { type: 'appear', who: 'z4' },
    { type: 'appear', who: 'z5' },
    { type: 'sfx', name: 'zombie-sounds' },
    come('z3'),
    come('z4'),
    come('z5', true),
    approach(Z.z3.to, [0, 20]),
    ...fight('z3', 2),
    ...ouch(),
    approach(Z.z4.to, [-1, 19.5]),
    ...fight('z4', 2),
    approach(Z.z5.to, [1, 19.5]),
    ...fight('z5', 2),
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'prop', name: 'spawnerAOn', show: false },
    { type: 'prop', name: 'spawnerAEject', show: true },
    { type: 'toast', text: 'Trial complete! The Trial Spawner ejects: Trial Key', icon: 'key' },
    { type: 'wait', seconds: 1 },
    { type: 'prop', name: 'spawnerAEject', show: false },
    { type: 'prop', name: 'spawnerA', show: true },

    // vault 1
    { type: 'say', who: 'kiko', text: 'A Vault in the east wall! Use the key!', shot: { kind: 'two', a: 'hero', b: 'kiko' } },
    { type: 'control', objective: 'Open the Vault', target: T.vault1.target, radius: T.vaultRadius },
    ...chestShot(T.vault1.at),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Used: Trial Key', icon: 'key' },
    { type: 'prop', name: 'vault1', show: false },
    { type: 'prop', name: 'vault1Open', show: true },
    { type: 'toast', text: 'From the Vault: Golden Apple', icon: 'apple' },
    { type: 'wait', seconds: 1 },

    // door 2 and corridor
    { type: 'control', objective: 'Open the second copper door', target: T.door2.target, radius: 2 },
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'door2', show: false },
    { type: 'prop', name: 'door2Open', show: true },
    { type: 'wait', seconds: 0.8 },
    { type: 'control', objective: 'Cross the corridor', target: [0, -3], radius: 3 },
    { type: 'say', who: 'hero', text: 'The air is cold... the light turned blue. This trial feels different.', shot: { kind: 'close', on: 'hero' } },

    // trial B: ominous
    { type: 'control', objective: 'Approach the Ominous Trial Spawner', target: T.spawnerB.target, radius: 2 },
    { type: 'sfx', name: 'cave_sound2' },
    { type: 'prop', name: 'spawnerB', show: false },
    { type: 'prop', name: 'spawnerBOn', show: true },
    { type: 'toast', text: 'Ominous Trial — Wave 1 of 2' },
    { type: 'appear', who: 'skb1' },
    { type: 'appear', who: 'skb2' },
    { type: 'sfx', name: 'skeleton-noise' },
    { type: 'say', who: 'kiko', text: 'Bogged! Poison arrows from the dark!', shot: { kind: 'wide', at: [0, -14] } },
    ...fight('skb1', 2, 'skeleton-noise'),
    ...ouch(),
    ...fight('skb2', 2, 'skeleton-noise'),
    { type: 'toast', text: 'Wave 1 cleared' },
    { type: 'toast', text: 'Ominous Trial — Wave 2 of 2' },
    { type: 'appear', who: 'skb3' },
    { type: 'appear', who: 'z6' },
    { type: 'appear', who: 'z7' },
    { type: 'sfx', name: 'zombie-sounds' },
    come('z6'),
    come('z7', true),
    ...fight('skb3', 2, 'skeleton-noise'),
    approach(Z.z6.to, T.spawnerB.hero),
    ...fight('z6', 2),
    ...ouch(),
    approach(Z.z7.to, [-1, -12]),
    ...fight('z7', 2),
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'prop', name: 'spawnerBOn', show: false },
    { type: 'prop', name: 'spawnerBEject', show: true },
    { type: 'toast', text: 'Ominous Trial complete! The Trial Spawner ejects: Ominous Trial Key', icon: 'key' },
    { type: 'wait', seconds: 1 },
    { type: 'prop', name: 'spawnerBEject', show: false },
    { type: 'prop', name: 'spawnerB', show: true },

    // door 3, vault chamber
    { type: 'control', objective: 'Open the last copper door', target: T.door3.target, radius: 2 },
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'door3', show: false },
    { type: 'prop', name: 'door3Open', show: true },
    { type: 'wait', seconds: 0.8 },
    { type: 'control', objective: 'Enter the Vault chamber', target: T.chamber.enter, radius: 2.5 },
    { type: 'say', who: 'kiko', text: 'The Ominous Vault... the best loot in the whole Chamber!', shot: { kind: 'two', a: 'hero', b: 'kiko' } },
    { type: 'control', objective: 'Open the Ominous Vault', target: T.vault2.target, radius: T.vaultRadius },
    ...chestShot(T.vault2.at),
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Used: Ominous Trial Key', icon: 'key' },
    { type: 'prop', name: 'vault2', show: false },
    { type: 'prop', name: 'vault2Open', show: true },
    { type: 'toast', text: 'From the Ominous Vault: Heavy Core', icon: 'diamond' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'wait', seconds: 1.2 },
    { type: 'say', who: 'hero', text: 'A Heavy Core. Whoever built this place left a mace-maker’s treasure behind.', shot: { kind: 'close', on: 'hero' } },
    { type: 'end', text: 'Trials Complete!', sub: 'The Trial Chambers are yours.' },
  ],
};
