/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, AabbCollider, Village } from './VillageBuilder';
import { createCar, CAR_STYLES } from './CarModels';

/**
 * SUNNY PARK: an open-world park (300 m square, flat, walk anywhere) with a full-size football STADIUM (90 x 58 m pitch,
 * four stands with fans, roofs, floodlights, two gates), a PLAYGROUND (swings, slide, seesaws, merry-go-round, spring riders,
 * sandbox, jungle gym), a pond, a cafe, a car park (the 4 blocky car styles of CarModels.ts), a fountain plaza and some houses.
 * All static geometry is merged into 2 meshes; only the moving parts (swings, kids, players, ball...) are separate.
 * Layout constants are exported for the tests and for whatever places the hero (start (0, 18), facing north to the stadium).
 */
export const PARK = { bounds: 150 } as const;
/** Pitch centre and half-size (long side along X). Stands start 6 m outside the pitch. */
export const PITCH = { x: 0, z: -70, hx: 45, hz: 29 } as const;
export const PLAY = { x0: 30, x1: 80, z0: 25, z1: 65 } as const;
export const POND = { x0: -110, x1: -62, z0: 20, z1: 70 } as const;
export const LOT = { x0: -110, x1: -68, z0: -100, z1: -55 } as const;
export const PLAZA = { x0: -11, x1: 11, z0: 25, z1: 47 } as const;
export const CAFE = { x: -24, z: 28, w: 8, d: 6 } as const;

const TIERS = 9;
const RISE = 0.7;
const DEPTH = 1;
const STAND_D = TIERS * DEPTH;

function paint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = ng.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  ng.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  ng.deleteAttribute('uv');
  return ng;
}

type Fig = { g: THREE.Group; legs: THREE.Group[] };
type Mover = Fig & { f: (t: number) => [number, number] };

