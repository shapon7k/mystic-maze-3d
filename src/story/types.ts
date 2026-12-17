/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Ground-plane position [x, z] in metres. */
export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

/**
 * Camera shot. Hard cuts (close / medium / two / fixed) feel like film editing;
 * follow / wide / crane / orbit glide smoothly.
 */
export type Shot =
  | { kind: 'close'; on: string }
  | { kind: 'medium'; on: string }
  | { kind: 'two'; a: string; b: string }
  | { kind: 'wide'; at?: Vec2 }
  | { kind: 'follow'; on: string }
  | { kind: 'fixed'; pos: Vec3; look: Vec3 | string }
  /** Camera beside `a` looking across at the point `at` (a chest, a door...): a side view of what the player does there. */
  | { kind: 'side'; a: string; at: Vec2; side?: 'left' | 'right' }
  | { kind: 'crane'; at: Vec2; from: number; to: number; seconds?: number }
  | { kind: 'orbit'; on: string; speed?: number }
  /** Side-on view of a fight or arrow shot: both actors stay in frame, so you can see where the hit lands. Chosen automatically for `attack` and `shoot` beats. */
  | { kind: 'action'; a: string; b: string };

/** Item icons usable in `give` and `toast` beats (images in src/assets/items, registered in Skins.ts). */
export type ItemIcon = 'apple' | 'diamond' | 'potion' | 'arrow' | 'key' | 'carrot' | 'ender-pearl' | 'elytra';

/**
 * Body types. 'human' = the blocky skin character; 'human_3d' = the realistic rigged glTF human (HumanModel.ts), the male "Jack";
 * 'human_3d_f' = the female "Lena" (Mia), 'human_3d_f2' = Lena in another outfit (Teacher Rose); Lena is male if her file is not in the repo,
 * used only by the City Courier hero; the others are blocky mobs.
 */
export type MobKind = 'human' | 'human_3d' | 'human_3d_f' | 'human_3d_f2' | 'human_3d_f3' | 'zombie' | 'skeleton' | 'ice_skeleton' | 'brute' | 'mage' | 'raider' | 'marsh' | 'dried' | 'sheep' | 'cow' | 'pig';
export type SceneKind = 'city';

export interface ActorDef {
  id: string;
  name: string;
  /** Index into the bundled skins (see Skins.ts). The story chooses the hero's look too. */
  skin: number;
  pos: Vec2;
  /** Facing as a yaw where 0 faces +Z (south) and PI faces -Z (north). */
  yaw?: number;
  hero?: boolean;
  /** Body type. Default 'human' (blocky skin character). */
  kind?: MobKind;
  /** Not shown until an `appear` beat. */
  hidden?: boolean;
  /** Idly strolls around its start position (animals). */
  wander?: boolean;
  /** Body size multiplier (bosses). Default 1. */
  scale?: number;
  /** Index into WEAPONS held at the start. The story decides it (hero default 0; set 3 for a Bow story). NPCs default to unarmed. */
  weapon?: number;
}

export type Anim = 'wave' | 'cheer' | 'dance' | 'attack' | 'defend';

