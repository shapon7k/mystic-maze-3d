/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The animations the Lobby can show on the character (the ANIM tab of components/Lobby.tsx, played by LobbyStage.playAnimation).
 * Pure data, so it is easy to test. Three groups:
 *
 *   BASIC  Idle, Walk, Run, Jump, Crouch, Sit and Wave (the Wave is the NPC wave clip; the character pack's own Wave is the fallback)
 *   FIGHT  punch combo, kick, side kicks (the NPC action clip), heavy swing, hit reaction, death
 *   NPC    the other 6 NPC animations (npcAnimations.ts / npcMind.ts: happy walk, panic run, run looking back, waiting, defensive crouch,
 *          jump up). They exist once tools/apply_npc_patch.py has been run and npc_animations.glb is in the repo;
 *          until then those buttons say that the animation is not loaded (nothing breaks).
 *
 * kind:  'once'   plays one clip over and over (a short pause between the repeats)
 *        'move'   the body walks / runs IN PLACE at `speed` m/s (the clip is chosen from the speed and the NPC `mood`)
 *        'stand'  stands still (a NPC `mood` such as waiting or defensive, or a crouch)
 */

export type LobbyAnimKind = 'once' | 'move' | 'stand';
export type LobbyAnimGroup = 'BASIC' | 'FIGHT' | 'NPC';
/** The NPC moods of npcMind.ts ('calm' = the normal Idle / Walk / Run). */
export type LobbyMood = 'calm' | 'happy' | 'panic' | 'flee' | 'wait' | 'defend';

export interface LobbyAnim {
  id: string;
  label: string;
  group: LobbyAnimGroup;
  kind: LobbyAnimKind;
  /** 'once': the clip that is played (a HumanClip name or an NPC_ clip name). */
  clip?: string;
  /** 'once': the clip to play instead while `clip` is not loaded (e.g. before the NPC animation file exists). */
  fallback?: string;
  /** 'move': ground speed in m/s. */
  speed?: number;
  /** The NPC mood that is set while it plays (needs the NPC animation patch). */
  mood?: LobbyMood;
  /** 'stand': crouch (the defensive Crouch_Idle of the character pack). */
  crouch?: boolean;
  /** 'once': seconds between two starts (default: a short pause after the clip has finished). */
  every?: number;
}

export const LOBBY_ANIMS: LobbyAnim[] = [
  // ---- BASIC
  { id: 'idle', label: 'Idle', group: 'BASIC', kind: 'stand' },
  { id: 'walk', label: 'Walk', group: 'BASIC', kind: 'move', speed: 1.4 },
  { id: 'run', label: 'Run', group: 'BASIC', kind: 'move', speed: 4.5 },
  { id: 'jump', label: 'Jump', group: 'BASIC', kind: 'once', clip: 'Jump' },
  { id: 'crouch', label: 'Crouch', group: 'BASIC', kind: 'stand', crouch: true },
  { id: 'sit', label: 'Sit', group: 'BASIC', kind: 'once', clip: 'Sit', every: 5 },
  { id: 'wave', label: 'Wave', group: 'BASIC', kind: 'once', clip: 'NPC_Wave', fallback: 'Wave' },
  // ---- FIGHT
  { id: 'punch', label: 'Punch combo', group: 'FIGHT', kind: 'once', clip: 'Attack_Punch_Combo' },
  { id: 'kick', label: 'Kick', group: 'FIGHT', kind: 'once', clip: 'Attack_Kick' },
  { id: 'side-kicks', label: 'Side kicks', group: 'FIGHT', kind: 'once', clip: 'NPC_SideKicks', fallback: 'Attack_Kick', every: 9.5 },
  { id: 'swing', label: 'Heavy swing', group: 'FIGHT', kind: 'once', clip: 'Attack_Heavy_Swing' },
  { id: 'hit', label: 'Hit reaction', group: 'FIGHT', kind: 'once', clip: 'Hit_React' },
  { id: 'death', label: 'Death', group: 'FIGHT', kind: 'once', clip: 'Death', every: 3.5 },
  // ---- NPC
  { id: 'npc-happy', label: 'Happy walk', group: 'NPC', kind: 'move', speed: 1.0, mood: 'happy' },
  { id: 'npc-panic', label: 'Panic run', group: 'NPC', kind: 'move', speed: 4.0, mood: 'panic' },
  { id: 'npc-flee', label: 'Run, looking back', group: 'NPC', kind: 'move', speed: 4.6, mood: 'flee' },
  { id: 'npc-wait', label: 'Waiting', group: 'NPC', kind: 'stand', mood: 'wait' },
  { id: 'npc-defend', label: 'Defensive', group: 'NPC', kind: 'stand', mood: 'defend' },
  { id: 'npc-jump', label: 'Jump up', group: 'NPC', kind: 'once', clip: 'NPC_JumpUp', every: 8 },
];

export const LOBBY_ANIM_GROUPS: LobbyAnimGroup[] = ['BASIC', 'FIGHT', 'NPC'];