export function buildStadium(): Village {
  const group = new THREE.Group();
  group.name = 'SunnyPark';
  const r = rng(2026);
  const colliders: AabbCollider[] = [];
  const lit: THREE.BufferGeometry[] = [];
  const unlit: THREE.BufferGeometry[] = [];
  const disposables: { dispose(): void }[] = [];
  const anims: ((t: number) => void)[] = [];
  const movers: Mover[] = [];
  const carParts: ReturnType<typeof createCar>[] = [];

  const mats = new Map<number, THREE.MeshStandardMaterial>();
  const mat = (c: number) => {
    let m = mats.get(c);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
      mats.set(c, m);
    }
    return m;
  };
  /** Box into the lit (or unlit) merged mesh; optional tilt rx and yaw ry around its own centre. */
  const part = (into: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number, c: number, ry = 0, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    into.push(paint(g, c));
  };
  const b = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, ry = 0, rx = 0) => part(lit, w, h, d, x, y, z, c, ry, rx);
  const glow = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => part(unlit, w, h, d, x, y, z, c);
  const flat = (x0: number, z0: number, x1: number, z1: number, top: number, c: number, th = 0.04) => b(x1 - x0, th, z1 - z0, (x0 + x1) / 2, top - th / 2, (z0 + z1) / 2, c);
  const col = (minX: number, maxX: number, minZ: number, maxZ: number) => colliders.push({ minX, maxX, minZ, maxZ });
  const colAt = (x: number, z: number, hx: number, hz = hx) => col(x - hx, x + hx, z - hz, z + hz);
  /** Own mesh (animated part). */
  const mesh = (geo: THREE.BufferGeometry, c: number) => {
    disposables.push(geo);
    return new THREE.Mesh(geo, mat(c));
  };
  const bx = (w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0) => {
    const m = mesh(new THREE.BoxGeometry(w, h, d), c);
    m.position.set(x, y, z);
    return m;
  };

  // ---------------------------------------------------------------- ground, paths, plaza, border
  const B = PARK.bounds;
  {
    const g = new THREE.PlaneGeometry(1400, 1400);
    g.rotateX(-Math.PI / 2);
    lit.push(paint(g, 0x5aa845));
    const hedge = (x0: number, z0: number, x1: number, z1: number) => {
      b(x1 - x0, 4, z1 - z0, (x0 + x1) / 2, 2, (z0 + z1) / 2, 0x3f7a3a);
      col(x0, x1, z0, z1);
    };
    hedge(-B - 3, -B - 3, B + 3, -B);
    hedge(-B - 3, B, B + 3, B + 3);
    hedge(-B - 3, -B, -B, B);
    hedge(B, -B, B + 3, B);
  }
  const PATH = 0xcfc6b0;
  flat(-3, PITCH.z + 44, 3, 100, 0.04, PATH); // main avenue: stadium south gate -> plaza -> south
  flat(PLAZA.x1, 43, PLAY.x0, 47, 0.04, PATH); // to the playground gate
  flat(POND.x1, 34, PLAZA.x0, 38, 0.04, PATH); // to the pond and the cafe
  flat(PLAZA.x0, PLAZA.z0, PLAZA.x1, PLAZA.z1, 0.06, 0xd9d2c0, 0.06);
  for (let i = -5; i <= 5; i++) {
    flat(i * 2 - 0.05, PLAZA.z0, i * 2 + 0.05, PLAZA.z1, 0.07, 0xc4bca8, 0.02);
  }
  // fountain
  {
    const fx = 0;
    const fz = 36;
    b(6, 0.6, 0.4, fx, 0.3, fz - 2.8, 0xbfc3c8);
    b(6, 0.6, 0.4, fx, 0.3, fz + 2.8, 0xbfc3c8);
    b(0.4, 0.6, 5.2, fx - 2.8, 0.3, fz, 0xbfc3c8);
    b(0.4, 0.6, 5.2, fx + 2.8, 0.3, fz, 0xbfc3c8);
    b(5.2, 0.1, 5.2, fx, 0.3, fz, 0x4aa8ff);
    b(0.9, 2.2, 0.9, fx, 1.1, fz, 0xd8d8d8);
    b(2.2, 0.3, 2.2, fx, 2.3, fz, 0xd8d8d8);
    colAt(fx, fz, 3.2);
    const jet = bx(0.3, 2, 0.3, 0x9fd4ff, fx, 3.3, fz);
    group.add(jet);
    anims.push((t) => {
      jet.scale.y = 0.55 + 0.45 * Math.sin(t * 4);
      jet.position.y = 2.45 + jet.scale.y;
    });
  }

  // ---------------------------------------------------------------- stadium
  const SX = PITCH.x;
  const SZ = PITCH.z;
  const crowd = [0xd33a3a, 0xf2f2f2, 0x2f6fe0, 0xe8c030, 0x2e9e5b, 0x222831];
  const seatCols = [0xd33a3a, 0xf2f2f2, 0x2f6fe0];
  const skins = [0xf0c8a0, 0xc68642, 0x8d5524, 0xe0ac69];
  const stand = (side: 'S' | 'N' | 'E' | 'W', gap: boolean) => {
    const long = side === 'S' || side === 'N';
    const start = long ? PITCH.hz + 6 : PITCH.hx + 6;
    const L = long ? PITCH.hx + 6 : PITCH.hz + 15;
    const sgn = side === 'S' || side === 'E' ? 1 : -1;
    const spans: [number, number][] = gap ? [[-L, -6], [6, L]] : [[-L, L]];
    /** u = along the stand, v = outward from the pitch. */
    const put = (w: number, h: number, d: number, u: number, y: number, v: number, c: number) => {
      if (long) b(w, h, d, SX + u, y, SZ + sgn * (start + v), c);
      else b(d, h, w, SX + sgn * (start + v), y, SZ + u, c);
    };
    for (const [u0, u1] of spans) {
      const len = u1 - u0;
      const mid = (u0 + u1) / 2;
      for (let i = 0; i < TIERS; i++) {
        const top = RISE * (i + 1);
        put(len, top, DEPTH, mid, top / 2, i + 0.5, 0xb9bcc0);
        for (let s = u0; s < u1; s += 5) {
          const sl = Math.min(5, u1 - s);
          put(sl, 0.08, 0.7, s + sl / 2, top + 0.04, i + 0.5, seatCols[Math.floor((s + L) / 10) % 3]);
        }
        for (let s = u0 + 0.9; s < u1 - 0.5; s += 1.3) {
          if (r() >= 0.28) continue;
          put(0.5, 0.8, 0.4, s, top + 0.48, i + 0.5, crowd[Math.floor(r() * crowd.length)]);
          put(0.32, 0.32, 0.32, s, top + 1.08, i + 0.5, skins[Math.floor(r() * skins.length)]);
        }
      }
      put(len, 9.5, 0.6, mid, 4.75, STAND_D + 0.3, 0x8b8f95); // back wall
      if (long) {
        put(len, 0.4, 9, mid, 10.4, 5.5, 0xe8eaed); // roof
        put(len, 0.4, 0.5, mid, 10.4, 1.25, 0x2f6fe0);
        for (let u = u0 + 4; u < u1; u += 12) put(0.8, 10.5, 0.8, u, 5.25, STAND_D + 0.3, 0x8b8f95);
      }
      const a = start;
      const bb = start + STAND_D + 0.6;
      if (long) col(SX + u0, SX + u1, sgn > 0 ? SZ + a : SZ - bb, sgn > 0 ? SZ + bb : SZ - a);
      else col(sgn > 0 ? SX + a : SX - bb, sgn > 0 ? SX + bb : SX - a, SZ + u0, SZ + u1);
    }
    if (gap) {
      put(14, 1.6, STAND_D + 0.6, 0, 9.3, (STAND_D + 0.6) / 2, 0xe8eaed); // gate lintel
      put(10, 1.2, 0.2, 0, 8.7, STAND_D + 0.8, 0x2f6fe0);
      put(12, 0.04, STAND_D + 1, 0, 0.02, (STAND_D + 1) / 2 - 0.5, 0x9a9ea3); // tunnel floor
    }
  };
  stand('S', true);
  stand('N', false);
  stand('E', true);
  stand('W', false);

  // track, pitch stripes
  const tr = (x0: number, z0: number, x1: number, z1: number) => flat(SX + x0, SZ + z0, SX + x1, SZ + z1, 0.04, 0xb5503c);
  tr(-49, -33, 49, -29);
  tr(-49, 29, 49, 33);
  tr(-49, -29, -45, 29);
  tr(45, -29, 49, 29);
  for (let i = 0; i < 12; i++) flat(SX - PITCH.hx + i * 7.5, SZ - PITCH.hz, SX - PITCH.hx + (i + 1) * 7.5, SZ + PITCH.hz, 0.05, i % 2 ? 0x48a842 : 0x3f9a3a);
  // white lines
  const W = 0.25;
  const line = (x0: number, z0: number, x1: number, z1: number) => b(Math.abs(x1 - x0) + W, 0.03, Math.abs(z1 - z0) + W, SX + (x0 + x1) / 2, 0.065, SZ + (z0 + z1) / 2, 0xf4f4f4);
  line(-45, -29, 45, -29);
  line(-45, 29, 45, 29);
  line(-45, -29, -45, 29);
  line(45, -29, 45, 29);
  line(0, -29, 0, 29);
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2;
    b(1.5, 0.03, W, SX + 7.3 * Math.cos(a), 0.065, SZ + 7.3 * Math.sin(a), 0xf4f4f4, -(a + Math.PI / 2));
  }
  b(0.5, 0.03, 0.5, SX, 0.065, SZ, 0xf4f4f4);
  for (const s of [-1, 1]) {
    const e = s * 45;
    line(e - s * 16.5, -20.15, e - s * 16.5, 20.15);
    line(e, -20.15, e - s * 16.5, -20.15);
    line(e, 20.15, e - s * 16.5, 20.15);
    line(e - s * 5.5, -9.16, e - s * 5.5, 9.16);
    line(e, -9.16, e - s * 5.5, -9.16);
    line(e, 9.16, e - s * 5.5, 9.16);
    b(0.4, 0.03, 0.4, SX + e - s * 11, 0.065, SZ, 0xf4f4f4);
    // goal: posts, crossbar, back frame and net bars
    const gx = SX + e;
    const back = gx + s * 2.2;
    for (const z of [-3.66, 3.66]) {
      b(0.12, 2.44, 0.12, gx, 1.22, SZ + z, 0xffffff);
      b(0.1, 2.1, 0.1, back, 1.05, SZ + z, 0xf5f5f5);
      b(2.2, 0.08, 0.08, gx + s * 1.1, 2.4, SZ + z, 0xf5f5f5);
      for (const y of [0.8, 1.6]) b(2.2, 0.03, 0.03, gx + s * 1.1, y, SZ + z, 0xdddddd);
    }
    b(0.12, 0.12, 7.44, gx, 2.44, SZ, 0xffffff);
    b(0.08, 0.08, 7.44, back, 2.1, SZ, 0xf5f5f5);
    for (let z = -3; z <= 3; z += 1.2) b(0.03, 2.1, 0.03, back, 1.05, SZ + z, 0xdddddd);
    for (const y of [0.8, 1.6]) b(0.03, 0.03, 7.3, back, y, SZ, 0xdddddd);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b(0.08, 1.5, 0.08, SX + sx * 45, 0.75, SZ + sz * 29, 0xf4f4f4); // corner flags
      b(0.5, 0.3, 0.04, SX + sx * 45 - sx * 0.25, 1.35, SZ + sz * 29, 0xe8c030);
    }
  }
  // floodlight towers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tx = SX + sx * 66;
      const tz = SZ + sz * 49;
      b(0.8, 22, 0.8, tx, 11, tz, 0x6d7178);
      colAt(tx, tz, 0.6);
      const th = Math.atan2(SX - tx, SZ - tz);
      const into = (arr: THREE.BufferGeometry[], w: number, h: number, d: number, lx: number, ly: number, lz: number, c: number) => {
        const g = new THREE.BoxGeometry(w, h, d);
        g.translate(lx, ly, lz);
        g.rotateY(th);
        g.translate(tx, 0, tz);
        arr.push(paint(g, c));
      };
      into(lit, 7, 3, 1.2, 0, 22.5, 0, 0x33363c);
      for (const lx of [-2.2, 0, 2.2]) for (const ly of [22.0, 23.0]) into(unlit, 1.8, 0.8, 0.2, lx, ly, 0.7, 0xfff8d0);
    }
  }
  // scoreboard on the west end
  b(0.8, 4.5, 14, SX - 60.2, 12, SZ, 0x1a1d23);
  glow(0.1, 3.6, 12.4, SX - 59.7, 12, SZ, 0x1f8f4a);
  glow(0.12, 1.6, 2, SX - 59.65, 12, SZ - 3, 0xf4f4f4);
  glow(0.12, 1.6, 2, SX - 59.65, 12, SZ + 3, 0xf4f4f4);
  glow(0.12, 0.4, 1, SX - 59.65, 12, SZ, 0xf4f4f4);

  // ---------------------------------------------------------------- people
  const figGeo = { body: new THREE.BoxGeometry(0.5, 0.7, 0.25), head: new THREE.BoxGeometry(0.4, 0.4, 0.4), leg: new THREE.BoxGeometry(0.2, 0.8, 0.2) };
  disposables.push(figGeo.body, figGeo.head, figGeo.leg);
  const figure = (shirt: number, skin: number, shorts: number, scale = 1): Fig => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(figGeo.body, mat(shirt));
    body.position.y = 1.15;
    const head = new THREE.Mesh(figGeo.head, mat(skin));
    head.position.y = 1.75;
    g.add(body, head);
    const legs: THREE.Group[] = [];
    for (const sx of [-0.13, 0.13]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 0.8, 0);
      const leg = new THREE.Mesh(figGeo.leg, mat(shorts));
      leg.position.y = -0.4;
      pivot.add(leg);
      g.add(pivot);
      legs.push(pivot);
    }
    g.scale.setScalar(scale);
    return { g, legs };
  };
  const addMover = (fig: Fig, f: Mover['f']) => {
    group.add(fig.g);
    movers.push({ ...fig, f });
  };
  const sk = () => skins[Math.floor(r() * skins.length)];
  // 14 players (7 red, 7 blue) and the ball
  const homes: [number, number, number][] = [[-42, 0, 0], [-30, -12, 1], [-30, 12, 1], [-16, -18, 2], [-14, 0, 2], [-16, 18, 2], [-3, -6, 3]];
  const players: Mover['f'][] = [];
  for (const team of [0, 1]) {
    homes.forEach(([hx, hz, role], i) => {
      const s = team ? -1 : 1;
      const keeper = role === 0;
      const ax = keeper ? 0.8 : 5 + r() * 4;
      const az = keeper ? 3 : 4 + r() * 4;
      const w = 0.25 + r() * 0.2;
      const ph = r() * 6;
      const f: Mover['f'] = (t) => [SX + s * hx + ax * Math.sin(w * t + ph), SZ + hz + az * Math.cos(w * 1.3 * t + ph)];
      addMover(figure(keeper ? 0xe8c030 : team ? 0x2f6fe0 : 0xd33a3a, sk(), team ? 0xf2f2f2 : 0x222831), f);
      if (!keeper) players.push(f);
      return i;
    });
  }
  const ballGeo = new THREE.IcosahedronGeometry(0.24, 1);
  disposables.push(ballGeo);
  const ball = new THREE.Mesh(ballGeo, mat(0xffffff));
  group.add(ball);
  const seq = [0, 7, 3, 9, 4, 10, 2, 11, 6, 12, 1, 8];
  anims.push((t) => {
    const k = Math.floor(t / 1.6);
    const u = (t % 1.6) / 1.6;
    const [x0, z0] = players[seq[k % seq.length] % players.length](t);
    const [x1, z1] = players[seq[(k + 1) % seq.length] % players.length](t);
    ball.position.set(x0 + (x1 - x0) * u, 0.24 + Math.sin(u * Math.PI) * 0.9, z0 + (z1 - z0) * u);
    ball.rotation.x = t * 6;
  });

  // ---------------------------------------------------------------- playground
  {
    const { x0, x1, z0, z1 } = PLAY;
    const tileCols = [0xc0503f, 0x3f6fc0, 0xe0b030];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) flat(x0 + i * 5, z0 + j * 5, x0 + i * 5 + 5, z0 + j * 5 + 5, 0.06, tileCols[(i + j) % 3], 0.06);
    // fence with two gates (west at z 43..47, north at x 53..57)
    const fenceC = 0xf2f2f2;
    const rail = (ax0: number, az0: number, ax1: number, az1: number) => {
      b(ax1 - ax0 + 0.12, 0.12, az1 - az0 + 0.12, (ax0 + ax1) / 2, 0.9, (az0 + az1) / 2, fenceC);
      col(ax0 - 0.1, ax1 + 0.1, az0 - 0.1, az1 + 0.1);
    };
    rail(x0, z0, 53, z0);
    rail(57, z0, x1, z0);
    rail(x0, z1, x1, z1);
    rail(x1, z0, x1, z1);
    rail(x0, z0, x0, 43);
    rail(x0, 47, x0, z1);
    for (let x = x0; x <= x1; x += 5) if (x < 53 || x > 57) {
      b(0.2, 1.1, 0.2, x, 0.55, z0, 0x2e9e5b);
      b(0.2, 1.1, 0.2, x, 0.55, z1, 0x2e9e5b);
    }
    for (let z = z0; z <= z1; z += 5) b(0.2, 1.1, 0.2, x1, 0.55, z, 0x2e9e5b);
    for (let i = 0; i < 8; i++) b(0.6, 0.02, 0.6, 44 + (i % 2) * 0.7, 0.08, 29 + i * 0.7, 0xffffff); // hopscotch
    // swing sets
    const ropeGeo = new THREE.BoxGeometry(0.04, 2.5, 0.04);
    const seatGeo = new THREE.BoxGeometry(0.7, 0.08, 0.3);
    disposables.push(ropeGeo, seatGeo);
    const leg = (x: number, za: number, zTop: number, h: number, c: number) => {
      const L = Math.hypot(h, zTop - za);
      b(0.18, L, 0.18, x, h / 2, (za + zTop) / 2, c, 0, Math.atan2(zTop - za, h));
    };
    const swingSet = (cx: number, cz: number, ph: number) => {
      const H = 3.2;
      b(7.4, 0.2, 0.2, cx, H, cz, 0xe0b030);
      for (const sx of [-3.5, 3.5]) {
        leg(cx + sx, cz + 1.3, cz, H, 0xe0b030);
        leg(cx + sx, cz - 1.3, cz, H, 0xe0b030);
        col(cx + sx - 0.3, cx + sx + 0.3, cz - 1.4, cz + 1.4);
      }
      [-2.5, 0, 2.5].forEach((dx, i) => {
        const sw = new THREE.Group();
        sw.position.set(cx + dx, H, cz);
        for (const rx of [-0.28, 0.28]) {
          const rope = new THREE.Mesh(ropeGeo, mat(0x444444));
          rope.position.set(rx, -1.25, 0);
          sw.add(rope);
        }
        const seat = new THREE.Mesh(seatGeo, mat(i === 1 ? 0xd33a3a : 0x2f6fe0));
        seat.position.y = -2.5;
        sw.add(seat);
        group.add(sw);
        anims.push((t) => (sw.rotation.x = Math.sin(t * 1.6 + ph + i * 0.7) * 0.5));
      });
    };
    swingSet(66, 32, 0);
    swingSet(66, 58, 2);
    // slide: tower, ladder and ramp
    {
      const sx = 38;
      const sz = 30;
      for (const dx of [-0.8, 0.8]) for (const dz of [-0.8, 0.8]) b(0.2, 2.4, 0.2, sx + dx, 1.2, sz + dz, 0xd33a3a);
      b(1.8, 0.15, 1.8, sx, 2.4, sz, 0xd33a3a);
      for (const dx of [-0.85, 0.85]) b(0.08, 0.8, 1.8, sx + dx, 2.9, sz, 0xf2f2f2);
      b(1.8, 0.8, 0.08, sx, 2.9, sz - 0.85, 0xf2f2f2);
      for (let i = 0; i < 5; i++) b(0.9, 0.08, 0.3, sx, 0.4 + i * 0.5, sz - 1.2 - i * 0.05, 0x8b5a2b);
      const phi = Math.atan2(2.3, 5.2);
      const len = Math.hypot(2.3, 5.2);
      b(1, 0.1, len, sx, 1.25, sz + 0.9 + 2.6, 0xf2c230, 0, phi);
      for (const dx of [-0.5, 0.5]) b(0.08, 0.25, len, sx + dx, 1.35, sz + 0.9 + 2.6, 0xe0b030, 0, phi);
      col(sx - 1, sx + 1, sz - 1.4, sz + 1);
      col(sx - 0.55, sx + 0.55, sz + 1, sz + 6);
    }
    // seesaws
    [48, 54].forEach((z, i) => {
      b(0.3, 0.55, 0.8, 38, 0.28, z, 0x666a70);
      const pivot = new THREE.Group();
      pivot.position.set(38, 0.58, z);
      pivot.add(bx(4, 0.12, 0.5, 0xc99a5b), bx(0.1, 0.4, 0.4, 0x444444, -1.8, 0.25, 0), bx(0.1, 0.4, 0.4, 0x444444, 1.8, 0.25, 0));
      group.add(pivot);
      anims.push((t) => (pivot.rotation.z = Math.sin(t * 1.3 + i * 1.5) * 0.25));
    });
    // merry-go-round
    {
      b(0.6, 0.45, 0.6, 55, 0.22, 44, 0x666a70);
      const mg = new THREE.Group();
      mg.position.set(55, 0.5, 44);
      const disc = mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.18, 16), 0x2f6fe0);
      const hub = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 8), 0xd33a3a);
      hub.position.y = 0.6;
      mg.add(disc, hub);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const pole = bx(0.08, 0.9, 0.08, 0xe0b030, Math.cos(a) * 1.4, 0.55, Math.sin(a) * 1.4);
        mg.add(pole);
        const spoke = bx(1.4, 0.07, 0.07, 0xe0b030, Math.cos(a) * 0.7, 1.1, Math.sin(a) * 0.7);
        spoke.rotation.y = -a;
        mg.add(spoke);
      }
      group.add(mg);
      colAt(55, 44, 1.8);
      anims.push((t) => (mg.rotation.y = t * 0.6));
    }
    // sandbox
    b(6, 0.35, 0.2, 72, 0.18, 45.4, 0xc99a5b);
    b(6, 0.35, 0.2, 72, 0.18, 50.6, 0xc99a5b);
    b(0.2, 0.35, 5, 69, 0.18, 48, 0xc99a5b);
    b(0.2, 0.35, 5, 75, 0.18, 48, 0xc99a5b);
    b(5.8, 0.2, 4.8, 72, 0.12, 48, 0xe6d3a0);
    b(0.35, 0.3, 0.35, 71, 0.35, 47.5, 0x2f6fe0);
    b(0.2, 0.05, 0.5, 73, 0.24, 48.5, 0xd33a3a);
    // jungle gym
    {
      const jx = 75;
      const jz = 58;
      for (const dx of [-2, 2]) for (const dz of [-2, 2]) b(0.15, 2.6, 0.15, jx + dx, 1.3, jz + dz, 0x2e9e5b);
      for (const y of [1.3, 2.6]) {
        for (let k = -2; k <= 2; k++) {
          b(4.2, 0.07, 0.07, jx, y, jz + k * 1, 0xe0b030);
          b(0.07, 0.07, 4.2, jx + k * 1, y, jz, 0xe0b030);
        }
      }
      b(1.4, 0.08, 1.4, jx, 2.7, jz, 0xd33a3a);
      col(jx - 2.1, jx + 2.1, jz - 2.1, jz + 2.1);
    }
    // spring riders
    [45, 48, 51].forEach((x, i) => {
      b(0.2, 0.5, 0.2, x, 0.25, 61, 0x666a70);
      const rider = new THREE.Group();
      rider.position.set(x, 0.55, 61);
      rider.add(bx(0.5, 0.6, 1, [0xd33a3a, 0xe8c030, 0x2e9e5b][i], 0, 0.3, 0), bx(0.4, 0.4, 0.4, [0xd33a3a, 0xe8c030, 0x2e9e5b][i], 0, 0.7, -0.55), bx(0.5, 0.05, 0.05, 0x333333, 0, 0.75, -0.7));
      group.add(rider);
      anims.push((t) => {
        rider.rotation.z = Math.sin(t * 2 + i) * 0.25;
        rider.rotation.x = Math.cos(t * 2.4 + i) * 0.12;
      });
    });
    // benches, bins
    const bench = (x: number, z: number, alongX: boolean) => {
      if (alongX) {
        b(1.8, 0.12, 0.5, x, 0.5, z, 0x8b5a2b);
        b(1.8, 0.5, 0.1, x, 0.85, z - 0.25, 0x8b5a2b);
        b(0.1, 0.5, 0.4, x - 0.8, 0.25, z, 0x444444);
        b(0.1, 0.5, 0.4, x + 0.8, 0.25, z, 0x444444);
        colAt(x, z, 0.95, 0.35);
      } else {
        b(0.5, 0.12, 1.8, x, 0.5, z, 0x8b5a2b);
        b(0.1, 0.5, 1.8, x - 0.25, 0.85, z, 0x8b5a2b);
        b(0.4, 0.5, 0.1, x, 0.25, z - 0.8, 0x444444);
        b(0.4, 0.5, 0.1, x, 0.25, z + 0.8, 0x444444);
        colAt(x, z, 0.35, 0.95);
      }
    };
    [[44, 27], [61, 27], [34, 62], [78, 40], [60, 63]].forEach(([x, z]) => bench(x, z, true));
    [[32, 38], [32, 56]].forEach(([x, z]) => bench(x, z, false));
    for (const [x, z] of [[33, 27], [78, 63], [47, 46]]) {
      b(0.5, 0.8, 0.5, x, 0.4, z, 0x2e6e4a);
      colAt(x, z, 0.3);
    }
    // kids running about
    const kidSpots: [number, number, number, number][] = [[46, 36, 4, 3], [58, 38, 3, 2.5], [48, 52, 4, 3], [60, 52, 3, 3], [42, 40, 2, 4], [70, 41, 2.5, 2], [53, 59, 3, 1.5], [62, 45, 2, 2]];
    kidSpots.forEach(([cx, cz, ax, az], i) => {
      const w = 0.35 + r() * 0.3;
      const ph = r() * 6;
      addMover(figure([0xd33a3a, 0x3a7ad3, 0xe8c030, 0x2e9e5b, 0xb04ad3, 0xe07a2e][i % 6], sk(), 0x2b3a55, 0.72), (t) => [cx + ax * Math.sin(w * t + ph), cz + az * Math.cos(w * 1.4 * t + ph)]);
    });
  }

  // ---------------------------------------------------------------- pond, cafe, car park, houses
  {
    const { x0, x1, z0, z1 } = POND;
    flat(x0, z0, x1, z1, 0.05, 0x3f8fd8);
    for (const [a, c, d, e] of [[x0 - 1, z0 - 1, x1 + 1, z0], [x0 - 1, z1, x1 + 1, z1 + 1], [x0 - 1, z0, x0, z1], [x1, z0, x1 + 1, z1]]) flat(a, c, d, e, 0.1, 0xb8a47a, 0.1);
    col(x0 - 1, x1 + 1, z0 - 1, z1 + 1);
    for (let i = 0; i < 10; i++) b(0.9, 0.03, 0.9, x0 + 4 + r() * (x1 - x0 - 8), 0.07, z0 + 4 + r() * (z1 - z0 - 8), 0x3f8f2f);
    for (let i = 0; i < 6; i++) {
      const rx = x1 + 1.5 + r() * 1.5;
      b(0.8 + r() * 0.6, 0.5, 0.8 + r() * 0.6, rx, 0.25, z0 + 3 + r() * (z1 - z0 - 6), 0x8a8f94);
    }
  }
  {
    const { x, z, w, d } = CAFE;
    b(w, 3.2, d, x, 1.6, z, 0xe9d8b0);
    b(w + 1, 0.4, d + 1, x, 3.4, z, 0xb04a3a);
    for (let i = 0; i < 8; i++) b(w / 8, 0.12, 1.6, x - w / 2 + (i + 0.5) * (w / 8), 2.6, z + d / 2 + 0.8, i % 2 ? 0xf2f2f2 : 0xd33a3a);
    b(w - 1, 1, 0.5, x, 0.5, z + d / 2 + 0.3, 0x8b5a2b);
    b(1.2, 2.2, 0.1, x - w / 2 + 1.2, 1.1, z + d / 2 + 0.05, 0x6b4423);
    b(2.2, 1.2, 0.1, x + 1.2, 1.8, z + d / 2 + 0.05, 0x9fd4ff);
    col(x - w / 2, x + w / 2, z - d / 2, z + d / 2 + 0.6);
    for (const tx of [-2.5, 0.5, 3.5]) {
      b(0.1, 2.4, 0.1, x + tx, 1.2, z + d / 2 + 4, 0x666a70);
      b(2.2, 0.15, 2.2, x + tx, 2.4, z + d / 2 + 4, tx > 0 ? 0xe8c030 : 0xd33a3a);
      b(1, 0.08, 1, x + tx, 0.8, z + d / 2 + 4, 0xf2f2f2);
    }
  }
  {
    const { x0, x1, z0, z1 } = LOT;
    flat(x0, z0, x1, z1, 0.04, 0x3d4046);
    for (let k = 0; k <= 8; k++) {
      const lx = -106 + k * 4.4 - 2.2;
      b(0.15, 0.02, 7, lx, 0.05, -88, 0xf2f2f2);
      b(0.15, 0.02, 7, lx, 0.05, -66, 0xf2f2f2);
    }
    let n = 0;
    for (const [rz, rot] of [[-88, 0], [-66, Math.PI]] as [number, number][]) {
      for (let k = 0; k < 8; k++) {
        if (r() < 0.45) continue;
        const parts = createCar([0xd33a3a, 0xe8c030, 0x3a7ad3, 0xf0f0f0, 0x2e9e5b, 0xe07a2e, 0x7a4ad3, 0x222831][n % 8], CAR_STYLES[n % 4]);
        n++;
        carParts.push(parts);
        parts.group.position.set(-106 + k * 4.4, 0, rz);
        parts.group.rotation.y = rot;
        group.add(parts.group);
        colAt(-106 + k * 4.4, rz, 1.2, 2.6);
      }
    }
    for (const lz of [-77]) for (let lx = -104; lx < -70; lx += 11) {
      b(0.16, 4.2, 0.16, lx, 2.1, lz + 11, 0x3a3d42);
      glow(0.5, 0.22, 0.5, lx, 4.3, lz + 11, 0xfff0b8);
    }
  }
  // trees (rejection-sampled away from every built area and the paths)
  const keepOut: [number, number, number, number][] = [
    [-72, -124, 72, -18], [PLAY.x0 - 4, PLAY.z0 - 4, PLAY.x1 + 4, PLAY.z1 + 4], [PLAZA.x0 - 3, PLAZA.z0 - 3, PLAZA.x1 + 3, PLAZA.z1 + 3],
    [-5, -30, 5, 100], [PLAZA.x1, 41, PLAY.x0, 49], [POND.x0 - 5, POND.z0 - 5, POND.x1 + 5, POND.z1 + 5], [LOT.x0 - 4, LOT.z0 - 4, LOT.x1 + 4, LOT.z1 + 4],
    [CAFE.x - 8, CAFE.z - 6, CAFE.x + 8, CAFE.z + 12], [POND.x1, 32, PLAZA.x0, 40], [-110, 90, 110, 130], [-8, 8, 8, 28],
  ];
  const free = (x: number, z: number) => keepOut.every(([a, c, d, e]) => x < a || x > d || z < c || z > e);
  let placed = 0;
  for (let tries = 0; tries < 900 && placed < 140; tries++) {
    const x = (r() * 2 - 1) * (B - 5);
    const z = (r() * 2 - 1) * (B - 5);
    if (!free(x, z)) continue;
    placed++;
    if (r() < 0.6) {
      const s = 0.8 + r() * 0.5;
      b(0.7, 3 * s, 0.7, x, 1.5 * s, z, 0x5b3f22);
      b(3.2 * s, 1.6, 3.2 * s, x, 3.4 * s, z, 0x3f8f2f);
      b(2 * s, 1.4, 2 * s, x, 4.8 * s, z, 0x4aa036);
    } else {
      b(0.6, 2, 0.6, x, 1, z, 0x5b3f22);
      b(3, 1.2, 3, x, 2.8, z, 0x2f6b3a);
      b(2.2, 1.2, 2.2, x, 4, z, 0x2f6b3a);
      b(1.3, 1.2, 1.3, x, 5.2, z, 0x2f6b3a);
    }
    colAt(x, z, 0.45);
  }
  // houses along the south edge
  const wallCols = [0xc9b79c, 0xa8b4c0, 0xb9a0a0, 0x9fb59f, 0xd6cdbd, 0x8f98a8];
  const roofCols = [0xb04a3a, 0x6a4a8a, 0x3a6a8a, 0x8a5a3a];
  for (let i = 0; i < 8; i++) {
    const x = -105 + i * 30 + r() * 6;
    const z = 100 + (i % 2) * 18;
    const w = 9 + r() * 4;
    const d = 8 + r() * 3;
    const h = 5 + r() * 4;
    b(w, h, d, x, h / 2, z, wallCols[i % 6]);
    b(w + 1, 0.5, d + 1, x, h + 0.25, z, roofCols[i % 4]);
    b(w * 0.6, 0.6, d * 0.6, x, h + 0.8, z, roofCols[i % 4]);
    for (const wx of [-w / 4, w / 4]) b(1.2, 1.4, 0.1, x + wx, h * 0.6, z - d / 2 - 0.05, 0x9fd4ff);
    b(1.3, 2.2, 0.1, x, 1.1, z - d / 2 - 0.05, 0x6b4423);
    col(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  }
  // lamps and benches along the avenue
  for (let z = -20; z <= 90; z += 14) {
    for (const sx of [-4.2, 4.2]) {
      if (z > 22 && z < 50) continue;
      b(0.16, 4.2, 0.16, sx, 2.1, z, 0x3a3d42);
      glow(0.5, 0.22, 0.5, sx, 4.3, z, 0xfff0b8);
      colAt(sx, z, 0.15);
    }
  }
  // strollers on the avenue and the pond path
  for (let i = 0; i < 6; i++) {
    const x = (i % 2 ? 1 : -1) * (1 + r());
    const sp = 1.1 + r() * 0.6;
    const ph = r() * 2;
    addMover(figure([0xd33a3a, 0x3a7ad3, 0xe8c030, 0x2e9e5b, 0xf0f0f0, 0xb04ad3][i], sk(), 0x2b3a55), (t) => {
      const p = (t * sp / 100 + ph) % 2;
      return [x, -24 + 100 * (p > 1 ? 2 - p : p)];
    });
  }
  for (let i = 0; i < 2; i++) {
    const sp = 1.2 + i * 0.3;
    addMover(figure([0x3a7ad3, 0xe07a2e][i], sk(), 0x2b3a55), (t) => {
      const p = (t * sp / 50 + i) % 2;
      return [-60 + 48 * (p > 1 ? 2 - p : p), 36 + (i ? 1 : -1)];
    });
  }

  // ---------------------------------------------------------------- finish: merge static parts
  const mergedLit = mergeGeometries(lit, false)!;
  const mergedUnlit = mergeGeometries(unlit, false)!;
  lit.concat(unlit).forEach((g) => g.dispose());
  const litMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const unlitMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  disposables.push(mergedLit, mergedUnlit, litMat, unlitMat);
  group.add(new THREE.Mesh(mergedLit, litMat), new THREE.Mesh(mergedUnlit, unlitMat));

  const swing = (t: number) => {
    for (const a of anims) a(t);
    for (const m of movers) {
      const [x, z] = m.f(t);
      const [x2, z2] = m.f(t + 0.1);
      const dx = x2 - x;
      const dz = z2 - z;
      const sp = Math.hypot(dx, dz) / 0.1;
      m.g.position.set(x, 0, z);
      if (sp > 0.05) m.g.rotation.y = Math.atan2(dx, dz);
      const sw = Math.sin(t * Math.min(10, 2 + sp * 2.2)) * 0.7 * Math.min(1, sp / 1.5);
      m.legs[0].rotation.x = sw;
      m.legs[1].rotation.x = -sw;
    }
  };
  swing(0);

  return {
    group,
    colliders,
    bounds: B,
    props: {},
    heightAt: () => 0,
    update: swing,
    dispose() {
      disposables.forEach((d) => d.dispose());
      mats.forEach((m) => m.dispose());
      carParts.forEach((c) => {
        c.geometries.forEach((g) => g.dispose());
        c.materials.forEach((m) => m.dispose());
      });
    },
  };
}
