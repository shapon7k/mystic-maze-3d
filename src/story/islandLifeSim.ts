/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ROAD_WIDTH, type RoadEdge } from '../world/worldPlan';
import { cellOf, edgeLength, pointOnEdge, randomWalkNext, roadsInCell } from '../world/roadGraph';
import { PedMind, SCARE_RADIUS, type NpcMood } from './npcMind';
import { WALK_SPEED } from './npcLife';

/**
 * CITIZENS ON THE ISLAND'S ROAD GRAPH (session S5 of Docs/city-map-plan.md). Pure logic, no three.js (IslandLife.ts draws the people).
 *
 * The old city's citizens follow a written daily plan between corner places of the square grid (npcLife.ts). The island has no such places yet
 * (homes, shops and workplaces come with the lots and buildings of S7 / S8), so for now a few people (LIFE_COUNT = 6) simply WALK ALONG THE
 * SIDEWALKS of the graph: they follow an edge on one side of the road (SIDEWALK_GAP metres outside the road edge; on a bridge deck 1.2 m inside it),
 * take a random next road at every junction and sometimes stand a few seconds. They are kept around the hero like the traffic is (a person who is
 * more than DESPAWN metres away is put on a road 25 to 85 m from him), they greet the hero, run from a scare (a carjack, a hit pedestrian), and in
 * the rain they go indoors (hidden). The old daily script (`lifeAt`) is NOT used here: S8 re-targets it to the real lots.
 */

export const LIFE_COUNT = 6;
/** Distance between the road edge and the person on the sidewalk, metres. */
export const SIDEWALK_GAP = 1.6;
const SPAWN_MIN = 25;
const SPAWN_MAX = 85;
export const DESPAWN = 130;
/** A person farther than this is not shown (and is soon put somewhere nearer). */
export const SHOW = 95;
/** Seconds a person who was hit stays down (out of the world). */
export const HIT_TIME = 25;

export interface Walker {
  id: number;
  mind: PedMind;
  active: boolean;
  edge: RoadEdge | null;
  from: number;
  to: number;
  dir: 1 | -1;
  s: number;
  len: number;
  next: { edge: RoadEdge; to: number } | null;
  /** +1 / -1: which side of the road (left or right of the edge's own direction a -> b). */
  side: 1 | -1;
  x: number;
  z: number;
  /** The way he faces (unit vector). */
  fx: number;
  fz: number;
  ox: number;
  oz: number;
  placed: boolean;
  /** This frame's ground speed (m/s) and mood (the renderer picks the animation from them). */
  speed: number;
  mood: NpcMood;
  /** True on the one frame a wave starts. */
  wave: boolean;
  pauseUntil: number;
  downUntil: number;
}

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

export class LifeSim {
  readonly walkers: Walker[] = [];
  now = 0;
  /** 0..1 how hard it rains; above 0.3 everybody is indoors. */
  rain = 0;
  private last = Number.NaN;
  private hx = 0;
  private hz = 0;
  private cand: RoadEdge[] = [];
  private candT = 0;
  private readonly rnd: () => number;

  constructor(opts: { count?: number; seed?: number } = {}) {
    this.rnd = mulberry32((opts.seed ?? 777) * 17 + 3);
    const n = opts.count ?? LIFE_COUNT;
    for (let i = 0; i < n; i++) {
      this.walkers.push({
        id: i, mind: new PedMind(i + 1, { randomWaits: false }), active: false, edge: null, from: 0, to: 0, dir: 1, s: 0, len: 1, next: null,
        side: this.rnd() < 0.5 ? 1 : -1, x: 1e6, z: 1e6, fx: 0, fz: 1, ox: 0, oz: 0, placed: false, speed: 0, mood: 'happy', wave: false, pauseUntil: 0, downUntil: 0,
      });
    }
  }

  focus(x: number, z: number) {
    this.hx = x;
    this.hz = z;
  }

  setRain(r: number) {
    this.rain = r;
  }

  /** Is the person in the world and in view (not indoors, not knocked down, not far away)? */
  isLive(w: Walker) {
    return w.active && this.now >= w.downUntil && this.rain <= 0.3 && Math.hypot(w.x - this.hx, w.z - this.hz) <= SHOW;
  }

  /** The person `i` is knocked down: out for HIT_TIME seconds, and everyone near is frightened. */
  hit(i: number) {
    const w = this.walkers[i];
    if (!w) return;
    w.downUntil = this.now + HIT_TIME;
    this.scareNear(w.x, w.z);
  }

  /** Frightens everybody within SCARE_RADIUS of (x, z) (a carjack, a hit pedestrian). */
  scareNear(x: number, z: number) {
    for (const w of this.walkers) if (w.active && Math.hypot(w.x - x, w.z - z) < SCARE_RADIUS) w.mind.scare(this.now);
  }

  update(t: number) {
    const dt = Number.isNaN(this.last) ? 0 : Math.max(0, Math.min(0.1, t - this.last));
    this.last = t;
    this.now = t;
    this.candT -= dt;
    if (this.candT <= 0 || this.cand.length === 0) {
      this.candT = 0.5;
      this.refresh();
    }
    let spawned = 0;
    for (const w of this.walkers) {
      if (w.active && Math.hypot(w.x - this.hx, w.z - this.hz) > DESPAWN) w.active = false;
      if (!w.active && spawned < 2 && this.respawn(w)) spawned++;
    }
    for (const w of this.walkers) if (w.active) this.step(w, dt);
  }