export type Beat =
  | { type: 'title'; text: string; sub?: string; seconds?: number }
  | { type: 'cam'; shot: Shot }
  | { type: 'say'; who: string; text: string; shot?: Shot }
  | { type: 'walk'; who: string; to: Vec2; speed?: number; wait?: boolean; shot?: Shot }
  | { type: 'face'; who: string; toward: string | Vec2 }
  | { type: 'anim'; who: string; anim: Anim; seconds?: number; sfx?: string }
  | { type: 'wait'; seconds: number }
  /** The player walks the hero until he reaches `target` (within `radius`). */
  | { type: 'control'; objective: string; target: Vec2; radius: number }
  | { type: 'give'; who: string; weapon: number; toast: string; icon?: ItemIcon }
  /** Moves the sky to an hour of the day (0-24), blending over `seconds`. Shows the clock. */
  | { type: 'time'; hour: number; seconds?: number }
  /** Shows or hides a named scene object (crafting table, house, torches...). */
  | { type: 'prop'; name: string; show: boolean }
  | { type: 'toast'; text: string; icon?: ItemIcon }
  /** What the character holds in the right hand. */
  | { type: 'hold'; who: string; item: 'none' | 'sword' | 'stone-sword' | 'wood-sword' }
  /** One-shot sound effect (names in src/game/Sounds.ts). */
  | { type: 'sfx'; name: string; volume?: number }
  /** Background music; `name: null` fades it out. A new track crossfades from the old one. */
  | { type: 'music'; name: string | null; volume?: number; loop?: boolean }
  /** An arrow flies from `who` (who should hold a bow) to an actor or a ground point. */
  /** An arrow arcs from `who` (holding a bow) to an actor or ground point, sticks in for a moment and a hit actor flinches. `miss` sends it past the actor into the ground. */
  | { type: 'shoot'; who: string; at: string | Vec2; seconds?: number; miss?: boolean }
  /** `who` throws an Ender Pearl in an arc to `to` and teleports there when it lands (scripted, no physics). */
  | { type: 'pearl'; who: string; to: Vec2; seconds?: number }
  /** `who` puts on Elytra wings, glides in an arc up to `height` metres and lands at `to` (scripted flight). */
  | { type: 'fly'; who: string; to: Vec2; height?: number; speed?: number; shot?: Shot }
  | { type: 'appear'; who: string; at?: Vec2 }
  | { type: 'vanish'; who: string }
  /**
   * Real-time fight: the player attacks, dodges and picks weapons while `foes` (existing actors) fight back. Ends when
   * all are down; if the hero falls the fight restarts. `cry` is the sound when a foe dies.
   */
  | { type: 'battle'; foes: { id: string; hits?: number; hp?: number; dmg?: number; speed?: number; ranged?: boolean; cry?: string }[]; cry?: string }
  /**
   * Open world: the player roams freely and reaches the `goals` in any order. `foes` (existing actors) wait where they stand and
   * start a real-time fight when the hero comes within `aggro` metres (default 9). Ends when every goal is reached.
   */
  /**
   * GTA-style drive: the hero takes the car at `car.at` and the player steers it (joystick / WASD) to the mission markers.
   * `ordered` shows one marker at a time. Ends beside the car when every marker is reached. Needs scene `city`.
   */
  /** Free roaming that never ends: walk anywhere, get in / out of the car near `car.at` with the interact button. */
  | { type: 'roam'; objective: string; car: { at: Vec2; yaw?: number; color?: number; prop?: string } }
  | { type: 'drive'; objective: string; car: { at: Vec2; yaw?: number; color?: number; /** Scene prop (a parked copy of the car) hidden when the drive starts. */ prop?: string }; goals: { id: string; label: string; at: Vec2; radius: number; /** Shown as a toast when this goal is reached (a line of the passenger). */ line?: string }[]; ordered?: boolean;
      /** Pursuing cars (the Dead Drop chase): they start at `at`, drive after the hero's car at `speed` m/s and slow it down when they touch it. They vanish when the drive ends. */
      /** Take the car the last `drive` left parked (same car, same place) instead of a new one. */
      again?: boolean;
      chasers?: { at: Vec2; speed?: number; color?: number }[];
      /** With `chasers`: a pursuit meter. It fills while a chaser is within 14 m and drains beyond 25 m; full = caught (the drive restarts from its start, the chasers too). All chasers 45 m away for 5 s = lost them (they vanish). */
      pursuit?: boolean;
      /** Lines of the passenger shown as toasts now and then while driving (one every `every` seconds, in order, then again). */
      lines?: { every?: number; text: string[] } }
  | { type: 'explore'; objective: string; goals: { id: string; label: string; at: Vec2; radius: number }[]; foes?: { id: string; hits?: number; ranged?: boolean; cry?: string }[]; aggro?: number }
  /** `who` is beaten: falls backwards and lies on the ground for the rest of the scene (used by `fight`). */
  | { type: 'defeat'; who: string }
  /** A choice with buttons: sets a story flag and/or the car the next `drive` uses. Waits for the player. */
  | { type: 'choice'; prompt: string; options: { label: string; set?: [string, string]; car?: { color: number; style: 'sedan' | 'sports' | 'suv' | 'pickup' } }[] }
  /** Sets a story flag (and the car the next drives use) without asking the player: used when a saved game resumes in the middle of a story. */
  | { type: 'flag'; set?: [string, string]; car?: { color: number; style: 'sedan' | 'sports' | 'suv' | 'pickup' } }
  /** Story progress: `job` is the NEXT job to play. The save keeps it (src/game/saveGame.ts), so Continue resumes there. */
  | { type: 'checkpoint'; job: number }
  /** A car (the partner at the wheel) races in from `from`, knocks `who` down (the actor lies on the ground) and drives on. A scripted hit, no damage to the hero. */
  | { type: 'carBlock'; who: string; from: Vec2; color?: number; seconds?: number }
  | { type: 'end'; text: string; sub?: string };

export interface Episode {
  id: string;
  number: number;
  title: string;
  summary: string;
  /** Story the episode belongs to; the Story menu groups episodes by it (collapsible). */
  group?: string;
  /** Menu label shown instead of "EPISODE n" (e.g. "THE LOST PRINCESS · LEVEL 1"). */
  label?: string;
  /** Which world to play in. Default 'village'. */
  scene?: SceneKind;
  /** 'island': play on the new island (src/world/, IslandBuilder.ts) instead of the old city. Default: the old city. */
  world?: 'island';
  /** Hour of day (0-24) the episode starts at; omit to keep the scene's default sky. */
  startHour?: number;
  /** Moon phase at night: 0 new, 0.25 first quarter, 0.5 full (default), 0.75 last quarter. */
  moonPhase?: number;
  /** Lowest ambient light (hemisphere intensity 0..1) so a night story is still readable. */
  minLight?: number;
  /** True: no Cheat Blocks (command blocks) appear in this episode. */
  noCheats?: boolean;
  /** True: a game of its own (own button on the main menu); hidden from the Story list and from "next episode". */
  standalone?: boolean;
  actors: ActorDef[];
  beats: Beat[];
}
