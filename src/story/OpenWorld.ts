/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { createCar, CarParts, CarStyle } from './CarModels';
import { Village } from './VillageBuilder';
import { CITY } from './cityConstants';
import { DOWNTOWN_CIRCUIT, Race } from './race';
import { buildRaceDecor, RaceDecor } from './raceTrack';
import { nearestRoad, pointOnEdge } from '../world/roadGraph';

/** GTA-style systems for the free-roam City: wanted stars + police, cash, cash pickups, the Courier Depot delivery job, the Downtown Circuit street race and rain. */

export const CAR_STATS: Record<CarStyle, { max: number; acc: number; label: string }> = {
  sedan: { max: 17, acc: 14, label: 'Sedan' },
  sports: { max: 22, acc: 18, label: 'Sports car' },
  suv: { max: 15, acc: 12, label: 'SUV' },
  pickup: { max: 14, acc: 11, label: 'Pickup' },
};

/** The helicopter: flies by speed (see `beginDrive`): faster = higher, stop = land. */
export const HELI_STATS = { max: 30, acc: 12, label: 'Helicopter' };
export const PLANE_STATS = { max: 46, acc: 14, label: 'Propeller plane' };

export interface WorldUi {
  cash: number;
  stars: number;
  /** True while a police car is close (the stars blink). */
  hot: boolean;
  /** The delivery job line, e.g. "Delivery 54 s · $180", or null. */
  job: string | null;
  /** The street race: the HUD chip and the big centre text (3, 2, 1, GO!, the result), or null. */
  race: { text: string; banner: string | null } | null;
  rain: boolean;
}

export interface WorldHooks {
  toast(text: string): void;
  sfx(name: string, volume?: number): void;
  ui(u: WorldUi): void;
}

type Cop = { parts: CarParts; bar: [THREE.Mesh, THREE.Mesh]; x: number; z: number; h: number; v: number; stuck: number; on: boolean };
type Bill = { mesh: THREE.Mesh; x: number; z: number; value: number; back: number };

