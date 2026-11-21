/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { AabbCollider } from './VillageBuilder';

/**
 * THE SCHOOL of the City Courier map: one hand-built block (road cell 0,0, south of the Garage Road, 30 m east of the start).
 * The brick building is 20 x 20 m with a real doorway on its north side and a walk-in interior:
 *   - a corridor (lockers, benches, notice boards, clock, trophy case, water cooler),
 *   - CLASS 1 (double desks, teacher desk, blackboard that says "WELCOME TO SCHOOL"),
 *   - LIBRARY (bookcases full of books, two reading tables),
 *   - COMPUTER LAB (two benches of glowing PCs, whiteboard).
 * Outside: a lawn with a path, hedge + gate, flag pole, two trees and a "SCHOOL" signboard. "SCHOOL" is written over the door,
 * on the signboard and (large) on the roof, so it can be read from the crane shot and from the road.
 *
 * Everything is box geometry with vertex colours; `buildSchool` only returns geometry lists and colliders, the CityBuilder
 * merges them into its chunk (cell 0,0) and owns the materials. All colliders stay inside the block (never on a road).
 */
export const SCHOOL = { cell: [0, 0], x0: 10, x1: 30, z0: 12, z1: 32 } as const;

export type SchoolLabelKey = 'front' | 'roof' | 'board' | 'class' | 'library' | 'lab' | 'exit';
type LabelSpec = { text: string; w: number; h: number; bg: string; fg: string; border?: string; size: number };

/** Texture text of every written sign (canvas, 1 px = 1 canvas px; the plane size is chosen in buildSchool). */
export const SCHOOL_LABELS: Record<SchoolLabelKey, LabelSpec> = {
  front: { text: 'SCHOOL', w: 512, h: 128, bg: '#1d3b6b', fg: '#ffffff', border: '#f2c94c', size: 96 },
  roof: { text: 'SCHOOL', w: 512, h: 256, bg: '#1d3b6b', fg: '#ffffff', border: '#f2c94c', size: 140 },
  board: { text: 'WELCOME TO SCHOOL', w: 640, h: 240, bg: '#1f4d3a', fg: '#f4f4ea', size: 62 },
  class: { text: 'CLASS 1', w: 512, h: 128, bg: '#2f6fb5', fg: '#ffffff', size: 84 },
  library: { text: 'LIBRARY', w: 512, h: 128, bg: '#7a3b3b', fg: '#ffffff', size: 84 },
  lab: { text: 'COMPUTER LAB', w: 512, h: 128, bg: '#2b3a55', fg: '#9be7ff', size: 66 },
  exit: { text: 'EXIT', w: 384, h: 128, bg: '#1b7a3a', fg: '#ffffff', size: 90 },
};

