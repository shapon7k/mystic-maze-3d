/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { REALM as R } from './realmLayout';

const mob = (id: keyof typeof R.mobs, name: string) => ({ id, name, kind: R.mobs[id].kind, skin: 0, pos: R.mobs[id].at, yaw: Math.PI });

/**
 * MINECRAFT BASICS - The Emerald Realm: an OPEN WORLD episode (scene `realm`, generated terrain, see worldgen.ts / RealmBuilder.ts).
 * The player roams freely inside the border wall and visits the Lookout Hill, the Lake Camp and the Ruined Watchtower in any order.
 * Mobs wait near the landmarks and start a real-time fight (Attack / Dodge / weapon buttons) when the hero walks up to them.
 * Then back to the Spawn campfire.
 */
export const episodeRealm: Episode = {
  id: 'realm',
  number: 14,
  group: 'Minecraft Basics',
  label: 'MINECRAFT BASICS · OPEN WORLD',
  title: 'The Emerald Realm',
  summary: 'A generated open world with hills, a lake and a border wall. Explore in any order, and watch out for mobs.',
  scene: 'realm',
  startHour: 9,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'You', skin: 0, pos: R.hero, yaw: Math.PI, hero: true, weapon: 0 },
    { id: 'kiko', name: 'Kiko', skin: 3, pos: R.kiko, yaw: Math.PI },
    mob('z1', 'Zombie'),
    mob('z2', 'Zombie'),
    mob('z3', 'Zombie'),
    mob('z4', 'Zombie'),
    mob('sk1', 'Skeleton'),
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.25 },
    { type: 'cam', shot: { kind: 'crane', at: R.spawn, from: 3, to: 22, seconds: 7 } },
    { type: 'title', text: 'The Emerald Realm', sub: 'Open World', seconds: 3.4 },
    { type: 'say', who: 'kiko', text: 'Welcome to the Emerald Realm! This whole world is generated from a seed, chunk by chunk, and the dark wall at the edge is the chunk border. Nobody gets past it.', shot: { kind: 'two', a: 'hero', b: 'kiko' } },
    { type: 'say', who: 'kiko', text: 'You can go anywhere you like. Find the Lookout Hill, the Lake Camp and the Ruined Watchtower, in any order. Zombies and skeletons wait near them, so use ATTACK and DODGE!', shot: { kind: 'two', a: 'kiko', b: 'hero' } },
    {
      type: 'explore',
      objective: 'Explore the realm',
      goals: [
        { id: 'lookout', ...R.goals.lookout, at: R.goals.lookout.at },
        { id: 'camp', ...R.goals.camp, at: R.goals.camp.at },
        { id: 'tower', ...R.goals.tower, at: R.goals.tower.at },
      ],
      foes: [{ id: 'z1' }, { id: 'z2' }, { id: 'z3' }, { id: 'z4' }, { id: 'sk1', cry: 'skeleton-noise' }].map((f) => ({ ...f, cry: f.cry ?? 'zombie-sounds' })),
      aggro: 9,
    },
    { type: 'toast', text: 'You found all three places!' },
    { type: 'appear', who: 'kiko', at: [R.spawn[0] + 2.4, R.spawn[1] + 2.4] },
    { type: 'control', objective: 'Return to the Spawn campfire', target: R.spawn, radius: 3.4 },
    { type: 'say', who: 'kiko', text: 'You explored the whole realm and beat every mob on the way. A true explorer!', shot: { kind: 'two', a: 'kiko', b: 'hero' } },
    { type: 'end', text: 'Explorer!', sub: 'You mapped the Emerald Realm.' },
  ],
};
