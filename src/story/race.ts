/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CarStyle } from './CarModels';

/**
 * The street race of the free-roam City (Docs/race.md): a closed circuit on the existing avenues, checkpoint gates, laps, a countdown,
 * three rival cars with rubber-band pace, a prize by finishing place, and the fail rules of a mission (busted, out of time, left the race).
 *
 * This file is pure logic (no three.js): the track as data, the path maths, the rival cars and the race state machine. `OpenWorld.ts`
 * draws it and feeds it the hero's position every frame; `tests/race.test.ts` plays whole races headless.
 */

export type Pt = [number, number];

export interface RaceRivalDef {
  name: string;
  color: number;
  style: CarStyle;
  /** Top speed on a straight, m/s. */
  pace: number;
}

export interface RaceDef {
  id: string;
  title: string;
  /** The corners of the closed loop (metres, on avenue centre lines), in driving order. The first point is the start / finish line. */
  corners: Pt[];
  laps: number;
  /** Number of checkpoint gates per lap; the last one is the finish line. */
  gates: number;
  rivals: RaceRivalDef[];
  /** Cash for finishing 1st, 2nd, 3rd ... (a place without an entry pays nothing and counts as lost). */
  prizes: number[];
  /** Seconds after GO before the race is called off. */
  timeLimit: number;
  /** Radius (m) of the start ring and of a checkpoint gate. */
  ring: number;
}

/** The Downtown Circuit: 880 m of avenue (x -0..120, z -120..120), 11 gates, 2 laps, 3 rivals, about 2 minutes. */
export const DOWNTOWN_CIRCUIT: RaceDef = {
  id: 'downtown-circuit',
  title: 'Downtown Circuit',
  corners: [
    [60, 120], // start / finish line, on the straight after the last corner
    [120, 120],
    [120, 40],
    [40, 40],
    [40, -40],
    [120, -40],
    [120, -120],
    [0, -120],
    [0, 120],
  ],
  laps: 2,
  gates: 11,
  rivals: [
    { name: 'Red Fox', color: 0xd33a3a, style: 'sports', pace: 17.5 },
    { name: 'Blue Moon', color: 0x3a7ad3, style: 'sedan', pace: 16.2 },
    { name: 'Green Bolt', color: 0x2e9e5b, style: 'suv', pace: 15 },
  ],
  prizes: [500, 250, 100],
  timeLimit: 240,
  ring: 8,
};

export type RaceFailReason = 'time' | 'busted' | 'left' | 'dropped';

export type RaceEvent =
  | { type: 'needcar' }
  | { type: 'start'; text: string }
  | { type: 'count'; n: number }
  | { type: 'go' }
  | { type: 'gate'; index: number }
  | { type: 'lap'; lap: number; lapTime: number }
  | { type: 'finish'; place: number; time: number; prize: number; text: string }
  | { type: 'fail'; reason: RaceFailReason; text: string };

export interface RaceInfo {
  phase: Race['phase'];
  /** The HUD chip, e.g. "Lap 1/2 · 2nd of 4 · 0:42", or null while no race runs. */
  text: string | null;
  /** The big centre text: 3, 2, 1, GO!, or the result, or null. */
  banner: string | null;
}

