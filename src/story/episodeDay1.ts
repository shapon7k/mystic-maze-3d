/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * "Day 1 - First Day in Minecraft": a light survival story played over one in-game day (8 AM to 10 PM).
 * World layout (x east, z south): oak tree (-6, 10), animals around (9, 20), build site (2, 2) with the door
 * facing south, rocky mountain with coal at x > 14 and z < -13, river at x < -22.
 */
export const episodeDay1: Episode = {
  id: 'day1',
  number: 1,
  title: 'Day 1: First Day in Minecraft',
  summary: "Steve wakes up in an unknown world with nothing. Wood, stone, food, a shelter... and the first night.",
  scene: 'wild',
  startHour: 8,
  actors: [
    { id: 'hero', name: 'Steve', skin: 0, pos: [0, 36], yaw: Math.PI, hero: true },
    { id: 'sheep1', name: 'Sheep', skin: 0, kind: 'sheep', pos: [9, 19], yaw: 2.4, wander: true },
    { id: 'sheep2', name: 'Sheep', skin: 0, kind: 'sheep', pos: [11.5, 21], yaw: 1, wander: true },
    { id: 'sheep3', name: 'Sheep', skin: 0, kind: 'sheep', pos: [7, 22.5], yaw: 3.5, wander: true },
    { id: 'cow', name: 'Cow', skin: 0, kind: 'cow', pos: [-3, 24], yaw: 0.6, wander: true },
    { id: 'pig', name: 'Pig', skin: 0, kind: 'pig', pos: [4, 27], yaw: 4.4, wander: true },
    { id: 'zombie1', name: 'Zombie', skin: 0, kind: 'zombie', pos: [26, 16], yaw: -1.6, hidden: true },
    { id: 'zombie2', name: 'Zombie', skin: 0, kind: 'zombie', pos: [-14, 18], yaw: 1.6, hidden: true },
    { id: 'skeleton', name: 'Skeleton', skin: 0, kind: 'skeleton', pos: [-16, 4], yaw: 1.6, hidden: true },
    { id: 'creeper', name: 'Creeper', skin: 0, kind: 'creeper', pos: [22, 2], yaw: -1.6, hidden: true },
  ],
  beats: [
    // ---------------------------------------------------------------- 8 AM
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'time', hour: 8, seconds: 0.1 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 12], from: 3, to: 17, seconds: 7 } },
    { type: 'title', text: 'Day 1', sub: 'First Day in Minecraft', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'I open my eyes... an unknown world. Green grass, huge mountains, rivers, trees.', shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'hero', text: 'No weapons. No food. No shelter. But I must survive!' },
    { type: 'toast', text: '8 AM: Look around' },
    { type: 'walk', who: 'hero', to: [0, 28], speed: 2.4, shot: { kind: 'follow', on: 'hero' } },
    { type: 'cam', shot: { kind: 'wide', at: [0, 14] } },
    { type: 'say', who: 'hero', text: "Trees for wood, animals for food, stone in the mountains, a river for water... and flat ground for a house." },
    { type: 'say', who: 'hero', text: "I won't go into any caves yet. I have no weapons or armor." },

    // ---------------------------------------------------------------- 9 AM wood
    { type: 'time', hour: 9, seconds: 2 },
    { type: 'say', who: 'hero', text: "First, wood. That oak tree over there!", shot: { kind: 'close', on: 'hero' } },
    { type: 'control', objective: 'Walk to the oak tree', target: [-5, 12.4], radius: 1.8 },
    { type: 'walk', who: 'hero', to: [-5.6, 11.7], speed: 2, shot: { kind: 'fixed', pos: [-1, 2.3, 16], look: [-6, 3, 10] } },
    { type: 'face', who: 'hero', toward: [-6, 10] },
    { type: 'say', who: 'hero', text: "No axe yet, so I'll punch the trunk. Knock! Knock! Knock!" },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'prop', name: 'oak', show: false },
    { type: 'toast', text: '+ Wood' },
    { type: 'wait', seconds: 1.2 },
    { type: 'prop', name: 'table', show: true },
    { type: 'toast', text: 'Crafted: Crafting Table, Wooden Pickaxe, Wooden Axe' },
    { type: 'say', who: 'hero', text: "Now I can collect wood faster than before.", shot: { kind: 'close', on: 'hero' } },

    // ---------------------------------------------------------------- 10 AM stone
    { type: 'time', hour: 10, seconds: 2 },
    { type: 'say', who: 'hero', text: "Next: stone. The rocky mountain in the north." },
    { type: 'control', objective: 'Walk to the rocky mountain', target: [10.5, -15], radius: 3 },
    { type: 'walk', who: 'hero', to: [13.2, -15.5], speed: 2, shot: { kind: 'fixed', pos: [8, 2.2, -8], look: [14, 1.6, -17] } },
    { type: 'face', who: 'hero', toward: [14.5, -17] },
    { type: 'say', who: 'hero', text: 'I need at least 20 Cobblestone.' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'toast', text: '+ 20 Cobblestone' },
    { type: 'wait', seconds: 1 },
    { type: 'hold', who: 'hero', item: 'stone-sword' },
    { type: 'toast', text: 'Crafted: Stone Pickaxe, Axe, Sword, Furnace' },
    { type: 'say', who: 'hero', text: "Stone tools are stronger. I can gather faster and defend myself now.", shot: { kind: 'close', on: 'hero' } },

    // ---------------------------------------------------------------- 12 noon food
    { type: 'time', hour: 12, seconds: 3 },
    { type: 'say', who: 'hero', text: "I'm getting hungry. Cows, pigs and sheep were back near the start." },
    { type: 'control', objective: 'Find food: go to the animals', target: [7.5, 18], radius: 3.4 },
    { type: 'face', who: 'hero', toward: 'sheep1' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'toast', text: '+ Raw Mutton' },
    { type: 'face', who: 'hero', toward: 'sheep2' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'face', who: 'hero', toward: 'sheep3' },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'toast', text: '+ 3 Wool (for a bed!)' },
    { type: 'say', who: 'hero', text: "Three wool, so I can make a bed. I'll cook the meat in the furnace, but I need coal. But I won't go too far. I must build a shelter before sunset." },

    // ---------------------------------------------------------------- 2 PM coal
    { type: 'time', hour: 14, seconds: 3 },
    { type: 'control', objective: 'Return to the mountain and find coal', target: [10.8, -21.5], radius: 2.8 },
    { type: 'walk', who: 'hero', to: [13.2, -21.2], speed: 2, shot: { kind: 'fixed', pos: [8, 2.2, -15], look: [14, 2, -22] } },
    { type: 'face', who: 'hero', toward: [14.5, -22] },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'anim', who: 'hero', anim: 'attack', seconds: 0.8 },
    { type: 'toast', text: '+ Coal' },
    { type: 'say', who: 'hero', text: "Coal! Now I can craft Torches. They give light in the dark, and help keep my shelter safe.", shot: { kind: 'close', on: 'hero' } },
    { type: 'toast', text: 'Crafted: Torches' },

    // ---------------------------------------------------------------- 4 PM house
    { type: 'time', hour: 16, seconds: 3 },
    { type: 'say', who: 'hero', text: "Time to build. A flat spot near the middle will do." },
    { type: 'control', objective: 'Walk to the building site', target: [2, 11], radius: 2.8 },
    { type: 'cam', shot: { kind: 'wide', at: [2, 3] } },
    { type: 'say', who: 'hero', text: "My first house: walls, a door, a bed, a furnace and a crafting table." },
    { type: 'prop', name: 'house', show: true },
    { type: 'toast', text: 'Walls and roof built' },
    { type: 'wait', seconds: 1.4 },
    { type: 'prop', name: 'doorOpen', show: true },
    { type: 'toast', text: 'Door placed' },
    { type: 'wait', seconds: 1 },
    { type: 'prop', name: 'furnace', show: true },
    { type: 'prop', name: 'table2', show: true },
    { type: 'toast', text: 'Furnace and Crafting Table placed' },
    { type: 'wait', seconds: 1 },
    { type: 'prop', name: 'bed', show: true },
    { type: 'toast', text: 'Bed crafted: 3 Wool + 3 Planks' },
    { type: 'wait', seconds: 1 },
    { type: 'prop', name: 'torches', show: true },
    { type: 'toast', text: 'Torches placed all around' },
    { type: 'wait', seconds: 1.2 },

    // ---------------------------------------------------------------- 6 PM danger
    { type: 'time', hour: 18, seconds: 4 },
    { type: 'appear', who: 'zombie1' },
    { type: 'appear', who: 'zombie2' },
    { type: 'appear', who: 'skeleton' },
    { type: 'appear', who: 'creeper' },
    { type: 'walk', who: 'zombie1', to: [10, 12], speed: 1.1, wait: false },
    { type: 'walk', who: 'zombie2', to: [-6, 12], speed: 1.1, wait: false },
    { type: 'walk', who: 'skeleton', to: [-9, 6], speed: 1, wait: false },
    { type: 'walk', who: 'creeper', to: [12, 5], speed: 1.2, wait: false },
    { type: 'say', who: 'hero', text: "The sun is setting. I hear Zombies in the distance...", shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'hero', text: "A Skeleton with a bow! And a Creeper wandering around!", shot: { kind: 'wide', at: [2, 8] } },
    { type: 'say', who: 'hero', text: "Fight with a stone sword, or go home and shut the door? I won't take unnecessary risks on the first day." },
    { type: 'control', objective: 'Run to your house!', target: [2, 7.6], radius: 1.8 },
    { type: 'toast', text: 'Made it!' },

    // ---------------------------------------------------------------- 8 PM night
    { type: 'walk', who: 'hero', to: [2, 5], speed: 3.2, shot: { kind: 'follow', on: 'hero' } },
    { type: 'walk', who: 'hero', to: [2, 1.4], speed: 2.6, shot: { kind: 'fixed', pos: [4.9, 2.7, 4.7], look: 'hero' } },
    { type: 'prop', name: 'doorOpen', show: false },
    { type: 'prop', name: 'door', show: true },
    { type: 'time', hour: 20, seconds: 3 },
    { type: 'toast', text: 'Door closed. Torches outside keep some monsters away.' },
    { type: 'say', who: 'hero', text: "Safe inside. Let me check what I have.", shot: { kind: 'fixed', pos: [4.9, 2.7, 4.7], look: 'hero' } },
    { type: 'say', who: 'hero', text: 'Inventory\n✅ Wood   ✅ Stone Tools   ✅ Stone Sword\n✅ Furnace   ✅ Torches   ✅ Food\n✅ Safe Shelter   ✅ Bed' },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.2 },
    { type: 'walk', who: 'hero', to: [2, 3.6], speed: 2, shot: { kind: 'fixed', pos: [-0.6, 2.4, -0.4], look: [2, 1.6, 6] } },
    { type: 'face', who: 'hero', toward: [2, 9] },
    { type: 'say', who: 'hero', text: "Outside, Zombies wander in the dark. Skeleton arrows thud against the walls." },
    { type: 'say', who: 'hero', text: "But I am safe." },

    // ---------------------------------------------------------------- 10 PM end
    { type: 'time', hour: 22, seconds: 4 },
    { type: 'say', who: 'hero', text: "Today, for the first time in this world, I made a plan and survived.", shot: { kind: 'close', on: 'hero' } },
    { type: 'say', who: 'hero', text: "Far away there are huge mountains, deep caves and strange places. I need to get stronger." },
    { type: 'say', who: 'hero', text: "Iron. Armor. The Nether. And one day... the Ender Dragon!" },
    { type: 'cam', shot: { kind: 'crane', at: [2, 2], from: 3, to: 15, seconds: 7 } },
    { type: 'end', text: 'Day 1 Complete! ✅', sub: 'Day 2 is coming soon' },
  ],
};
