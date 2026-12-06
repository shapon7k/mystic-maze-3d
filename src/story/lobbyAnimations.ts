/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NPC_SPEED } from './npcAnimations';
import { RUN_CLIP, WALK_CLIP } from './walkRunClips';

/**
 * The animations the Lobby's ANIM tab shows on the character on the podium (components/Lobby.tsx, `LobbyStage.showAnimation`).
 *
 *  - a LOOP (`loop`) is shown for as long as it is selected: the person walks / runs / stands IN PLACE on the podium with that ground speed
 *    (so the feet match, like in the game) and that `mood` (npcMind.ts: how a pedestrian moves);
 *  - everything else is played ONCE over Idle and then the person stands again (`seconds` cuts a long clip short).
 *
 * `npc: true` entries need the NPC animation pack (npcAnimations.ts) and the HumanModel patch (tools/apply_npc_patch.py): until both are in the
 * game the Lobby shows them greyed out. `clip` is the name of the animation clip that is shown.
 */

export type LobbyMood = 'calm' | 'happy' | 'panic' | 'flee' | 'wait' | 'defend';
export type LobbyAnimGroup = 'basic' | 'action' | 'npc';

export interface LobbyAnim {
  id: string;
  label: string;
  group: LobbyAnimGroup;
  /** The clip that is shown (a clip of the Jack pack, walkRunClips.ts, or the NPC pack). */
  clip: string;
  /** Shown as a loop, in place (see above). Without it the clip is played once. */
  loop?: { speed: number; mood?: LobbyMood; crouch?: boolean };
  /** Cuts a one-shot clip short after this many seconds. */
  seconds?: number;
  /** Needs the NPC animation pack and the HumanModel patch. */
  npc?: boolean;
}

export const LOBBY_GROUPS: { id: LobbyAnimGroup; title: string }[] = [
  { id: 'basic', title: 'MOVEMENT' },
  { id: 'action', title: 'ACTIONS' },
  { id: 'npc', title: 'NPC (PEDESTRIANS)' },
];

export const LOBBY_ANIMS: LobbyAnim[] = [
  // the player's own movement
  { id: 'idle', label: 'Idle', group: 'basic', clip: 'Idle', loop: { speed: 0 } },
  { id: 'walk', label: 'Walk', group: 'basic', clip: 'Walk', loop: { speed: WALK_CLIP.speed } },
  { id: 'run', label: 'Run', group: 'basic', clip: 'Run', loop: { speed: RUN_CLIP.speed } },
  { id: 'crouch', label: 'Crouch', group: 'basic', clip: 'Crouch_Idle', loop: { speed: 0, crouch: true } },
  // one-shot actions of the Jack pack
  { id: 'wave', label: 'Wave', group: 'action', clip: 'Wave' },
  { id: 'jump', label: 'Jump', group: 'action', clip: 'Jump' },
  { id: 'sit', label: 'Sit', group: 'action', clip: 'Sit' },
  { id: 'punch', label: 'Punch combo', group: 'action', clip: 'Attack_Punch_Combo' },
  { id: 'kick', label: 'Kick', group: 'action', clip: 'Attack_Kick' },
  { id: 'swing', label: 'Heavy swing', group: 'action', clip: 'Attack_Heavy_Swing' },
  { id: 'hit', label: 'Hit', group: 'action', clip: 'Hit_React' },
  { id: 'fall', label: 'Fall down', group: 'action', clip: 'Death' },
  // the NPC pack (pedestrians)
  { id: 'npc_happy', label: 'Happy walk', group: 'npc', clip: 'NPC_HappyWalk', loop: { speed: NPC_SPEED.NPC_HappyWalk, mood: 'happy' }, npc: true },
  { id: 'npc_panic', label: 'Panic run', group: 'npc', clip: 'NPC_PanicRun', loop: { speed: NPC_SPEED.NPC_PanicRun, mood: 'panic' }, npc: true },
  { id: 'npc_lookback', label: 'Look-back run', group: 'npc', clip: 'NPC_LookBackRun', loop: { speed: NPC_SPEED.NPC_LookBackRun, mood: 'flee' }, npc: true },
  { id: 'npc_waiting', label: 'Waiting', group: 'npc', clip: 'NPC_Waiting', loop: { speed: 0, mood: 'wait' }, npc: true },
  { id: 'npc_defensive', label: 'Defensive', group: 'npc', clip: 'NPC_Defensive', loop: { speed: 0, mood: 'defend' }, npc: true },
  { id: 'npc_wave', label: 'NPC wave', group: 'npc', clip: 'NPC_Wave', npc: true },
  { id: 'npc_jump', label: 'Jump up', group: 'npc', clip: 'NPC_JumpUp', npc: true },
  { id: 'npc_kicks', label: 'Side kicks', group: 'npc', clip: 'NPC_SideKicks', npc: true },
];