const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th');
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** The closed polyline of a track with its cumulative length, and helpers to read positions off it. */
export class RacePath {
  readonly length: number;
  private readonly cum: number[] = [0];
  constructor(readonly corners: Pt[]) {
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      this.cum.push(this.cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.length = this.cum[corners.length];
  }

  /** The raw point at distance `s` along the loop (wraps). */
  point(s: number): Pt {
    const L = this.length;
    const m = ((s % L) + L) % L;
    let i = 0;
    while (i < this.corners.length - 1 && this.cum[i + 1] <= m) i++;
    const a = this.corners[i];
    const b = this.corners[(i + 1) % this.corners.length];
    const f = (m - this.cum[i]) / Math.max(1e-9, this.cum[i + 1] - this.cum[i]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  /** Driving direction (unit vector) of the straight at distance `s`. */
  dir(s: number): Pt {
    const L = this.length;
    const m = ((s % L) + L) % L;
    let i = 0;
    while (i < this.corners.length - 1 && this.cum[i + 1] <= m) i++;
    const a = this.corners[i];
    const b = this.corners[(i + 1) % this.corners.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  }

  /** Distance to the next corner ahead of `s`, and to the last one behind it. */
  cornerDist(s: number): { ahead: number; behind: number } {
    const L = this.length;
    const m = ((s % L) + L) % L;
    let ahead = Infinity;
    let behind = Infinity;
    for (let i = 1; i < this.corners.length; i++) {
      const c = this.cum[i];
      ahead = Math.min(ahead, ((c - m) % L + L) % L);
      behind = Math.min(behind, ((m - c) % L + L) % L);
    }
    return { ahead, behind };
  }

  /**
   * Car pose at distance `s`, `lane` metres to the right of the centre line (the traffic drives on that side too). The position and heading are
   * averaged over +-4 m so a car goes round a 90 degree corner in a curve instead of pivoting. `h` is the scene heading (forward = (-sin h, -cos h)).
   */
  pose(s: number, lane = 0): { x: number; z: number; h: number } {
    const p0 = this.point(s - 4);
    const p1 = this.point(s);
    const p2 = this.point(s + 4);
    let fx = p2[0] - p0[0];
    let fz = p2[1] - p0[1];
    const n = Math.hypot(fx, fz) || 1;
    fx /= n;
    fz /= n;
    const x = (p0[0] + p1[0] + p2[0]) / 3 + -fz * lane;
    const z = (p0[1] + p1[1] + p2[1]) / 3 + fx * lane;
    return { x, z, h: Math.atan2(-fx, -fz) };
  }

  /** Distance from (x, z) to the nearest point of the loop. */
  distanceTo(x: number, z: number): number {
    let best = Infinity;
    for (let i = 0; i < this.corners.length; i++) {
      const a = this.corners[i];
      const b = this.corners[(i + 1) % this.corners.length];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - (a[0] + dx * f), z - (a[1] + dz * f)));
    }
    return best;
  }
}

interface RivalState {
  s: number;
  v: number;
  lane: number;
  /** Seconds after GO at which this rival crossed the finish line, or null. */
  finished: number | null;
}

/** One street race: the start ring, the countdown, the gates, the rivals and the result. */
export class Race {
  readonly path: RacePath;
  /** The checkpoint gates in driving order (the last one is the finish line = the start ring). */
  readonly gates: { x: number; z: number; h: number }[] = [];
  readonly spacing: number;
  phase: 'idle' | 'countdown' | 'racing' | 'over' = 'idle';
  /** Seconds since GO. */
  time = 0;
  /** How many gates the hero has passed (all laps). */
  passed = 0;
  readonly rivals: RivalState[];
  private cd = 0;
  private lastCount = 0;
  private cooldown = 0;
  private overLeft = 0;
  private lapStart = 0;
  private offT = 0;
  private noCarT = 0;
  private hintCd = 0;
  private bannerText: string | null = null;
  private bannerLeft = 0;
  private result = '';
  private heroS = 0;

  constructor(readonly def: RaceDef) {
    this.path = new RacePath(def.corners);
    this.spacing = this.path.length / def.gates;
    for (let k = 1; k <= def.gates; k++) {
      const s = k * this.spacing;
      const p = this.path.point(s);
      const d = this.path.dir(s - 0.5);
      this.gates.push({ x: p[0], z: p[1], h: Math.atan2(-d[0], -d[1]) });
    }
    this.rivals = def.rivals.map(() => ({ s: 0, v: 0, lane: 0, finished: null }));
  }

  get start(): { x: number; z: number } {
    const p = this.def.corners[0];
    return { x: p[0], z: p[1] };
  }

  get active() {
    return this.phase === 'countdown' || this.phase === 'racing';
  }

  get totalGates() {
    return this.def.gates * this.def.laps;
  }

  /** The gate the hero has to pass next, or null. */
  nextGate(): { x: number; z: number; h: number } | null {
    if (!this.active || this.passed >= this.totalGates) return null;
    return this.gates[this.passed % this.def.gates];
  }

  /** The hero's 1-based place right now: 1 + the rivals that are ahead of him. */
  place(): number {
    return 1 + this.rivals.filter((r) => r.finished !== null || r.s > this.heroS).length;
  }

  lap(): number {
    return Math.min(this.def.laps, Math.floor(this.passed / this.def.gates) + 1);
  }

  /** Seconds until the race may be started again after it ended (0 = ready). */
  get wait() {
    return Math.max(0, this.cooldown);
  }

  info(): RaceInfo {
    if (this.phase === 'idle') return { phase: this.phase, text: null, banner: null };
    const banner = this.bannerLeft > 0 ? this.bannerText : null;
    if (this.phase === 'countdown') return { phase: this.phase, text: 'Get ready', banner };
    if (this.phase === 'over') return { phase: this.phase, text: this.result, banner };
    const left = Math.max(0, this.def.timeLimit - this.time);
    return { phase: this.phase, text: `Lap ${this.lap()}/${this.def.laps} · ${ordinal(this.place())} of ${this.def.rivals.length + 1} · ${mmss(this.time)} (${mmss(left)} left)`, banner };
  }

  private begin() {
    this.phase = 'countdown';
    this.cd = 3.2;
    this.lastCount = 4;
    this.time = 0;
    this.passed = 0;
    this.lapStart = 0;
    this.offT = 0;
    this.noCarT = 0;
    this.heroS = 0;
    // the grid: the rivals line up just ahead of the line, one behind the other, on alternating sides of the lane
    this.rivals.forEach((r, i) => {
      r.s = 6 + i * 6;
      r.v = 0;
      r.lane = i % 2 === 0 ? 1.4 : 3.2;
      r.finished = null;
    });
  }

  private banner(text: string, secs: number) {
    this.bannerText = text;
    this.bannerLeft = secs;
  }

  /** Ends the race with a failure (also used by the world: busted). */
  abort(reason: RaceFailReason): RaceEvent[] {
    if (!this.active) return [];
    const text =
      reason === 'busted' ? 'Busted! The race is over.' : reason === 'time' ? "Time's up. The race is over." : reason === 'dropped' ? 'You left your car. The race is over.' : 'You left the track. The race is over.';
    this.finish(text, 'LOST');
    return [{ type: 'fail', reason, text }];
  }

  private finish(result: string, banner: string) {
    this.phase = 'over';
    this.overLeft = 5;
    this.cooldown = 6;
    this.result = result;
    this.banner(banner, 4);
  }

  /** One frame. `inCar` = the hero drives a car (not a helicopter or plane: they are not allowed in the race). */
  update(dt: number, hero: { x: number; z: number }, inCar: boolean): RaceEvent[] {
    const out: RaceEvent[] = [];
    this.bannerLeft -= dt;
    this.hintCd -= dt;
    if (this.phase === 'idle') {
      this.cooldown -= dt;
      const st = this.start;
      if (this.cooldown <= 0 && Math.hypot(hero.x - st.x, hero.z - st.z) < this.def.ring) {
        if (inCar) {
          this.begin();
          out.push({ type: 'start', text: `${this.def.title}: ${this.def.laps} laps, ${this.def.rivals.length} rivals. First place pays $${this.def.prizes[0]}.` });
        } else if (this.hintCd <= 0) {
          this.hintCd = 6;
          out.push({ type: 'needcar' });
        }
      }
      return out;
    }
    if (this.phase === 'over') {
      this.cooldown -= dt;
      this.overLeft -= dt;
      if (this.overLeft <= 0) this.phase = 'idle';
      return out;
    }
    if (this.phase === 'countdown') {
      this.cd -= dt;
      const n = Math.ceil(this.cd);
      if (this.cd > 0 && n <= 3 && n < this.lastCount) {
        this.lastCount = n;
        this.banner(String(n), 1);
        out.push({ type: 'count', n });
      }
      if (this.cd <= 0) {
        this.phase = 'racing';
        this.banner('GO!', 1.2);
        out.push({ type: 'go' });
      }
      return out;
    }
    // ---- racing ----
    this.time += dt;
    this.moveRivals(dt);
    // the hero: gates in order
    const g = this.nextGate();
    if (g && Math.hypot(hero.x - g.x, hero.z - g.z) < this.def.ring) {
      this.passed++;
      out.push({ type: 'gate', index: this.passed });
      if (this.passed % this.def.gates === 0 && this.passed < this.totalGates) {
        out.push({ type: 'lap', lap: this.passed / this.def.gates + 1, lapTime: this.time - this.lapStart });
        this.lapStart = this.time;
        this.banner('LAP ' + (this.passed / this.def.gates + 1), 1.5);
      }
    }
    {
      const n = this.nextGate();
      const into = n ? Math.max(0, Math.min(this.spacing, this.spacing - Math.hypot(hero.x - n.x, hero.z - n.z))) : 0;
      this.heroS = this.passed * this.spacing + into;
    }
    if (this.passed >= this.totalGates) {
      const place = this.place();
      const prize = this.def.prizes[place - 1] ?? 0;
      const text = prize > 0 ? `${ordinal(place)} place in ${mmss(this.time)}! +$${prize}` : `You finished ${ordinal(place)} in ${mmss(this.time)}. No prize. Try again.`;
      this.finish(text, prize > 0 ? ordinal(place).toUpperCase() + '!' : 'FINISHED ' + ordinal(place).toUpperCase());
      out.push({ type: 'finish', place, time: this.time, prize, text });
      return out;
    }
    // fail rules
    if (this.time >= this.def.timeLimit) return out.concat(this.abort('time'));
    this.noCarT = inCar ? 0 : this.noCarT + dt;
    if (this.noCarT > 8) return out.concat(this.abort('dropped'));
    this.offT = this.path.distanceTo(hero.x, hero.z) > 70 ? this.offT + dt : 0;
    if (this.offT > 10) return out.concat(this.abort('left'));
    return out;
  }

  private moveRivals(dt: number) {
    const total = this.path.length * this.def.laps;
    this.def.rivals.forEach((def, i) => {
      const r = this.rivals[i];
      const cd = this.path.cornerDist(r.s);
      // slow down for a corner (60% in it, full speed 35 m before / after), and a rubber band: the further behind the hero, the faster
      const corner = 0.6 + 0.4 * Math.min(1, Math.min(cd.ahead, cd.behind + 10) / 35);
      const gap = this.heroS - r.s;
      const band = gap > 0 ? 1 + Math.min(0.12, gap / 500) : 1 - Math.min(0.14, -gap / 500);
      const want = r.s >= total ? 0 : def.pace * corner * band;
      r.v += Math.max(-14 * dt, Math.min(8 * dt, want - r.v));
      r.s += r.v * dt;
      if (r.finished === null && r.s >= total) r.finished = this.time;
    });
  }

  /** Poses of the rival cars (for drawing). */
  rivalPoses(): { x: number; z: number; h: number }[] {
    return this.rivals.map((r) => this.path.pose(r.s, r.lane));
  }
}
