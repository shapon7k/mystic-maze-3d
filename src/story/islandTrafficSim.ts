/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type RoadClass, type RoadEdge } from '../world/worldPlan';
import { cellOf, edgeLength, pointOnEdge, randomWalkNext, roadsInCell } from '../world/roadGraph';
import type { CarStyle } from './CarModels';

/**
 * TRAFFIC ON THE ISLAND'S ROAD GRAPH (session S5 of Docs/city-map-plan.md). Pure logic, no three.js (IslandTraffic.ts draws it).
 *
 * The old city's cars follow "the nearest avenue" of a square grid. Here every car lives on an EDGE of the road graph: it drives along the edge
 * (`s` metres from the node it entered by), and at the end node it takes the next edge by a random walk (`randomWalkNext`: no U-turn unless the
 * road ends; wider roads are chosen more often). So a car is always on a road, in its lane on the right-hand side, and never in the sea (the graph
 * keeps 14 m from the coast, and a bridge is a road like any other).
 *
 * A pool of `TRAFFIC_COUNT` cars follows the hero: a car that is more than DESPAWN metres away is put on a random edge 70 to 170 m from him.
 * The braking rules are those of the old city: stop for the hero and for a car ahead in the same lane, give way at a crossing (the car that would
 * arrive later waits), slow down for a sharp turn, and after 5 s of waiting go on anyway (so a crossing never locks up for ever).
 */

export const TRAFFIC_COUNT = 14;
/** Distance of the car from the centre line of the road (metres), right-hand traffic. */
export const LANE: Record<RoadClass, number> = { avenue: 2.5, highway: 3.5, street: 2, service: 1.5 };
/** Cruising speed range (m/s) per road class. */
const SPEED: Record<RoadClass, [number, number]> = { avenue: [7, 12], highway: [11, 16], street: [5, 9], service: [4, 6] };
export const SPAWN_MIN = 70;
export const SPAWN_MAX = 170;
export const DESPAWN = 230;
/** Seconds a carjacked car stays out of traffic. */
export const JACK_TIME = 40;
const COLORS = [0xd33a3a, 0x3a7ad3, 0xe0b53a, 0xf2f2f2, 0x2e9e5b, 0x7a4fd3, 0x222222, 0xe07a2a];
const STYLES: CarStyle[] = ['sedan', 'suv', 'sports', 'pickup'];

