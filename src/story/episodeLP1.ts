/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, chestShot } from './lostPrincess';
import { FOREST as F } from './forestLayout';

/**
 * THE LOST PRINCESS - Level 1: The Forgotten Forest (forest scene, see ForestBuilder.ts / forestLayout.ts).
 * Mission script only: every position comes from forestLayout.ts, nothing here builds geometry.
 * Objectives, in order: explore (entrance) > Wooden Sword > Health Potion (hidden cave) > 3 Goblins > bridge >
 * Forest Guardian > Ancient Key > exit gate. The level ends only after the Key is taken and the exit is reached.
 */
export const episodeLP1: Episode = {
  id: 'lp1',
  number: 3,
  group: 'The Lost Princess',
  label: 'THE LOST PRINCESS · LEVEL 1',
  title: 'The Forgotten Forest',
  summary: 'Princess Lily is gone. Aron must cross the Forgotten Forest, beat the Goblins and the Forest Guardian, and take the Ancient Key.',
  scene: 'forest',
  startHour: 10,
  actors: [
    { id: 'hero', name: 'Aron', skin: 0, pos: F.spawn, yaw: Math.PI, hero: true },
    { id: 'king', name: 'The King', skin: 4, pos: F.king, yaw: 3.6 },
    { id: 'g1', name: 'Goblin', skin: 0, kind: 'zombie', pos: F.camp.goblins.g1, yaw: 1.5 },
    { id: 'g2', name: 'Goblin', skin: 0, kind: 'zombie', pos: F.camp.goblins.g2, yaw: 3 },
    { id: 'g3', name: 'Goblin', skin: 0, kind: 'zombie', pos: F.camp.goblins.g3, yaw: 1 },
    { id: 'guardian', name: 'Forest Guardian', skin: 0, kind: 'zombie', scale: 2.4, pos: F.arena.guardian, yaw: 0, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.5, loop: false },
    { type: 'cam', shot: { kind: 'crane', at: [0, 34], from: 4, to: 18, seconds: 12 } },
    { type: 'title', text: 'THE LOST PRINCESS', sub: "A Hero's Journey", seconds: 3.6 },
    { type: 'title', text: 'Level 1', sub: 'The Forgotten Forest', seconds: 3.4 },
    { type: 'music', name: 'BG1', volume: 0.3 },
    { type: 'say', who: 'king', text: 'Whoever frees my daughter shall be the greatest Hero of the kingdom. The road starts in the Forgotten Forest.', shot: { kind: 'close', on: 'king' } },
    { type: 'face', who: 'hero', toward: 'king' },
    { type: 'say', who: 'hero', text: 'I will find the Princess. I will defeat the Dark Lord. And I will bring her home.', shot: { kind: 'two', a: 'hero', b: 'king' } },
    { type: 'say', who: 'hero', text: 'Goblins, a river, a Guardian... I must be careful. First, a weapon.', shot: { kind: 'close', on: 'hero' } },

    // objective 1: explore the forest
    { type: 'control', objective: 'Explore the Forgotten Forest: follow the path to the entrance', target: F.entrance, radius: 3 },
    { type: 'say', who: 'hero', text: 'A trail leads west to a clearing. Maybe a weapon is lying there.', shot: { kind: 'close', on: 'hero' } },

    // objective 2: Wooden Sword (clearing)
    { type: 'control', objective: 'Find the Wooden Sword in the west clearing', target: F.sword.target, radius: 2 },
    { type: 'prop', name: 'woodSword', show: false },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Found: Wooden Sword' },
    { type: 'hold', who: 'hero', item: 'wood-sword' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.9, sfx: 'sword-swing' },

    // optional-looking but required step: the hidden Supply Cave (Health Potion)
    { type: 'say', who: 'hero', text: 'Fresh tracks lead into the rocks. A hidden hideout?', shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Search the hidden Supply Cave', target: F.cave.potionTarget, radius: 2 },
    ...chestShot(F.cave.chest, 'left'),
    { type: 'prop', name: 'potion', show: false },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'Found: Health Potion', icon: 'potion' },

    // objective 3: three goblins guarding the camp
    { type: 'music', name: 'cave_sound2', volume: 0.3 },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'toast', text: 'Defeat 3 Goblins (0/3)' },
    { type: 'control', objective: 'Defeat the Goblin by the east tents', target: F.camp.fightTargets.g1, radius: 3.4 },
    ...fight('g1', 2),
    { type: 'toast', text: 'Goblins defeated 1/3' },
    { type: 'control', objective: 'Defeat the Goblin by the campfire', target: F.camp.fightTargets.g2, radius: 3.4 },
    ...fight('g2', 2),
    { type: 'toast', text: 'Goblins defeated 2/3' },
    { type: 'control', objective: 'Defeat the last Goblin', target: F.camp.fightTargets.g3, radius: 3.4 },
    ...fight('g3', 2),
    { type: 'toast', text: 'Goblins defeated 3/3' },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'music', name: 'BG1', volume: 0.3 },

    // objective 4: the old wooden bridge
    { type: 'control', objective: 'Reach the old wooden bridge', target: F.bridge.edgeTarget, radius: 1.4 },
    { type: 'cam', shot: { kind: 'fixed', pos: [6, 4, -9], look: [0, 0.4, -18] } },
    { type: 'say', who: 'hero', text: 'The bridge is broken. There is a gap in the middle. I will fix it with planks.' },
    { type: 'sfx', name: 'tool-break' },
    { type: 'wait', seconds: 0.6 },
    { type: 'sfx', name: 'tool-break' },
    { type: 'prop', name: 'bridgeBroken', show: false },
    { type: 'prop', name: 'bridge', show: true },
    { type: 'toast', text: 'Bridge repaired' },
    { type: 'walk', who: 'hero', to: F.bridge.across, speed: 2.6, shot: { kind: 'follow', on: 'hero' } },

    // objective 5: Forest Guardian
    { type: 'control', objective: 'Enter the Guardian arena', target: F.arena.entry, radius: 2 },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'appear', who: 'guardian' },
    { type: 'sfx', name: 'zombie-sounds' },
    { type: 'cam', shot: { kind: 'two', a: 'hero', b: 'guardian' } },
    { type: 'say', who: 'guardian', text: 'GRRRR... None shall pass the Forgotten Forest!', shot: { kind: 'close', on: 'guardian' } },
    { type: 'say', who: 'hero', text: "I am not afraid. Let me through, or I'll cut you down.", shot: { kind: 'close', on: 'hero' } },
    approach(F.arena.guardian, F.arena.entry),
    ...fight('guardian', 4),
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'music', name: 'BG1', volume: 0.3 },

    // objective 6: Ancient Key (only after the Guardian is down)
    { type: 'prop', name: 'key', show: true },
    { type: 'toast', text: 'Something glows on the altar...' },
    { type: 'control', objective: 'Collect the Ancient Key from the altar', target: F.key.target, radius: 1.6 },
    { type: 'prop', name: 'key', show: false },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Reward: Ancient Key', icon: 'key' },
    { type: 'hold', who: 'hero', item: 'wood-sword' },
    { type: 'say', who: 'hero', text: 'The Ancient Key. It must open the gate at the end of the forest.', shot: { kind: 'close', on: 'hero' } },

    // objective 7: the exit gate to Level 2
    { type: 'control', objective: 'Reach the exit gate to the Abandoned Village', target: F.exit.target, radius: 1.8 },
    { type: 'prop', name: 'gate', show: false },
    { type: 'prop', name: 'gateOpen', show: true },
    { type: 'sfx', name: 'chest-open-and-close' },
    { type: 'toast', text: 'The gate opens' },
    { type: 'walk', who: 'hero', to: F.exit.beyond, speed: 2.8, shot: { kind: 'follow', on: 'hero' } },
    { type: 'end', text: 'Level Complete!', sub: 'Next: The Abandoned Village' },
  ],
};