  // ------------------------------------------------------------------------------------------------ placing

  /** The roads with a sidewalk near the hero: avenues and streets (not the highways and the service roads). */
  private refresh() {
    const set = new Map<number, RoadEdge>();
    const cx = cellOf(this.hx);
    const cz = cellOf(this.hz);
    for (let i = cx - 3; i <= cx + 3; i++) {
      for (let j = cz - 3; j <= cz + 3; j++) {
        for (const e of roadsInCell(i, j)) if (e.cls === 'avenue' || e.cls === 'street') set.set(e.id, e);
      }
    }
    this.cand = [...set.values()];
  }

  private respawn(w: Walker): boolean {
    if (this.cand.length === 0) return false;
    for (let tries = 0; tries < 10; tries++) {
      const e = this.cand[Math.floor(this.rnd() * this.cand.length)];
      const tt = this.rnd();
      const p = pointOnEdge(e, tt);
      const d = Math.hypot(p.x - this.hx, p.z - this.hz);
      if (d < SPAWN_MIN || d > SPAWN_MAX) continue;
      const dir: 1 | -1 = this.rnd() < 0.5 ? 1 : -1;
      w.edge = e;
      w.dir = dir;
      w.len = edgeLength(e);
      w.s = (dir === 1 ? tt : 1 - tt) * w.len;
      w.from = dir === 1 ? e.a : e.b;
      w.to = dir === 1 ? e.b : e.a;
      w.placed = false;
      w.downUntil = 0;
      w.pauseUntil = 0;
      w.next = randomWalkNext(w.to, e.id, this.rnd);
      w.active = true;
      this.place(w, 0);
      return true;
    }
    return false;
  }

  /** The point on the sidewalk: the centre line plus the side offset (on a bridge deck 1.2 m inside the edge of the deck). */
  private place(w: Walker, dt: number) {
    const e = w.edge!;
    const t = w.dir === 1 ? w.s / w.len : 1 - w.s / w.len;
    const p = pointOnEdge(e, t);
    const half = ROAD_WIDTH[e.cls] / 2;
    const off = w.side * (e.bridge ? half - 1.2 : half + SIDEWALK_GAP);
    const ox = -p.dz * off;
    const oz = p.dx * off;
    if (!w.placed) {
      w.ox = ox;
      w.oz = oz;
      w.placed = true;
    } else {
      const k = 1 - Math.exp(-5 * dt);
      w.ox += (ox - w.ox) * k;
      w.oz += (oz - w.oz) * k;
    }
    w.x = p.x + w.ox;
    w.z = p.z + w.oz;
    w.fx = w.dir * p.dx;
    w.fz = w.dir * p.dz;
  }

  /** Turns round on the same edge (running away from the hero the other way). */
  private flip(w: Walker) {
    const f = w.from;
    w.from = w.to;
    w.to = f;
    w.dir = w.dir === 1 ? -1 : 1;
    w.s = w.len - w.s;
    w.next = randomWalkNext(w.to, w.edge!.id, this.rnd);
  }

  // ------------------------------------------------------------------------------------------------ walking

  private step(w: Walker, dt: number) {
    const heroDist = Math.hypot(w.x - this.hx, w.z - this.hz);
    const plan = w.mind.update(this.now, heroDist, WALK_SPEED, true);
    const standing = this.now < w.pauseUntil && plan.state === 'stroll';
    w.wave = plan.wave;
    w.mood = standing ? 'wait' : plan.mood;
    w.speed = standing ? 0 : plan.speed;
    if (plan.away) {
      // run along the road, the way that takes him away from the hero
      const p = pointOnEdge(w.edge!, w.dir === 1 ? w.s / w.len : 1 - w.s / w.len);
      if (w.dir * (p.dx * (w.x - this.hx) + p.dz * (w.z - this.hz)) < 0) this.flip(w);
    }
    w.s += w.speed * dt;
    let guard = 0;
    while (w.s >= w.len && guard++ < 3) {
      const nx = w.next ?? randomWalkNext(w.to, w.edge!.id, this.rnd);
      if (!nx) {
        w.active = false;
        return;
      }
      w.s -= w.len;
      w.edge = nx.edge;
      w.from = w.to;
      w.to = nx.to;
      w.dir = nx.edge.a === w.from ? 1 : -1;
      w.len = edgeLength(nx.edge);
      w.next = randomWalkNext(w.to, nx.edge.id, this.rnd);
      if (plan.state === 'stroll' && this.rnd() < 0.35) w.pauseUntil = this.now + 3 + this.rnd() * 4; // stands a moment at a junction
    }
    if (w.s >= w.len) w.s = w.len - 0.01;
    this.place(w, dt);
    if (plan.faceHero && heroDist > 0.01) {
      w.fx = (this.hx - w.x) / heroDist;
      w.fz = (this.hz - w.z) / heroDist;
    }
  }
}