export interface SimCar {
  id: number;
  color: number;
  style: CarStyle;
  /** False = out of the world (waiting for a place near the hero). */
  active: boolean;
  edge: RoadEdge | null;
  /** The node the car entered the edge by, and the node it drives to. */
  from: number;
  to: number;
  /** +1 = from the edge's node a to b, -1 = from b to a. */
  dir: 1 | -1;
  /** Metres driven on this edge, and the edge's length. */
  s: number;
  len: number;
  /** The edge it takes at the end node (chosen early, so it can slow down for a turn) and how sharp: 0 straight on .. 2 U-turn. */
  next: { edge: RoadEdge; to: number } | null;
  turn: number;
  /** 0..1, the car's own pace within the speed range of the road class. */
  base: number;
  cruise: number;
  /** 0..1 share of the cruising speed (braking eases it). */
  ease: number;
  waited: number;
  x: number;
  z: number;
  /** Heading in the scene's convention: forward = (-sin h, -cos h). */
  h: number;
  /** Where it is across the lane (smoothed, so a turn at a junction is a curve and not a jump). */
  ox: number;
  oz: number;
  placed: boolean;
  /** Time (seconds) until which the car is out of traffic (carjacked). */
  takenUntil: number;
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
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class TrafficSim {
  readonly cars: SimCar[] = [];
  /** The time of the last `update` (seconds). */
  now = 0;
  private last = Number.NaN;
  private hx = 0;
  private hz = 0;
  /** [minX, minZ, maxX, maxZ]: no traffic here (the street race). */
  private quiet: [number, number, number, number] | null = null;
  private cand: RoadEdge[] = [];
  private candT = 0;
  private readonly rnd: () => number;

  constructor(opts: { count?: number; seed?: number } = {}) {
    this.rnd = mulberry32((opts.seed ?? 4242) * 31 + 7);
    const n = opts.count ?? TRAFFIC_COUNT;
    for (let i = 0; i < n; i++) {
      this.cars.push({
        id: i, color: COLORS[i % COLORS.length], style: STYLES[i % STYLES.length], active: false, edge: null, from: 0, to: 0, dir: 1, s: 0, len: 1,
        next: null, turn: 0, base: this.rnd(), cruise: 8, ease: 1, waited: 0, x: 1e6, z: 1e6, h: 0, ox: 0, oz: 0, placed: false, takenUntil: 0,
      });
    }
  }

  /** Where the hero is (traffic is kept around him). */
  focus(x: number, z: number) {
    this.hx = x;
    this.hz = z;
  }

  setQuiet(rect: [number, number, number, number] | null) {
    this.quiet = rect;
  }

  inQuiet(x: number, z: number) {
    const q = this.quiet;
    return !!q && x >= q[0] && x <= q[2] && z >= q[1] && z <= q[3];
  }

  /** A car that drives and counts (not taken, not in the quiet zone). */
  isLive(c: SimCar) {
    return c.active && this.now >= c.takenUntil && !this.inQuiet(c.x, c.z);
  }

  /** The car `i` is carjacked: it leaves traffic for JACK_TIME seconds. */
  jack(i: number) {
    const c = this.cars[i];
    if (c) c.takenUntil = this.now + JACK_TIME;
  }

  update(t: number) {
    const dt = Number.isNaN(this.last) ? 0 : clamp(t - this.last, 0, 0.1);
    this.last = t;
    this.now = t;
    this.candT -= dt;
    if (this.candT <= 0 || this.cand.length === 0) {
      this.candT = 0.5;
      this.refresh();
    }
    let spawned = 0;
    for (const c of this.cars) {
      if (c.active && Math.hypot(c.x - this.hx, c.z - this.hz) > DESPAWN) c.active = false;
      if (!c.active && spawned < 4 && this.respawn(c)) spawned++;
    }
    for (const c of this.cars) if (c.active) this.advance(c, dt);
    for (const c of this.cars) if (c.active) this.brake(c, dt);
  }

  // ------------------------------------------------------------------------------------------------ spawning

  /** The roads around the hero (not the 6 m service roads), refreshed twice a second. */
  private refresh() {
    const set = new Map<number, RoadEdge>();
    const cx = cellOf(this.hx);
    const cz = cellOf(this.hz);
    for (let i = cx - 4; i <= cx + 4; i++) {
      for (let j = cz - 4; j <= cz + 4; j++) {
        for (const e of roadsInCell(i, j)) if (e.cls !== 'service') set.set(e.id, e);
      }
    }
    this.cand = [...set.values()];
  }

  private respawn(c: SimCar): boolean {
    if (this.cand.length === 0) return false;
    for (let tries = 0; tries < 10; tries++) {
      const e = this.cand[Math.floor(this.rnd() * this.cand.length)];
      const tt = this.rnd();
      const p = pointOnEdge(e, tt);
      const d = Math.hypot(p.x - this.hx, p.z - this.hz);
      if (d < SPAWN_MIN || d > SPAWN_MAX) continue;
      if (this.cars.some((o) => o !== c && o.active && Math.hypot(o.x - p.x, o.z - p.z) < 14)) continue;
      const dir: 1 | -1 = this.rnd() < 0.5 ? 1 : -1;
      c.edge = e;
      c.dir = dir;
      c.len = edgeLength(e);
      c.s = (dir === 1 ? tt : 1 - tt) * c.len;
      c.from = dir === 1 ? e.a : e.b;
      c.to = dir === 1 ? e.b : e.a;
      c.ease = 1;
      c.waited = 0;
      c.placed = false;
      c.takenUntil = 0;
      c.base = this.rnd();
      this.setSpeed(c);
      this.chooseNext(c);
      c.active = true;
      this.place(c, 0);
      return true;
    }
    return false;
  }

  private setSpeed(c: SimCar) {
    const r = SPEED[c.edge!.cls];
    c.cruise = r[0] + c.base * (r[1] - r[0]);
  }

  /** Decides now where the car goes at the end of its edge, and how sharp that turn is (to slow down for it). */
  private chooseNext(c: SimCar) {
    const e = c.edge!;
    c.next = randomWalkNext(c.to, e.id, this.rnd);
    c.turn = 0;
    if (!c.next) return;
    const pe = pointOnEdge(e, c.dir === 1 ? 1 : 0);
    const ex = c.dir * pe.dx;
    const ez = c.dir * pe.dz;
    const ne = c.next.edge;
    const forward = ne.a === c.to;
    const ps = pointOnEdge(ne, forward ? 0 : 1);
    const sg = forward ? 1 : -1;
    c.turn = clamp(1 - (ex * sg * ps.dx + ez * sg * ps.dz), 0, 2);
  }

  // ------------------------------------------------------------------------------------------------ driving

  private advance(c: SimCar, dt: number) {
    c.s += c.cruise * c.ease * dt;
    let guard = 0;
    while (c.s >= c.len && guard++ < 4) {
      const nx = c.next ?? randomWalkNext(c.to, c.edge!.id, this.rnd);
      if (!nx) {
        c.active = false;
        return;
      }
      c.s -= c.len;
      c.edge = nx.edge;
      c.from = c.to;
      c.to = nx.to;
      c.dir = nx.edge.a === c.from ? 1 : -1;
      c.len = edgeLength(nx.edge);
      this.setSpeed(c);
      this.chooseNext(c);
    }
    if (c.s >= c.len) c.s = c.len - 0.01;
    this.place(c, dt);
  }

  /** Puts the car on its edge: the point on the centre line, the lane offset (smoothed) and the heading (turning at most 3.5 rad/s). */
  private place(c: SimCar, dt: number) {
    const e = c.edge!;
    const t = c.dir === 1 ? c.s / c.len : 1 - c.s / c.len;
    const p = pointOnEdge(e, t);
    const tx = c.dir * p.dx;
    const tz = c.dir * p.dz;
    const lane = LANE[e.cls];
    const ox = lane * -tz;
    const oz = lane * tx;
    const ht = Math.atan2(-tx, -tz);
    if (!c.placed) {
      c.ox = ox;
      c.oz = oz;
      c.h = ht;
      c.placed = true;
    } else {
      const k = 1 - Math.exp(-6 * dt);
      c.ox += (ox - c.ox) * k;
      c.oz += (oz - c.oz) * k;
      c.h += clamp(angleDiff(ht, c.h), -3.5 * dt, 3.5 * dt);
    }
    c.x = p.x + c.ox;
    c.z = p.z + c.oz;
  }

  /** The speed share for this frame: the hero or a car ahead, a crossing, a sharp turn. */
  private brake(c: SimCar, dt: number) {
    let want = 1;
    if (this.isLive(c)) {
      const fx = -Math.sin(c.h);
      const fz = -Math.cos(c.h);
      const rx = this.hx - c.x;
      const rz = this.hz - c.z;
      const ahead = rx * fx + rz * fz;
      const lat = Math.abs(-rx * fz + rz * fx);
      if (ahead > 0 && ahead < 16 && lat < 2) want = clamp01((ahead - 5.5) / 9);
      for (const m of this.cars) {
        if (m === c || !m.active || !this.isLive(m)) continue;
        const dx = m.x - c.x;
        const dz = m.z - c.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 3.2 && c.id > m.id) c.s = Math.max(0, c.s - Math.min(1, (3.6 - dist) * 0.6)); // never sit inside each other
        if (c.waited >= 5) continue;
        const mfx = -Math.sin(m.h);
        const mfz = -Math.cos(m.h);
        const dot = fx * mfx + fz * mfz;
        if (dot > 0.7) {
          const a = dx * fx + dz * fz;
          const l = Math.abs(-dx * fz + dz * fx);
          if (a > 0 && a < 14 && l < 2.2) want = Math.min(want, clamp01((a - 5.2) / 8.8));
        } else if (Math.abs(dot) < 0.3) {
          const a = dx * fx + dz * fz; // how far ahead of me the crossing car is, along my way
          const b = -(dx * mfx + dz * mfz); // how far it is from me, along its way
          if (a > -3 && b > -3 && a < 25 && b < 25) {
            const tn = Math.max(0, a) / c.cruise;
            const tm = Math.max(0, b) / m.cruise;
            if (Math.abs(tn - tm) < 1.2 && (tn > tm || (tn === tm && c.id > m.id))) want = Math.min(want, clamp01((a - 6) / 10));
          }
        }
      }
      if (c.len - c.s < 14) want = Math.min(want, 1 - 0.55 * Math.min(1, c.turn));
    }
    c.ease += clamp(want - c.ease, -4 * dt, 1.2 * dt);
    c.waited = c.ease < 0.05 ? c.waited + dt : Math.max(0, c.waited - 2 * dt);
  }
}
