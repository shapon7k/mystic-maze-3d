/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { fight, approach, ouch } from './lostPrincess';

/**
 * THE HARVEST ROAD - Level 5: The Commission Castle and the Ending (darkcastle scene, dawn).
 * Same coordinates as Level 4 of The Lost Princess: bridge (0,32.2), gate (0,28.4), courtyard (-10,14), (-5,10), seals (-14,10) (14,10) (0,-8).
 * Fights are cutscene beats. The Coin Golem and Baron Cut are plain blocky actors scaled up (original designs, no Minecraft mobs).
 */
export const episodeHR5: Episode = {
  id: 'hr5',
  number: 20,
  group: 'The Harvest Road',
  label: 'THE HARVEST ROAD · LEVEL 5',
  title: 'The Commission Castle',
  summary: 'Baron Cut storms out with his golden Ledger and the Coin Golem. Rahim, Sumi and Karim stand together.',
  scene: 'darkcastle',
  startHour: 5.5,
  moonPhase: 0.5,
  noCheats: true,
  actors: [
    { id: 'hero', name: 'Rahim', skin: 3, pos: [0, 41], yaw: Math.PI, hero: true },
    { id: 'sumi', name: 'Sumi', skin: 4, pos: [-3.4, 38], yaw: Math.PI, hidden: true },
    { id: 'karim', name: 'Karim', skin: 2, pos: [3.4, 38], yaw: Math.PI, hidden: true },
    { id: 'golem', name: 'Coin Golem', skin: 7, scale: 1.4, pos: [-3.4, 21.5], yaw: 0, hidden: true },
    { id: 'baron', name: 'Baron Cut', skin: 2, weapon: 5, scale: 1.25, pos: [-5, 10], yaw: 0, hidden: true },
  ],
  beats: [
    { type: 'hold', who: 'hero', item: 'wood-sword' },
    { type: 'music', name: 'cave_sound2', volume: 0.35 },
    { type: 'cam', shot: { kind: 'crane', at: [10, 14], from: 3, to: 22, seconds: 8 } },
    { type: 'title', text: 'Level 5', sub: 'The Commission Castle', seconds: 3.6 },
    { type: 'say', who: 'hero', text: 'The Commission Castle. Everything the farmers lost is stacked up behind those walls.', shot: { kind: 'close', on: 'hero' } },
    { type: 'appear', who: 'sumi' },
    { type: 'appear', who: 'karim' },
    { type: 'cam', shot: { kind: 'two', a: 'sumi', b: 'karim' } },
    { type: 'say', who: 'sumi', text: 'We are the people who grow, buy and carry.', shot: { kind: 'close', on: 'sumi' } },
    { type: 'say', who: 'karim', text: 'And we keep what we earn.', shot: { kind: 'close', on: 'karim' } },

    { type: 'control', objective: 'Cross the bridge', target: [0, 32.2], radius: 1.6 },
    { type: 'control', objective: 'Open the Castle gate', target: [0, 28.4], radius: 2.2 },
    { type: 'sfx', name: 'door-open' },
    { type: 'prop', name: 'gate', show: false },
    { type: 'prop', name: 'gateOpen', show: true },

    // the Coin Golem
    { type: 'appear', who: 'golem' },
    { type: 'sfx', name: 'cave_sound1' },
    { type: 'say', who: 'golem', text: 'Coins... coins... all coins are the Baron’s!', shot: { kind: 'close', on: 'golem' } },
    { type: 'toast', text: 'Boss: Coin Golem' },
    { type: 'walk', who: 'hero', to: [0, 25], speed: 3 },
    approach([-3.4, 21.5], [0, 25]),
    ...fight('golem', 4, 'villager-sound-effect'),
    ...ouch(),
    { type: 'anim', who: 'golem', anim: 'defend', seconds: 0.6 },
    { type: 'toast', text: 'The Golem scatters into coins' },
    { type: 'vanish', who: 'golem' },

    // Baron Cut
    { type: 'control', objective: 'Cross the courtyard', target: [-10, 14], radius: 3.5 },
    { type: 'appear', who: 'baron' },
    { type: 'face', who: 'hero', toward: 'baron' },
    { type: 'face', who: 'baron', toward: 'hero' },
    { type: 'cam', shot: { kind: 'two', a: 'hero', b: 'baron' } },
    { type: 'say', who: 'baron', text: 'All profit is mine! Who are you to stop me?', shot: { kind: 'close', on: 'baron' } },
    { type: 'say', who: 'hero', text: 'No commission. Not today. Not ever.', shot: { kind: 'close', on: 'hero' } },
    { type: 'toast', text: 'Boss: Baron Cut · Ledger shield up' },
    approach([-5, 10], [-10, 14]),
    ...fight('baron', 3, 'villager-sound-effect'),
    ...ouch(),
    { type: 'sfx', name: 'bell' },
    { type: 'toast', text: 'The Lantern shines on the Ledger: 0% commission', icon: 'diamond' },
    { type: 'face', who: 'sumi', toward: 'baron' },
    { type: 'face', who: 'karim', toward: 'baron' },
    { type: 'anim', who: 'sumi', anim: 'attack', seconds: 0.7, sfx: 'sword-swing' },
    { type: 'anim', who: 'karim', anim: 'attack', seconds: 0.7, sfx: 'sword-swing' },
    { type: 'sfx', name: 'hit_sound' },
    { type: 'say', who: 'baron', text: 'My Ledger! It reads... zero?', shot: { kind: 'close', on: 'baron' } },
    { type: 'vanish', who: 'baron' },
    { type: 'sfx', name: 'Unlocked_achievement' },
    { type: 'toast', text: 'Baron Cut shrinks and runs away' },

    // ending: from field to home
    { type: 'time', hour: 18, seconds: 8 },
    { type: 'music', name: 'BG1', volume: 0.4 },
    { type: 'anim', who: 'hero', anim: 'cheer', seconds: 1.4 },
    { type: 'anim', who: 'sumi', anim: 'cheer', seconds: 1.4 },
    { type: 'anim', who: 'karim', anim: 'cheer', seconds: 1.4 },
    { type: 'say', who: 'hero', text: 'From the field to the home. BuyNow, SellNow, BuyNow Rides: one family.', shot: { kind: 'close', on: 'hero' } },
    { type: 'title', text: 'Achievement Unlocked', sub: 'Hero of the Harvest', seconds: 4 },
    { type: 'toast', text: 'Achievement: Hero of the Harvest', icon: 'diamond' },
    { type: 'cam', shot: { kind: 'crane', at: [0, 20], from: 2, to: 18, seconds: 6 } },
    { type: 'end', text: 'From Field to Home', sub: 'Download BuyNow on Google Play' },
  ],
};
