/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The "mind" of a City pedestrian: a tiny state machine that decides what the person on the sidewalk does, and which of the NPC
 * animations (npcAnimations.ts, played by HumanModel.setMood) goes with it. Pure data and numbers, no three.js, so it is easy to test.
 *
 *   stroll  happy walk along the sidewalk (NPC_HappyWalk)
 *   greet   a friendly person stops, turns to the hero and waves (NPC_Wave), then walks on
 *   wait    stands still for a few seconds now and then, like someone waiting for a friend (NPC_Waiting)
 *   panic   something scary happened close by (the hero hit a person, a car was carjacked): runs away in fear (NPC_PanicRun);
 *           if it cannot run (speed 0) it crouches in a defensive pose (NPC_Defensive)
 *   flee    keeps running away, looking back over the shoulder (NPC_LookBackRun), then calms down and strolls again
 */

/** How a person moves and stands; HumanModel.setMood picks the matching clips. 'calm' = the normal Idle / Walk / Run. */
export type NpcMood = 'calm' | 'happy' | 'panic' | 'flee' | 'wait' | 'defend' | 'sit';

export type PedState = 'stroll' | 'greet' | 'wait' | 'panic' | 'flee';

/** Ground speed (m/s) of a scared run and of the run away looking back (the clips were authored for 3.96 and 4.87 m/s). */
export const PED_PANIC_SPEED = 4;
export const PED_FLEE_SPEED = 4.6;
/** Seconds of panic, then of running away, after a scare. */
export const PANIC_TIME = 2.5;
export const FLEE_TIME = 6;
/** A friendly person greets the hero within this many metres, waves for this many seconds, and does not do it again for GREET_COOLDOWN. */
export const GREET_RANGE = 6;
export const GREET_TIME = 4;
export const GREET_COOLDOWN = 30;
/** Every WAIT_EVERY seconds a person may stop (WAIT_CHANCE) for WAIT_FOR seconds. */
export const WAIT_EVERY: [number, number] = [20, 45];
export const WAIT_FOR: [number, number] = [5, 9];
export const WAIT_CHANCE = 0.3;
/** A scare frightens everybody within this many metres. */
export const SCARE_RADIUS = 22;
/** Share of the people who are friendly enough to wave at the hero. */
export const FRIENDLY_SHARE = 0.4;

export interface PedPlan {
  state: PedState;
  mood: NpcMood;
  /** Ground speed (m/s) for this frame; 0 = stands still. */
  speed: number;
  /** True while running away from the hero (the caller picks the direction along the sidewalk). */
  away: boolean;
  /** True while standing and turned toward the hero (greeting). */
  faceHero: boolean;
  /** True on the single frame the wave starts. */
  wave: boolean;
}

/** Small deterministic random numbers, so every pedestrian behaves the same way in every run (and in the tests). */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class PedMind {
  public state: PedState = 'stroll';
  /** Waves at the hero when he comes close. */
  public readonly friendly: boolean;
  private until = 0;
  private nextWait = Number.NaN;
  private nextGreet = 0;
  private pendingWave = false;
  private readonly rand: () => number;

  /** `randomWaits: false`: the person never stops at random (the life script decides when he stands). */
  private readonly randomWaits: boolean;

  constructor(seed: number, opts: { randomWaits?: boolean } = {}) {
    this.randomWaits = opts.randomWaits ?? true;
    this.rand = mulberry32(seed * 7919 + 13);
    this.friendly = this.rand() < FRIENDLY_SHARE;
  }

  private between(r: [number, number]) {
    return r[0] + this.rand() * (r[1] - r[0]);
  }

  /** Something scary happened close to this person at time `t`: panic now (whatever it was doing). */
  public scare(t: number) {
    this.state = 'panic';
    this.until = t + PANIC_TIME;
    this.pendingWave = false;
  }

  /** `heroDist` = metres to the hero, `walkSpeed` = this person's stroll speed. */
  public update(t: number, heroDist: number, walkSpeed: number, standing = true): PedPlan {
    if (Number.isNaN(this.nextWait)) this.nextWait = t + this.between(WAIT_EVERY);
    if (this.state === 'panic' && t >= this.until) {
      this.state = 'flee';
      this.until = t + FLEE_TIME;
    } else if (this.state === 'flee' && t >= this.until) {
      this.state = 'stroll';
      this.nextWait = t + this.between(WAIT_EVERY);
    } else if ((this.state === 'greet' || this.state === 'wait') && t >= this.until) {
      this.state = 'stroll';
    }
    if (this.state === 'stroll') {
      if (this.friendly && standing && heroDist < GREET_RANGE && t >= this.nextGreet) {
        this.state = 'greet';
        this.until = t + GREET_TIME;
        this.nextGreet = t + GREET_COOLDOWN + this.rand() * 20;
        this.pendingWave = true;
      } else if (this.randomWaits && t >= this.nextWait) {
        if (this.rand() < WAIT_CHANCE) {
          this.state = 'wait';
          this.until = t + this.between(WAIT_FOR);
          this.nextWait = this.until + this.between(WAIT_EVERY);
        } else {
          this.nextWait = t + this.between(WAIT_EVERY);
        }
      }
    }
    const wave = this.pendingWave;
    this.pendingWave = false;
    switch (this.state) {
      case 'panic':
        return { state: 'panic', mood: 'panic', speed: PED_PANIC_SPEED, away: true, faceHero: false, wave: false };
      case 'flee':
        return { state: 'flee', mood: 'flee', speed: PED_FLEE_SPEED, away: true, faceHero: false, wave: false };
      case 'greet':
        return { state: 'greet', mood: 'happy', speed: 0, away: false, faceHero: true, wave };
      case 'wait':
        return { state: 'wait', mood: 'wait', speed: 0, away: false, faceHero: false, wave: false };
      default:
        return { state: 'stroll', mood: 'happy', speed: walkSpeed, away: false, faceHero: false, wave: false };
    }
  }
}