/** Unlit material with the sign text. Without a canvas (tests) it is just the plain background colour. */
export function makeSchoolLabel(key: SchoolLabelKey): { material: THREE.MeshBasicMaterial; texture: THREE.Texture | null } {
  const s = SCHOOL_LABELS[key];
  const plain = () => ({ material: new THREE.MeshBasicMaterial({ color: new THREE.Color(s.bg) }), texture: null });
  if (typeof document === 'undefined') return plain();
  const c = document.createElement('canvas');
  c.width = s.w;
  c.height = s.h;
  const g = c.getContext('2d');
  if (!g) return plain();
  g.fillStyle = s.bg;
  g.fillRect(0, 0, s.w, s.h);
  if (s.border) {
    g.strokeStyle = s.border;
    g.lineWidth = Math.max(6, s.h / 16);
    g.strokeRect(g.lineWidth, g.lineWidth, s.w - g.lineWidth * 2, s.h - g.lineWidth * 2);
  }
  g.fillStyle = s.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${s.size}px sans-serif`;
  g.fillText(s.text, s.w / 2, s.h / 2 + s.size * 0.05, s.w * 0.92);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { material: new THREE.MeshBasicMaterial({ map: texture }), texture };
}

/** A textured plane (sign); `key` picks its material. */
export type SchoolSign = { geo: THREE.BufferGeometry; key: SchoolLabelKey };

export type SchoolParts = {
  /** Lit, vertex-coloured boxes (walls, floors, furniture, lawn ...). */
  stat: THREE.BufferGeometry[];
  /** Unlit boxes (ceiling lamps, computer screens). */
  glow: THREE.BufferGeometry[];
  signs: SchoolSign[];
  colliders: AabbCollider[];
  /** Footprint for the minimap: [minX, minZ, maxX, maxZ]. */
  rect: number[];
};

function colored(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  if (ng !== g) g.dispose();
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

const C = {
  brick: 0xb4533b,
  stone: 0xd8d4c8,
  cream: 0xeee6cf,
  roof: 0x4b5059,
  ceiling: 0xf4f1e6,
  wood: 0xc79a62,
  woodDark: 0x8a6a45,
  metal: 0x555a60,
  white: 0xf3f1ea,
  blue: 0x2f6fb5,
  navy: 0x1d3b6b,
  glass: 0x7fb6dd,
  tileA: 0xdcd6c4,
  tileB: 0xb7c3cf,
  floorWood: 0xb98a52,
  carpet: 0x7a3b3b,
  labFloor: 0x6b7c8e,
  lawn: 0x4f9a3a,
  path: 0xcfc6b0,
  hedge: 0x2e7d32,
  cork: 0xc9a066,
  gold: 0xf2c94c,
  dark: 0x1a1c20,
};
const BOOK_COLORS = [0xc0392b, 0x2e86c1, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xe67e22, 0x16a085, 0xecf0f1];
const PAPER_COLORS = [0xfff3a8, 0xffc1d6, 0xb9e6ff, 0xc9f2c0, 0xffffff];

export function buildSchool(curb: number, rand: () => number): SchoolParts {
  const stat: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const signs: SchoolSign[] = [];
  const colliders: AabbCollider[] = [];
  const FY = curb + 0.03; // floor / lawn height (same as the park lawns of the city)
  const H = 4.2; // wall height

  const slab = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return colored(g, color);
  };
  const put = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number) => void stat.push(slab(x0, y0, z0, x1, y1, z1, color));
  const lit = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number) => void glow.push(slab(x0, y0, z0, x1, y1, z1, color));
  const flat = (x0: number, z0: number, x1: number, z1: number, color: number) => void stat.push(slab(x0, FY - 0.02, z0, x1, FY + 0.02, z1, color));
  /** `top` (metres) makes the obstacle low enough to jump onto (desks, benches, hedges); without it it is a full-height wall. */
  const solid = (x0: number, z0: number, x1: number, z1: number, top?: number) => void colliders.push(top === undefined ? { minX: x0, maxX: x1, minZ: z0, maxZ: z1 } : { minX: x0, maxX: x1, minZ: z0, maxZ: z1, top });
  const pick = <T>(a: T[]): T => a[Math.floor(rand() * a.length)];
  /** Written sign: facing -Z ('n', toward the road / the people looking south), +Z ('s') or up. */
  const sign = (key: SchoolLabelKey, w: number, h: number, x: number, y: number, z: number, facing: 'n' | 's' | 'up') => {
    const g = new THREE.PlaneGeometry(w, h);
    if (facing === 'n') g.rotateY(Math.PI);
    else if (facing === 'up') g.rotateX(-Math.PI / 2);
    g.translate(x, y, z);
    signs.push({ geo: g, key });
  };

  // ------------------------------------------------------------------ plan (all numbers are world metres)
  const X0 = SCHOOL.x0;
  const X1 = SCHOOL.x1;
  const Z0 = SCHOOL.z0;
  const Z1 = SCHOOL.z1;
  const IX0 = X0 + 0.5; // inside faces of the 0.5 m walls
  const IX1 = X1 - 0.5;
  const IZ0 = Z0 + 0.5;
  const IZ1 = Z1 - 0.5;
  const DX0 = 18.6; // front doorway 2.8 m wide
  const DX1 = 21.4;
  const DOOR_H = 2.8;
  const PZ0 = 16.35; // corridor / classroom partition (0.3 m thick)
  const PZ1 = 16.65;
  const DIV = [
    [16.6, 16.9],
    [23.1, 23.4],
  ];
  const ROOMS = [
    { x0: IX0, x1: DIV[0][0], cx: 13.55, key: 'class' as const },
    { x0: DIV[0][1], x1: DIV[1][0], cx: 20, key: 'library' as const },
    { x0: DIV[1][1], x1: IX1, cx: 26.45, key: 'lab' as const },
  ];

  // ------------------------------------------------------------------ outside: lawn, path, hedge, flag, trees, signboard
  flat(8.1, 8.1, 18.5, 12, C.lawn);
  flat(21.5, 8.1, 31.9, 12, C.lawn);
  flat(8.1, 12, 10, 32.1, C.lawn);
  flat(30, 12, 31.9, 32.1, C.lawn);
  flat(18.5, 8.1, 21.5, 12, C.path);
  const hedge = (x0: number, z0: number, x1: number, z1: number) => {
    put(x0, 0, z0, x1, 0.9, z1, C.hedge);
    solid(x0, z0, x1, z1, 0.9);
  };
  hedge(7.5, 7.5, 18.1, 8.1);
  hedge(21.9, 7.5, 32.5, 8.1);
  hedge(7.5, 8.1, 8.1, 32.1);
  hedge(31.9, 8.1, 32.5, 32.1);
  hedge(7.5, 32.1, 32.5, 32.5);
  for (const gx of [18.1, 21.55]) {
    put(gx, 0, 7.5, gx + 0.35, 1.5, 8.1, C.white);
    put(gx - 0.03, 1.5, 7.47, gx + 0.38, 1.6, 8.13, C.stone);
    solid(gx, 7.5, gx + 0.35, 8.1);
  }
  // flag pole
  put(13.94, 0, 9.69, 14.06, 6.4, 9.81, 0xd0d0d0);
  put(13.9, 6.4, 9.65, 14.1, 6.6, 9.85, C.gold);
  put(14.06, 5.3, 9.74, 15.2, 6.1, 9.76, 0xd33a3a);
  put(14.06, 5.7, 9.72, 15.2, 5.9, 9.78, C.white);
  solid(13.9, 9.65, 14.1, 9.85);
  // trees
  for (const [tx, tz] of [[9.4, 10.2], [30.6, 10.2]]) {
    put(tx - 0.35, 0, tz - 0.35, tx + 0.35, 3, tz + 0.35, 0x5b3f22);
    put(tx - 1.6, 2.6, tz - 1.6, tx + 1.6, 4.2, tz + 1.6, 0x3f8f2f);
    put(tx - 1, 4.2, tz - 1, tx + 1, 5.6, tz + 1, 0x4aa036);
    solid(tx - 0.4, tz - 0.4, tx + 0.4, tz + 0.4);
  }
  // free-standing signboard by the road
  put(23.4, 0, 9.9, 23.6, 0.8, 10.02, C.metal);
  put(26.4, 0, 9.9, 26.6, 0.8, 10.02, C.metal);
  put(23.4, 0.8, 9.9, 26.6, 1.8, 10.02, C.navy);
  sign('front', 3.0, 0.75, 25, 1.3, 9.87, 'n');
  solid(23.4, 9.9, 26.6, 10.02);

  // ------------------------------------------------------------------ shell: brick outside, cream inside, 0.5 m thick
  put(X0, 0, Z0, DX0, H, Z0 + 0.3, C.brick);
  put(DX1, 0, Z0, X1, H, Z0 + 0.3, C.brick);
  put(X0, 0, Z1 - 0.3, X1, H, Z1, C.brick);
  put(X0, 0, Z0 + 0.3, X0 + 0.3, H, Z1 - 0.3, C.brick);
  put(X1 - 0.3, 0, Z0 + 0.3, X1, H, Z1 - 0.3, C.brick);
  put(X0 + 0.3, 0, Z0 + 0.3, DX0, H, IZ0, C.cream);
  put(DX1, 0, Z0 + 0.3, X1 - 0.3, H, IZ0, C.cream);
  put(X0 + 0.3, 0, IZ1, X1 - 0.3, H, Z1 - 0.3, C.cream);
  put(X0 + 0.3, 0, IZ0, IX0, H, IZ1, C.cream);
  put(IX1, 0, IZ0, X1 - 0.3, H, IZ1, C.cream);
  solid(X0, Z0, DX0, IZ0);
  solid(DX1, Z0, X1, IZ0);
  solid(X0, IZ1, X1, Z1);
  solid(X0, Z0, IX0, Z1);
  solid(IX1, Z0, X1, Z1);
  // front doorway: wooden frame, brick lintel, name plate with "SCHOOL"
  put(DX0, DOOR_H, Z0, DX1, H, Z0 + 0.3, C.brick);
  put(DX0, DOOR_H, Z0 + 0.3, DX1, H, IZ0, C.cream);
  put(DX0, 0, Z0 - 0.04, DX0 + 0.12, DOOR_H, IZ0 + 0.04, C.woodDark);
  put(DX1 - 0.12, 0, Z0 - 0.04, DX1, DOOR_H, IZ0 + 0.04, C.woodDark);
  put(DX0, DOOR_H - 0.1, Z0 - 0.04, DX1, DOOR_H, IZ0 + 0.04, C.woodDark);
  put(18.3, 2.95, Z0 - 0.12, 21.7, 3.85, Z0, C.navy);
  sign('front', 3.2, 0.8, 20, 3.4, Z0 - 0.15, 'n');
  // stone band under the roof
  put(X0 - 0.1, 3.9, Z0 - 0.1, X1 + 0.1, H, Z0, C.stone);
  put(X0 - 0.1, 3.9, Z1, X1 + 0.1, H, Z1 + 0.1, C.stone);
  put(X0 - 0.1, 3.9, Z0, X0, H, Z1, C.stone);
  put(X1, 3.9, Z0, X1 + 0.1, H, Z1, C.stone);
  // roof (with the big roof sign) and the light ceiling under it
  put(X0 - 0.5, H, Z0 - 0.5, X1 + 0.5, H + 0.4, Z1 + 0.5, C.roof);
  sign('roof', 10, 5, 20, H + 0.43, 22, 'up');
  put(IX0, H - 0.06, IZ0, IX1, H, IZ1, C.ceiling);

  // windows: a raised pane with a white frame, on both faces of the wall
  const pane = (axis: 'x' | 'z', face: number, dir: 1 | -1, c: number, yc: number, w: number, h: number) => {
    const mk = (ww: number, hh: number, depth: number, color: number) => {
      const a0 = Math.min(face, face + dir * depth);
      const a1 = Math.max(face, face + dir * depth);
      if (axis === 'z') put(c - ww / 2, yc - hh / 2, a0, c + ww / 2, yc + hh / 2, a1, color);
      else put(a0, yc - hh / 2, c - ww / 2, a1, yc + hh / 2, c + ww / 2, color);
    };
    mk(w + 0.16, h + 0.16, 0.04, C.white);
    mk(w, h, 0.07, C.glass);
  };
  const windowBoth = (side: 'N' | 'S' | 'W' | 'E', c: number, yc: number, w: number, h: number) => {
    if (side === 'N') {
      pane('z', Z0, -1, c, yc, w, h);
      pane('z', IZ0, 1, c, yc, w, h);
    } else if (side === 'S') {
      pane('z', Z1, 1, c, yc, w, h);
      pane('z', IZ1, -1, c, yc, w, h);
    } else if (side === 'W') {
      pane('x', X0, -1, c, yc, w, h);
      pane('x', IX0, 1, c, yc, w, h);
    } else {
      pane('x', X1, 1, c, yc, w, h);
      pane('x', IX1, -1, c, yc, w, h);
    }
  };
  for (const c of [12.8, 16, 24, 27.2]) windowBoth('N', c, 2.75, 1.5, 1.3);
  for (const c of [18.7, 21.3]) windowBoth('S', c, 2.3, 1.6, 1.4);
  for (const c of [14.4, 20, 24, 28]) {
    windowBoth('W', c, c === 14.4 ? 2.75 : 2.3, 1.6, c === 14.4 ? 1.3 : 1.4);
    windowBoth('E', c, c === 14.4 ? 2.75 : 2.3, 1.6, c === 14.4 ? 1.3 : 1.4);
  }

  // ------------------------------------------------------------------ floors
  const tw = (IX1 - IX0) / 10;
  const td = (PZ0 - IZ0) / 2;
  for (let a = 0; a < 10; a++) for (let b = 0; b < 2; b++) flat(IX0 + a * tw, IZ0 + b * td, IX0 + (a + 1) * tw, IZ0 + (b + 1) * td, (a + b) % 2 ? C.tileA : C.tileB);
  flat(ROOMS[0].x0, PZ0, ROOMS[0].x1, IZ1, C.floorWood);
  flat(ROOMS[1].x0, PZ0, ROOMS[1].x1, IZ1, C.carpet);
  flat(ROOMS[2].x0, PZ0, ROOMS[2].x1, IZ1, C.labFloor);

  // ------------------------------------------------------------------ interior walls
  // partition between the corridor and the three rooms, with a 2 m doorway into each room
  const gaps = ROOMS.map((r) => [r.cx - 1, r.cx + 1]);
  let px = IX0;
  const segs: number[][] = [];
  for (const [g0, g1] of gaps) {
    segs.push([px, g0]);
    px = g1;
  }
  segs.push([px, IX1]);
  for (const [a, b] of segs) {
    put(a, 0, PZ0, b, H, PZ1, C.cream);
    put(a, 0.95, PZ0 - 0.04, b, 1.07, PZ0, C.blue); // blue stripe on the corridor side
    solid(a, PZ0, b, PZ1);
  }
  gaps.forEach(([g0, g1], i) => {
    put(g0, 2.6, PZ0, g1, H, PZ1, C.cream);
    put(g0, 0, PZ0 - 0.05, g0 + 0.1, 2.6, PZ1 + 0.05, C.woodDark);
    put(g1 - 0.1, 0, PZ0 - 0.05, g1, 2.6, PZ1 + 0.05, C.woodDark);
    sign(ROOMS[i].key, 1.8, 0.45, (g0 + g1) / 2, 3.4, PZ0 - 0.03, 'n');
  });
  for (const [d0, d1] of DIV) {
    put(d0, 0, PZ1, d1, H, IZ1, C.cream);
    solid(d0, PZ1, d1, IZ1);
  }

  // ------------------------------------------------------------------ ceiling lamps (unlit panels)
  const lamp = (x: number, z: number) => lit(x - 0.6, H - 0.12, z - 0.15, x + 0.6, H - 0.06, z + 0.15, 0xfff6d5);
  for (const x of [12.5, 16.5, 20, 23.5, 27.5]) lamp(x, 14.4);
  for (const z of [19.2, 22.8, 26.4]) {
    for (const x of [12.2, 14.9]) lamp(x, z);
    for (const x of [19, 21]) lamp(x, z);
    for (const x of [25.4, 27.5]) lamp(x, z);
  }

  // ------------------------------------------------------------------ corridor
  sign('exit', 0.9, 0.3, 20, 3.45, IZ0 + 0.03, 's');
  // lockers on both sides of the front door
  const locker = (x0: number, color: number) => {
    put(x0, 0, IZ0 + 0.02, x0 + 0.92, 1.9, 13.1, color);
    put(x0 + 0.2, 1.5, 13.1, x0 + 0.72, 1.57, 13.13, C.dark);
    put(x0 + 0.2, 1.65, 13.1, x0 + 0.72, 1.72, 13.13, C.dark);
    put(x0 + 0.72, 0.95, 13.1, x0 + 0.8, 1.15, 13.15, 0xd0d0d0);
  };
  for (let k = 0; k < 8; k++) {
    locker(10.6 + k * 0.95, k % 2 ? 0x2f8f6f : 0x3a6fb0);
    locker(21.8 + k * 0.95, k % 2 ? 0x3a6fb0 : 0x2f8f6f);
  }
  solid(10.6, IZ0, 18.2, 13.1);
  solid(21.8, IZ0, 29.4, 13.1);
  // bench, notice boards, clock (all on the corridor side of the partition)
  put(15.7, 0.45, 15.55, 17.9, 0.52, 16.05, C.wood);
  put(15.8, 0, 15.6, 15.9, 0.45, 16.0, C.metal);
  put(17.7, 0, 15.6, 17.8, 0.45, 16.0, C.metal);
  solid(15.7, 15.55, 17.9, 16.05, 0.52); // bench
  const board = (cx: number, w: number) => {
    put(cx - w / 2 - 0.05, 1.25, PZ0 - 0.07, cx + w / 2 + 0.05, 2.55, PZ0, C.woodDark);
    put(cx - w / 2, 1.3, PZ0 - 0.1, cx + w / 2, 2.5, PZ0 - 0.07, C.cork);
    for (let n = 0; n < 6; n++) {
      const x = cx - w / 2 + 0.1 + rand() * (w - 0.5);
      const y = 1.4 + rand() * 0.75;
      put(x, y, PZ0 - 0.13, x + 0.3, y + 0.35, PZ0 - 0.1, pick(PAPER_COLORS));
    }
  };
  board(16.8, 1.8);
  board(28.5, 1.5);
  put(16.4, 2.9, PZ0 - 0.04, 17.2, 3.7, PZ0, C.dark); // wall clock showing 3 o'clock
  put(16.45, 2.95, PZ0 - 0.07, 17.15, 3.65, PZ0 - 0.04, 0xf5f5f0);
  put(16.78, 3.3, PZ0 - 0.1, 16.82, 3.6, PZ0 - 0.07, C.dark);
  put(16.8, 3.28, PZ0 - 0.1, 17.05, 3.32, PZ0 - 0.07, C.dark);
  // trophy case
  put(22, 0, 15.95, 24.4, 0.8, PZ0, C.woodDark);
  put(22, 0.8, PZ0 - 0.05, 24.4, 2.36, PZ0, 0x2a2f55);
  put(22, 0.8, 15.95, 22.06, 2.36, PZ0, C.woodDark);
  put(24.34, 0.8, 15.95, 24.4, 2.36, PZ0, C.woodDark);
  put(22, 1.5, 15.95, 24.4, 1.55, PZ0, C.woodDark);
  put(22, 2.3, 15.95, 24.4, 2.36, PZ0, C.woodDark);
  for (const y of [0.8, 1.55]) {
    for (let k = 0; k < 4; k++) {
      const x = 22.45 + k * 0.5;
      put(x - 0.1, y, 16.05, x + 0.1, y + 0.05, 16.25, C.gold);
      put(x - 0.025, y + 0.05, 16.125, x + 0.025, y + 0.3, 16.175, C.gold);
      put(x - 0.09, y + 0.3, 16.04, x + 0.09, y + 0.5, 16.26, C.gold);
    }
  }
  solid(22, 15.95, 24.4, PZ0);
  // water cooler
  put(11.25, 0, 15.75, 11.75, 1.0, 16.25, 0xd8dde3);
  put(11.35, 1.0, 15.85, 11.65, 1.45, 16.15, 0x6ec1ff);
  put(11.4, 0.78, 15.7, 11.6, 0.85, 15.75, C.metal);
  solid(11.25, 15.7, 11.75, PZ0);

  // ------------------------------------------------------------------ chairs / desks
  const chair = (x: number, z: number, backDir: 1 | -1, color: number) => {
    put(x - 0.21, 0.43, z - 0.21, x + 0.21, 0.49, z + 0.21, color);
    const b0 = backDir > 0 ? z + 0.15 : z - 0.21;
    put(x - 0.21, 0.49, b0, x + 0.21, 0.9, b0 + 0.06, color);
    put(x - 0.04, 0, z - 0.04, x + 0.04, 0.43, z + 0.04, C.metal);
  };

  // ------------------------------------------------------------------ CLASS 1
  {
    const room = ROOMS[0];
    for (const cz of [19.2, 21.6, 24.0, 26.4]) {
      for (const cx of [12.2, 14.9]) {
        put(cx - 0.8, 0.72, cz - 0.3, cx + 0.8, 0.78, cz + 0.3, C.wood);
        put(cx - 0.76, 0, cz - 0.25, cx - 0.7, 0.72, cz + 0.25, C.metal);
        put(cx + 0.7, 0, cz - 0.25, cx + 0.76, 0.72, cz + 0.25, C.metal);
        put(cx - 0.7, 0.35, cz + 0.24, cx + 0.7, 0.7, cz + 0.27, C.woodDark);
        put(cx - 0.55, 0.78, cz - 0.1, cx - 0.2, 0.82, cz + 0.12, pick(BOOK_COLORS));
        put(cx + 0.2, 0.78, cz - 0.1, cx + 0.55, 0.82, cz + 0.12, pick(BOOK_COLORS));
        chair(cx - 0.42, cz - 0.75, -1, C.blue);
        chair(cx + 0.42, cz - 0.75, -1, C.blue);
        solid(cx - 0.8, cz - 1.05, cx + 0.8, cz + 0.3, 0.78); // double desk
      }
    }
    // teacher's desk and chair, with a globe, books and an apple
    put(12.65, 0.72, 29.1, 14.45, 0.78, 29.9, C.woodDark);
    put(12.65, 0, 29.1, 13.3, 0.72, 29.9, C.wood);
    put(14.35, 0, 29.15, 14.43, 0.72, 29.85, C.metal);
    put(13.85, 0.78, 29.35, 14.15, 1.08, 29.65, 0x3a7ad3);
    put(12.8, 0.78, 29.3, 13.2, 0.84, 29.65, 0xc0392b);
    put(14.2, 0.78, 29.5, 14.3, 0.88, 29.6, 0xd33a3a);
    chair(13.55, 30.5, 1, 0x8a2f2f);
    solid(12.6, 29.05, 14.5, 31.0, 0.78); // teacher's desk
    // blackboard
    put(11.4, 1.0, IZ1 - 0.12, 15.7, 2.8, IZ1, C.woodDark);
    put(11.4, 0.95, IZ1 - 0.2, 15.7, 1.0, IZ1 - 0.1, C.stone); // chalk tray
    sign('board', 4.0, 1.5, room.cx, 1.9, IZ1 - 0.15, 'n');
    // cupboard in the corner and a bulletin board on the divider
    put(IX0 + 0.05, 0, 17.2, IX0 + 0.55, 1.9, 18.6, C.woodDark);
    put(IX0 + 0.55, 0.1, 17.25, IX0 + 0.58, 1.8, 17.9, C.wood);
    put(IX0 + 0.55, 0.1, 17.95, IX0 + 0.58, 1.8, 18.55, C.wood);
    solid(IX0 + 0.05, 17.2, IX0 + 0.58, 18.6);
    put(DIV[0][0] - 0.06, 1.3, 19, DIV[0][0], 2.5, 21.4, C.cork);
    for (let n = 0; n < 6; n++) {
      const z = 19.15 + rand() * 1.9;
      const y = 1.4 + rand() * 0.8;
      put(DIV[0][0] - 0.09, y, z, DIV[0][0] - 0.06, y + 0.35, z + 0.3, pick(PAPER_COLORS));
    }
  }

  // ------------------------------------------------------------------ LIBRARY
  {
    const bookcase = (face: number, dir: 1 | -1, z0: number, z1: number) => {
      const xa = (d: number) => face + dir * d;
      const xmin = (a: number, b: number) => Math.min(xa(a), xa(b));
      const xmax = (a: number, b: number) => Math.max(xa(a), xa(b));
      put(xmin(0, 0.04), 0, z0, xmax(0, 0.04), 2.4, z1, C.woodDark); // back
      put(xmin(0, 0.45), 0, z0, xmax(0, 0.45), 2.4, z0 + 0.05, C.woodDark); // ends
      put(xmin(0, 0.45), 0, z1 - 0.05, xmax(0, 0.45), 2.4, z1, C.woodDark);
      for (const y of [0.05, 0.62, 1.19, 1.76, 2.36]) put(xmin(0, 0.45), y, z0, xmax(0, 0.45), y + 0.04, z1, C.woodDark);
      for (const y of [0.09, 0.66, 1.23, 1.8]) {
        let z = z0 + 0.1;
        while (z < z1 - 0.15) {
          const w = Math.min(z1 - 0.1 - z, 0.25 + rand() * 0.3);
          const h = 0.3 + rand() * 0.14;
          put(xmin(0.06, 0.38), y, z, xmax(0.06, 0.38), y + h, z + w, pick(BOOK_COLORS));
          z += w + (rand() < 0.3 ? 0.18 : 0.02);
        }
      }
      solid(xmin(0, 0.45), z0, xmax(0, 0.45), z1);
    };
    bookcase(DIV[0][1], 1, 17.5, 22.5);
    bookcase(DIV[0][1], 1, 23.5, 28.5);
    bookcase(DIV[1][0], -1, 17.5, 22.5);
    bookcase(DIV[1][0], -1, 23.5, 28.5);
    for (const cz of [21, 26]) {
      put(18.8, 0.72, cz - 0.5, 21.2, 0.78, cz + 0.5, C.wood);
      for (const [lx, lz] of [[18.85, cz - 0.45], [21.05, cz - 0.45], [18.85, cz + 0.35], [21.05, cz + 0.35]]) put(lx, 0, lz, lx + 0.1, 0.72, lz + 0.1, C.metal);
      put(19.3, 0.78, cz - 0.25, 19.7, 0.83, cz + 0.05, pick(BOOK_COLORS));
      put(20.3, 0.78, cz - 0.1, 20.7, 0.83, cz + 0.2, pick(BOOK_COLORS));
      put(20.4, 0.83, cz - 0.05, 20.8, 0.88, cz + 0.25, pick(BOOK_COLORS));
      for (const x of [19.4, 20.6]) {
        chair(x, cz - 0.9, -1, 0x8a2f2f);
        chair(x, cz + 0.9, 1, 0x8a2f2f);
      }
      solid(18.7, cz - 1.2, 21.3, cz + 1.2, 0.78); // reading table
    }
  }

  // ------------------------------------------------------------------ COMPUTER LAB
  {
    const bench = (wall: number, dir: 1 | -1) => {
      const xa = (d: number) => wall + dir * d;
      const lo = (a: number, b: number) => Math.min(xa(a), xa(b));
      const hi = (a: number, b: number) => Math.max(xa(a), xa(b));
      put(lo(0, 0.8), 0.72, 17.6, hi(0, 0.8), 0.78, 28.8, 0xe8e6df);
      for (const z of [17.7, 23.15, 28.65]) put(lo(0.7, 0.76), 0, z, hi(0.7, 0.76), 0.72, z + 0.1, C.metal);
      for (const z of [18.6, 20.9, 23.2, 25.5, 27.8]) {
        put(lo(0.05, 0.2), 0.85, z - 0.3, hi(0.05, 0.2), 1.3, z + 0.3, C.dark); // monitor
        lit(lo(0.2, 0.23), 0.9, z - 0.26, hi(0.2, 0.23), 1.26, z + 0.26, 0x4fc3f7); // screen
        put(lo(0.1, 0.16), 0.78, z - 0.08, hi(0.1, 0.16), 0.85, z + 0.08, C.metal);
        put(lo(0.35, 0.65), 0.78, z - 0.18, hi(0.35, 0.65), 0.81, z + 0.18, 0xd0d0d0); // keyboard
        put(lo(0.65, 1.1), 0.43, z - 0.22, hi(0.65, 1.1), 0.49, z + 0.22, 0x333b4a); // chair seat
        put(lo(1.06, 1.12), 0.49, z - 0.22, hi(1.06, 1.12), 0.95, z + 0.22, 0x333b4a);
        put(lo(0.83, 0.92), 0, z - 0.04, hi(0.83, 0.92), 0.43, z + 0.04, C.metal);
      }
      solid(lo(0, 1.12), 17.6, hi(0, 1.12), 28.8);
    };
    bench(DIV[1][1], 1);
    bench(IX1, -1);
    // whiteboard on the south wall
    put(25, 1.15, IZ1 - 0.08, 28, 2.45, IZ1, C.stone);
    put(25.05, 1.2, IZ1 - 0.11, 27.95, 2.4, IZ1 - 0.08, 0xfafafa);
    put(25.5, 1.8, IZ1 - 0.14, 26.5, 1.86, IZ1 - 0.11, 0x2f6fb5);
    put(25.5, 1.6, IZ1 - 0.14, 27.2, 1.66, IZ1 - 0.11, 0xd33a3a);
  }

  return { stat, glow, signs, colliders, rect: [X0, Z0, X1, Z1] };
}
