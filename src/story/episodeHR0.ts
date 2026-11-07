/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';

/**
 * THE HARVEST ROAD (Season 2) - Prologue: Morning in Shonapur. Cutscene only (village scene, sunrise).
 * Story: Story/the-harvest-road.md. Skins are placeholders; replace with original skins before release.
 */
export const episodeHR0: Episode = {
  id: 'hr0',
  number: 15,
  group: 'The Harvest Road',
  label: 'THE HARVEST ROAD · PROLOGUE',
  title: 'Morning in Shonapur',
  summary: 'Rahim’s harvest is ready, but Baron Cut takes forty parts out of every hundred. Then a green light falls from the sky.',
  scene: 'village',
  startHour: 6,
  moonPhase: 0.5,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Rahim', skin: 3, pos: [0, 40], yaw: Math.PI, hero: true },
    { id: 'bashir', name: 'Elder Bashir', skin: 6, pos: [3.2, 0.5], yaw: Math.PI * 0.5 },
    { id: 'tax', name: 'Toll Collector', skin: 7, pos: [-14, 14], yaw: Math.PI * 0.5 },
  ],
  beats: [
    { type: 'music', name: 'BG1', volume: 0.4 },
    { type: 'time', hour: 6, seconds: 0.1 },
    { type: 'cam', shot: { kind: 'crane', at: [0, 14], from: 3, to: 16, seconds: 8 } },
    { type: 'title', text: 'The Harvest Road', sub: 'Prologue · Morning in Shonapur', seconds: 3.8 },
    { type: 'walk', who: 'hero', to: [0, 22], speed: 2.4, shot: { kind: 'follow', on: 'hero' } },
    { type: 'say', who: 'hero', text: 'Ripe tomatoes, red amaranth, sweet pumpkins. The best harvest in years.', shot: { kind: 'close', on: 'hero' } },
    { type: 'toast', text: 'Shonapur · Sunrise' },
    { type: 'face', who: 'hero', toward: [0, -26] },
    { type: 'say', who: 'hero', text: 'But the road to the city is empty. Nobody fair can reach me.' },
    { type: 'cam', shot: { kind: 'two', a: 'hero', b: 'tax' } },
    { type: 'walk', who: 'tax', to: [-3, 20], speed: 3.2, wait: true },
    { type: 'sfx', name: 'hit_sound' },
    { type: 'toast', text: 'Notice: 40% to Baron Cut' },
    { type: 'say', who: 'tax', text: 'Baron Cut takes forty parts out of every hundred. Pay at the gate, or the cart stays!', shot: { kind: 'close', on: 'tax' } },
    { type: 'say', who: 'hero', text: 'Forty parts out of a hundred. What is left for my children?', shot: { kind: 'close', on: 'hero' } },
    { type: 'walk', who: 'tax', to: [-14, 14], speed: 3.2, wait: false },
    { type: 'control', objective: 'Walk to Elder Bashir at the campfire', target: [2.5, 2.5], radius: 3.8 },
    { type: 'face', who: 'bashir', toward: 'hero' },
    { type: 'say', who: 'bashir', text: 'Rahim, the old ways are broken. Look at the sky.', shot: { kind: 'two', a: 'bashir', b: 'hero' } },
    { type: 'sfx', name: 'bell' },
    { type: 'cam', shot: { kind: 'crane', at: [0, 2], from: 2, to: 20, seconds: 6 } },
    { type: 'toast', text: 'A green light falls: the BuyNow Lantern', icon: 'diamond' },
    { type: 'say', who: 'bashir', text: 'A lantern from the old stories. It says: No commission. Money goes straight into the hands that earned it.', shot: { kind: 'close', on: 'bashir' } },
    { type: 'say', who: 'hero', text: 'Then I will light it.', shot: { kind: 'close', on: 'hero' } },
    { type: 'end', text: 'Prologue Complete', sub: 'Next: Level 1 · The Green Field' },
  ],
};