const S = CITY.spacing;
const H = CITY.roadHalf;
const G = CITY.grid;
const DEPOT: [number, number] = [-160, 0]; // west of the centre
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class OpenWorld {
  cash = 0;
  stars = 0;
  /** 0..1, how hard it rains right now (the director dims the sky with it). */
  rain = 0;
  readonly race = new Race(DOWNTOWN_CIRCUIT);
  /** Best race time of this session (seconds), or null. */
  bestRace: number | null = null;
  /** Minimap landmarks of the world systems: the Courier Depot (old city only) and the Downtown Circuit (wherever its loop lies on open ground). */
  readonly landmarks: { id: string; label: string; x: number; z: number; icon: string }[];
  /** False on the island (`Village.cityLayout === false`): the old city's corner cash and depot (and its delivery job) do not exist there yet. */
  private readonly cityLayout: boolean;
  /**
   * The Downtown Circuit exists where the whole loop lies on open ground: always in the old city, and on the island (S5), whose Downtown avenues
   * are on the same lines (multiples of 40 m), so the circuit is on real roads there too.
   */
  private readonly raceOk: boolean;

  private t = 0;
  private seed = 12345;
  private readonly cops: Cop[] = [];
  private readonly bills: Bill[] = [];
  private readonly extraGeos: THREE.BufferGeometry[] = [];
  private readonly extraMats: THREE.Material[] = [];
  private readonly root = new THREE.Group();
  private spawnCd = 0;
  private evade = 0;
  private bustT = 0;
  private hits: number[] = [];
  private rammedCd = 0;
  private trafficCd = 0;
  private pendingFine: number | null = null;
  private job: { x: number; z: number; left: number; pay: number; total: number } | null = null;
  private depot: THREE.Group;
  private dest: THREE.Group;
  private raceStart: THREE.Group;
  private raceBeacon: THREE.Group;
  private raceDecor: RaceDecor;
  private readonly rivalCars: CarParts[] = [];
  private quietOn = false;
  private depotCd = 0;
  private uiT = 0;
  private lastUi = '';
  private rainOn = false;
  private rainLeft = 150;
  private rainLines: THREE.LineSegments;
  private rainDrops: Float32Array;

  constructor(private readonly scene: THREE.Scene, private readonly village: Village, private readonly hooks: WorldHooks) {
    scene.add(this.root);
    this.cityLayout = village.cityLayout !== false;
    this.raceOk = this.cityLayout || DOWNTOWN_CIRCUIT.corners.every(([x, z]) => village.blockedAt?.(x, z, 0) === false);
    this.landmarks = [
      ...(this.cityLayout ? [{ id: 'depot', label: 'Courier Depot', x: DEPOT[0], z: DEPOT[1], icon: '\u{1F4E6}' }] : []),
      ...(this.raceOk ? [{ id: 'race', label: DOWNTOWN_CIRCUIT.title, x: DOWNTOWN_CIRCUIT.corners[0][0], z: DOWNTOWN_CIRCUIT.corners[0][1], icon: '\u{1F3C1}' }] : []),
    ];
    // police cars (5 in the pool, shown only while wanted)
    for (let i = 0; i < 5; i++) {
      const parts = createCar(0x1c3f95, 'sedan');
      const mk = (c: number, x: number) => {
        const g = new THREE.BoxGeometry(0.5, 0.22, 0.4);
        const m = new THREE.MeshBasicMaterial({ color: c });
        this.extraGeos.push(g);
        this.extraMats.push(m);
        const mesh = new THREE.Mesh(g, m);
        mesh.position.set(x, 1.72, 0.35);
        parts.group.add(mesh);
        return mesh;
      };
      const stripeG = new THREE.BoxGeometry(1.92, 0.14, 4.3);
      const stripeM = new THREE.MeshBasicMaterial({ color: 0xf4f4f4 });
      this.extraGeos.push(stripeG);
      this.extraMats.push(stripeM);
      const stripe = new THREE.Mesh(stripeG, stripeM);
      stripe.position.y = 0.66;
      parts.group.add(stripe);
      const bar: [THREE.Mesh, THREE.Mesh] = [mk(0xff2020, -0.35), mk(0x2060ff, 0.35)];
      parts.group.visible = false;
      this.root.add(parts.group);
      this.cops.push({ parts, bar, x: 0, z: 0, h: 0, v: 0, stuck: 0, on: false });
    }
    // cash bills on the corner sidewalks
    const billGeo = new THREE.BoxGeometry(0.7, 0.12, 0.36);
    const billMat = new THREE.MeshBasicMaterial({ color: 0x35d06a });
    this.extraGeos.push(billGeo);
    this.extraMats.push(billMat);
    for (let i = -G + 1; i < G; i++) {
      for (let j = -G + 1; j < G; j++) {
        if (!this.cityLayout) break; // (no corner cash on the island yet)
        if ((((i * 7 + j * 13) % 5) + 5) % 5 !== 0) continue;
        const mesh = new THREE.Mesh(billGeo, billMat);
        const x = S * i + H + 1.6;
        const z = S * j + H + 1.6;
        mesh.position.set(x, 1, z);
        this.root.add(mesh);
        this.bills.push({ mesh, x, z, value: (i + j) % 2 === 0 ? 50 : 100, back: 0 });
      }
    }
    // job markers: the depot (orange) and the drop-off (yellow)
    const marker = (color: number, r: number) => {
      const grp = new THREE.Group();
      const beamG = new THREE.BoxGeometry(0.6, 20, 0.6);
      const ringG = new THREE.CylinderGeometry(r, r, 0.12, 24, 1, true);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
      this.extraGeos.push(beamG, ringG);
      this.extraMats.push(mat);
      const beam = new THREE.Mesh(beamG, mat);
      beam.position.y = 10;
      const ring = new THREE.Mesh(ringG, mat);
      ring.position.y = 0.2;
      grp.add(beam, ring);
      this.root.add(grp);
      return grp;
    };
    this.depot = marker(0xff8a2a, 4);
    this.depot.position.set(DEPOT[0], 0, DEPOT[1]);
    this.dest = marker(0xfacc15, 5);
    this.dest.visible = false;
    // the street race: decor on the avenues, the start ring (red), the beacon at the next gate (green) and the rival cars
    this.raceDecor = buildRaceDecor(this.race);
    this.root.add(this.raceDecor.group);
    this.raceStart = marker(0xff3b3b, DOWNTOWN_CIRCUIT.ring);
    this.raceStart.position.set(this.race.start.x, 0, this.race.start.z);
    this.raceBeacon = marker(0x35e08a, DOWNTOWN_CIRCUIT.ring);
    this.raceBeacon.visible = false;
    if (!this.cityLayout) this.depot.visible = false;
    if (!this.raceOk) {
      this.raceStart.visible = false;
      this.raceDecor.group.visible = false;
    }
    for (const r of DOWNTOWN_CIRCUIT.rivals) {
      const parts = createCar(r.color, r.style);
      parts.group.visible = false;
      this.root.add(parts.group);
      this.rivalCars.push(parts);
    }
    // rain: 360 streaks in a box around the hero
    this.rainDrops = new Float32Array(360 * 3);
    for (let i = 0; i < 360; i++) {
      this.rainDrops[i * 3] = (this.rand() - 0.5) * 40;
      this.rainDrops[i * 3 + 1] = this.rand() * 25;
      this.rainDrops[i * 3 + 2] = (this.rand() - 0.5) * 40;
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(360 * 6), 3));
    const rm = new THREE.LineBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.55 });
    this.extraGeos.push(rg);
    this.extraMats.push(rm);
    this.rainLines = new THREE.LineSegments(rg, rm);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.root.add(this.rainLines);
  }

  private rand() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  get copCount() {
    return this.cops.filter((c) => c.on).length;
  }

  /** Positions of the active police cars (tests, minimap). */
  policeAt() {
    return this.cops.filter((c) => c.on).map((c) => ({ x: c.x, z: c.z }));
  }

  /** The drop-off of the running delivery job (shown on the minimap), or an empty list. */
  goals() {
    const out: { x: number; z: number; done: boolean; current: boolean; label: string }[] = [];
    if (this.job) out.push({ x: this.job.x, z: this.job.z, done: false, current: true, label: 'Delivery drop-off' });
    const g = this.race.nextGate();
    if (g) out.push({ x: g.x, z: g.z, done: false, current: true, label: 'Checkpoint' });
    return out;
  }

  /** Raises the wanted level to at least `level` (max 5). */
  crime(level: number) {
    const n = Math.min(5, Math.max(this.stars, level));
    if (n > this.stars) {
      this.stars = n;
      this.hooks.toast('WANTED ' + '★'.repeat(n));
    }
    this.evade = 0;
  }

  /** Pays `n` dollars; false (and nothing is taken) when the cash is not enough. Used by the places (Hospital, Police Station, Clothing Store). */
  spend(n: number): boolean {
    if (n > this.cash) return false;
    this.cash -= n;
    return true;
  }

  /** The Police Station: the wanted stars and the police cars are gone. */
  clearWanted() {
    this.stars = 0;
    this.evade = 0;
    this.bustT = 0;
    this.clearPolice();
  }

  /** Index of the nearest live traffic car within `r` metres (or -1). */
  nearTraffic(x: number, z: number, r: number) {
    const list = this.village.traffic?.() ?? [];
    let best = -1;
    let bd = r;
    list.forEach((c, i) => {
      if (!c.live) return;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  /** Carjack: takes the traffic car `i` out of traffic and returns its data (null if it is gone). */
  jack(i: number) {
    const c = this.village.traffic?.()[i];
    if (!c || !c.live) return null;
    this.village.jackCar?.(i);
    this.crime(1);
    return c;
  }

  /** Sword hit on foot: a pedestrian in front of the hero goes down. */
  melee(x: number, z: number, yaw: number) {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const list = this.village.peds?.() ?? [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p.live) continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const d = Math.hypot(dx, dz);
      if (d < 2.4 && (dx * fx + dz * fz) / Math.max(d, 1e-4) > 0.2) {
        this.pedDown(i, 'You hit a pedestrian');
        return;
      }
    }
  }

  private pedDown(i: number, text: string) {
    this.village.hitPed?.(i);
    this.hooks.sfx('hit_sound', 0.7);
    this.hits = this.hits.filter((h) => this.t - h < 20);
    this.hits.push(this.t);
    this.crime(Math.min(3, 1 + Math.floor((this.hits.length - 1) / 2)));
    this.cash += 20;
    this.hooks.toast(text + ' (+$20)');
  }

  peekBusted() {
    return this.pendingFine !== null;
  }

  /** Set after the police caught the hero: the fine that was paid (the director sends the hero to the station), once. */
  takeBusted(): number | null {
    const f = this.pendingFine;
    this.pendingFine = null;
    return f;
  }

  /** `car` = the driven car's speed (m/s), or null on foot. */
  update(dt: number, hero: { x: number; z: number }, car: number | null, airborne = false) {
    this.t += dt;
    this.rammedCd -= dt;
    this.trafficCd -= dt;
    this.depotCd -= dt;
    this.updateBills(dt, hero);
    if (!airborne) this.updatePeds(hero, car);
    this.updatePolice(dt, hero, airborne ? 99 : car);
    if (this.raceOk) this.updateRace(dt, hero, car !== null && !airborne);
    if (this.cityLayout) this.updateJob(dt, hero);
    this.updateRain(dt, hero);
    this.uiT -= dt;
    if (this.uiT <= 0) {
      this.uiT = 0.2;
      this.emit();
    }
  }

  private updateBills(dt: number, hero: { x: number; z: number }) {
    for (const b of this.bills) {
      if (b.back > 0) {
        b.back -= dt;
        b.mesh.visible = b.back <= 0;
        continue;
      }
      b.mesh.rotation.y = this.t * 2;
      b.mesh.position.y = 1 + Math.sin(this.t * 3 + b.x) * 0.15;
      if (Math.hypot(hero.x - b.x, hero.z - b.z) < 1.9) {
        this.cash += b.value;
        b.back = 90;
        b.mesh.visible = false;
        this.hooks.sfx('purchase', 0.35);
        this.hooks.toast('+$' + b.value);
      }
    }
  }

  private updatePeds(hero: { x: number; z: number }, car: number | null) {
    if (car === null || car < 4) return;
    const list = this.village.peds?.() ?? [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.live && Math.hypot(p.x - hero.x, p.z - hero.z) < 1.8) this.pedDown(i, 'You ran over a pedestrian');
    }
    if (car > 9 && this.trafficCd <= 0) {
      for (const c of this.village.traffic?.() ?? []) {
        if (c.live && Math.hypot(c.x - hero.x, c.z - hero.z) < 3) {
          this.trafficCd = 4;
          this.crime(1);
          break;
        }
      }
    }
  }

  private spawnCop(c: Cop, hero: { x: number; z: number }) {
    const a = this.rand() * Math.PI * 2;
    let x = hero.x + Math.cos(a) * 75;
    let z = hero.z + Math.sin(a) * 75;
    const b = this.village.bounds - 10;
    x = Math.max(-b, Math.min(b, x));
    z = Math.max(-b, Math.min(b, z));
    if (this.cityLayout) {
      const rx = Math.round(x / S) * S;
      const rz = Math.round(z / S) * S;
      if (Math.abs(x - rx) < Math.abs(z - rz)) x = rx;
      else z = rz;
    } else {
      // the island: the police start on the nearest road of the road graph (never in the sea)
      const r = nearestRoad(x, z);
      const p = pointOnEdge(r.edge, r.t);
      x = p.x;
      z = p.z;
    }
    c.x = x;
    c.z = z;
    c.h = Math.atan2(-(hero.x - x), -(hero.z - z));
    c.v = 0;
    c.stuck = 0;
    c.on = true;
    c.parts.group.visible = true;
  }

  private updatePolice(dt: number, hero: { x: number; z: number }, car: number | null) {
    const need = this.stars;
    this.spawnCd -= dt;
    if (this.copCount < need && this.spawnCd <= 0) {
      const c = this.cops.find((q) => !q.on);
      if (c) this.spawnCop(c, hero);
      this.spawnCd = 2.5;
    }
    let nearest = Infinity;
    for (const c of this.cops) {
      if (!c.on) continue;
      const dx = hero.x - c.x;
      const dz = hero.z - c.z;
      const d = Math.hypot(dx, dz);
      nearest = Math.min(nearest, d);
      c.h += Math.max(-2.6 * dt, Math.min(2.6 * dt, angleDiff(Math.atan2(-dx, -dz), c.h)));
      const maxV = 9 + 2.6 * this.stars;
      const want = d < 4 ? 0 : Math.min(maxV, 3 + d * 0.9);
      c.v += Math.max(-16 * dt, Math.min(12 * dt, want - c.v));
      const px = c.x;
      const pz = c.z;
      c.x += -Math.sin(c.h) * c.v * dt;
      c.z += -Math.cos(c.h) * c.v * dt;
      for (const w of this.village.colliders) {
        if (w.top !== undefined) continue;
        const nx = Math.max(w.minX, Math.min(c.x, w.maxX));
        const nz = Math.max(w.minZ, Math.min(c.z, w.maxZ));
        const ddx = c.x - nx;
        const ddz = c.z - nz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < 1.96 && d2 > 1e-8) {
          const dd = Math.sqrt(d2);
          c.x = nx + (ddx / dd) * 1.4;
          c.z = nz + (ddz / dd) * 1.4;
        }
      }
      // the island: a police car does not drive into the sea or the river (it stops, and is soon put back on a road)
      if (this.village.blockedAt?.(c.x, c.z, 0)) {
        c.x = px;
        c.z = pz;
        c.v *= 0.3;
      }
      c.stuck = Math.hypot(c.x - px, c.z - pz) < 0.3 * c.v * dt && c.v > 4 ? c.stuck + dt : Math.max(0, c.stuck - dt);
      if (c.stuck > 1.6 || d > 150) this.spawnCop(c, hero);
      c.parts.group.position.set(c.x, 0, c.z);
      c.parts.group.rotation.y = c.h;
      const blink = Math.floor(this.t * 6) % 2 === 0;
      c.bar[0].visible = blink;
      c.bar[1].visible = !blink;
      if (car !== null && car > 6 && d < 3.3 && this.rammedCd <= 0) {
        this.rammedCd = 3;
        this.crime(this.stars + 1);
      }
    }
    // escape: out of sight for a while -> one star less
    if (this.stars > 0) {
      if (nearest > 50) {
        this.evade += dt;
        if (this.evade > 10) {
          this.evade = 0;
          this.stars--;
          this.hooks.toast(this.stars > 0 ? 'Wanted level down: ' + '★'.repeat(this.stars) : 'You lost the police.');
          if (this.stars === 0) this.clearPolice();
        }
      } else this.evade = 0;
      // caught: a cop on top of a slow hero
      const slow = car === null || car < 4;
      if (nearest < 3.4 && slow) {
        this.bustT += dt;
        if (this.bustT > 1.3) {
          const fine = Math.min(this.cash, 100 + 50 * this.stars);
          this.cash -= fine;
          this.pendingFine = fine;
          this.stars = 0;
          this.bustT = 0;
          this.clearPolice();
          this.hooks.toast('BUSTED! Fine $' + fine);
        }
      } else this.bustT = Math.max(0, this.bustT - dt);
    }
  }

  private clearPolice() {
    for (const c of this.cops) {
      c.on = false;
      c.parts.group.visible = false;
    }
  }

  private updateJob(dt: number, hero: { x: number; z: number }) {
    const j = this.job;
    this.depot.visible = !j;
    this.dest.visible = !!j;
    if (!j) {
      if (this.depotCd <= 0 && Math.hypot(hero.x - DEPOT[0], hero.z - DEPOT[1]) < 4.5) {
        let x = 0;
        let z = 0;
        let d = 0;
        for (let n = 0; n < 40 && (d < 100 || d > 240); n++) {
          x = S * (Math.floor(this.rand() * (2 * G - 1)) - (G - 1));
          z = S * (Math.floor(this.rand() * (2 * G - 1)) - (G - 1));
          d = Math.hypot(x - DEPOT[0], z - DEPOT[1]);
        }
        const total = d / 6 + 25;
        this.job = { x, z, left: total, total, pay: Math.round(40 + d * 0.8) };
        this.dest.position.set(x, 0, z);
        this.hooks.toast('Delivery: reach the yellow marker in ' + Math.round(total) + ' s for $' + this.job.pay);
      }
      return;
    }
    j.left -= dt;
    this.dest.position.y = Math.sin(this.t * 2.2) * 0.15;
    if (Math.hypot(hero.x - j.x, hero.z - j.z) < 5.5) {
      const pay = Math.round(j.pay * (j.left > j.total * 0.5 ? 1.5 : 1));
      this.cash += pay;
      this.hooks.sfx('mission-complete', 0.7);
      this.hooks.toast('Delivered! +$' + pay);
      this.job = null;
      this.depotCd = 4;
    } else if (j.left <= 0) {
      this.hooks.toast("Time's up. The delivery failed.");
      this.job = null;
      this.depotCd = 4;
    }
  }

  /** The Downtown Circuit: the start ring, the countdown, the gates, the rivals, the prize (race.ts has the rules). */
  private updateRace(dt: number, hero: { x: number; z: number }, inCar: boolean) {
    const race = this.race;
    const events = race.update(dt, hero, inCar);
    // busted during the race = the race is off
    if (race.active && this.pendingFine !== null) events.push(...race.abort('busted'));
    for (const e of events) {
      switch (e.type) {
        case 'needcar':
          this.hooks.toast('Take a car to start the race.');
          break;
        case 'start':
          this.hooks.toast(e.text);
          break;
        case 'count':
          this.hooks.sfx('hit_sound', 0.3);
          break;
        case 'go':
          this.hooks.sfx('hit_sound', 0.5);
          break;
        case 'gate':
          this.hooks.sfx('purchase', 0.25);
          break;
        case 'lap':
          this.hooks.toast('Lap ' + e.lap + '/' + race.def.laps + ' · last lap ' + Math.round(e.lapTime) + ' s');
          break;
        case 'finish':
          this.cash += e.prize;
          if (e.prize > 0 && (this.bestRace === null || e.time < this.bestRace)) this.bestRace = e.time;
          this.hooks.sfx(e.prize > 0 ? 'mission-complete' : 'hit_sound', 0.7);
          this.hooks.toast(e.text);
          break;
        case 'fail':
          this.hooks.toast(e.text);
          break;
      }
    }
    // the traffic stays off the circuit while the race runs
    if (race.active !== this.quietOn) {
      this.quietOn = race.active;
      const xs = race.def.corners.map((c) => c[0]);
      const zs = race.def.corners.map((c) => c[1]);
      const pad = CITY.roadHalf + 8;
      this.village.setQuietZone?.(race.active ? [Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad] : null);
    }
    // the markers and the rival cars
    this.raceStart.visible = race.phase === 'idle';
    const next = race.nextGate();
    this.raceBeacon.visible = !!next;
    if (next) this.raceBeacon.position.set(next.x, Math.sin(this.t * 2.2) * 0.15, next.z);
    const show = race.phase !== 'idle';
    const poses = race.rivalPoses();
    this.rivalCars.forEach((c, i) => {
      c.group.visible = show;
      if (show) {
        c.group.position.set(poses[i].x, 0, poses[i].z);
        c.group.rotation.y = poses[i].h;
      }
    });
  }

  private updateRain(dt: number, hero: { x: number; z: number }) {
    this.rainLeft -= dt;
    if (this.rainLeft <= 0) {
      this.rainOn = !this.rainOn;
      this.rainLeft = this.rainOn ? 60 + this.rand() * 60 : 120 + this.rand() * 120;
    }
    this.rain += Math.max(-dt * 0.3, Math.min(dt * 0.3, (this.rainOn ? 1 : 0) - this.rain));
    const show = this.rain > 0.02;
    this.rainLines.visible = show;
    if (!show) return;
    const pos = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const d = this.rainDrops;
    for (let i = 0; i < 360; i++) {
      d[i * 3 + 1] -= 22 * dt;
      if (d[i * 3 + 1] < 0) d[i * 3 + 1] += 25;
      const x = hero.x + d[i * 3];
      const y = d[i * 3 + 1];
      const z = hero.z + d[i * 3 + 2];
      pos.setXYZ(i * 2, x, y, z);
      pos.setXYZ(i * 2 + 1, x - 0.05, y + 0.7, z);
    }
    pos.needsUpdate = true;
    (this.rainLines.material as THREE.LineBasicMaterial).opacity = 0.55 * this.rain;
  }

  private emit() {
    const job = this.job ? `Delivery ${Math.max(0, Math.ceil(this.job.left))} s · $${this.job.pay}` : null;
    const hot = this.cops.some((c) => c.on && Math.hypot(c.x - this.lastX, c.z - this.lastZ) < 45);
    const ri = this.race.info();
    const u: WorldUi = { cash: this.cash, stars: this.stars, hot, job, race: ri.text ? { text: ri.text, banner: ri.banner } : null, rain: this.rain > 0.3 };
    const key = JSON.stringify(u);
    if (key === this.lastUi) return;
    this.lastUi = key;
    this.hooks.ui(u);
  }
  private lastX = 0;
  private lastZ = 0;
  /** Called by the director each frame so the HUD knows where the hero is (for the blinking stars). */
  track(x: number, z: number) {
    this.lastX = x;
    this.lastZ = z;
  }

  dispose() {
    this.scene.remove(this.root);
    this.cops.forEach((c) => {
      c.parts.geometries.forEach((g) => g.dispose());
      c.parts.materials.forEach((m) => m.dispose());
    });
    this.rivalCars.forEach((c) => {
      c.geometries.forEach((g) => g.dispose());
      c.materials.forEach((m) => m.dispose());
    });
    this.raceDecor.geometries.forEach((g) => g.dispose());
    this.raceDecor.materials.forEach((m) => m.dispose());
    this.village.setQuietZone?.(null);
    this.extraGeos.forEach((g) => g.dispose());
    this.extraMats.forEach((m) => m.dispose());
  }
}
