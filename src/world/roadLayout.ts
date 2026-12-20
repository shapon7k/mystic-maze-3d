/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RoadClass } from './worldPlan';

/**
 * The HAND LAYOUT of the island roads (session S3 of Docs/city-map-plan.md). Pure data, no three.js.
 *
 * These are RAW roads: polylines that may touch or cross each other anywhere. `roadGraph.ts` cuts them at every touch and crossing and
 * turns the pieces into the connected graph (nodes = intersections, edges = pieces). A road that must NOT be cut in the middle is a
 * bridge (`bridge` set): it only meets other roads at its two ends.
 *
 * Order (as in the plan, Phase 2): (1) Downtown grid on the 40 m cell, (2) Industrial grid, (3) the big ring road, (4) the coastal road,
 * (5) roads to Port, Airport and Military Base, (6) winding streets for the Villa District and Hilltop, (7) the mountain pass.
 *
 * Rules the tests check: every point is on land and at least BEACH_BAND (14 m) inland; nothing crosses without a node or a bridge; every
 * crossing of the river is a bridge edge; every old site is within 20 m of a road.
 * Units are metres, x east, z south (north is -z).
 */

export type Pt = [number, number];

export interface RawRoad {
  name: string;
  cls: RoadClass;
  points: Pt[];
  bridge?: { height: number; rampLength: number };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Water that the roads must respect. The water itself is session S6 (src/world/water.ts): it must follow these axes.
// ---------------------------------------------------------------------------------------------------------------------------------

/** The river axis, north coast to south coast. It is exactly x = 360 between z = -230 and z = 230, where all the bridges are. */
export const RIVER_AXIS: readonly Pt[] = [[378, -540], [368, -420], [360, -300], [360, -230], [360, 230], [366, 330], [380, 430], [392, 480]];
/** Half the water width of the river (metres): the water is 20 m wide. */
export const RIVER_HALF_WIDTH = 10;
/** The lake of the plan (near +540, -246), as a circle. No road comes closer than its radius plus the beach band. */
export const LAKE_HINT = { x: 540, z: -246, radius: 36 } as const;
/** Every bridge: a deck 5 m above the ground, ramps of 24 m (plan Phase 3). The bridge edge is 80 m long (40 m each side of the axis). */
export const BRIDGE = { height: 5, rampLength: 24 } as const;

// ---------------------------------------------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------------------------------------------

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * A smooth curve through the given points (uniform Catmull-Rom), with a new point about every `step` metres. The given points stay exactly
 * where they are, so a junction that is written as one of them is exact.
 */
export function curve(pts: Pt[], step = 8): Pt[] {
  if (pts.length < 3) return pts.map(([x, z]) => [x, z] as Pt);
  const out: Pt[] = [[pts[0][0], pts[0][1]]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 1; k <= n; k++) {
      if (k === n) {
        out.push([p2[0], p2[1]]);
        break;
      }
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([r2(f(p0[0], p1[0], p2[0], p3[0])), r2(f(p0[1], p1[1], p2[1], p3[1]))]);
    }
  }
  return out;
}

const raw: RawRoad[] = [];
const add = (name: string, cls: RoadClass, points: Pt[]) => raw.push({ name, cls, points });
const addCurve = (name: string, cls: RoadClass, pts: Pt[]) => raw.push({ name, cls, points: curve(pts) });
const addBridge = (name: string, cls: RoadClass, z: number) => raw.push({ name, cls, points: [[320, z], [400, z]], bridge: { ...BRIDGE } });
const range = (a: number, b: number, step: number) => {
  const r: number[] = [];
  for (let v = a; v <= b + 1e-9; v += step) r.push(v);
  return r;
};

// ---------------------------------------------------------------------------------------------------------------------------------
// (1) Downtown: the grid of the old city on the 40 m cell (roads on every multiple of 40), 14 x 9 blocks. Every old site stays valid.
// ---------------------------------------------------------------------------------------------------------------------------------
const DT_X = range(-200, 320, 40);
const DT_Z = range(-160, 160, 40);
for (const x of DT_X) add(`downtown x=${x}`, 'avenue', [[x, -160], [x, 160]]);
for (const z of DT_Z) add(`downtown z=${z}`, 'avenue', [[-200, z], [320, z]]);

// ---------------------------------------------------------------------------------------------------------------------------------
// (2) Industrial Area: a smaller 40 m grid east of the river, reached over the river by avenue bridges.
// ---------------------------------------------------------------------------------------------------------------------------------
const IN_X = range(440, 600, 40);
const IN_Z = range(-120, 80, 40);
for (const x of IN_X) add(`industrial x=${x}`, 'avenue', [[x, -120], [x, 80]]);
/** The east end of every industrial avenue is a point of the ring road (written below as the same numbers). */
const RING_EAST: Pt[] = [[680, -190], [692, -120], [690, -80], [682, -40], [672, 0], [660, 40], [648, 80], [618, 125], [572, 168], [540, 195]];
const ringAt = (z: number) => RING_EAST.find((p) => p[1] === z)!;
for (const z of IN_Z) add(`industrial z=${z}`, 'avenue', [[440, z], ringAt(z)]);
// the avenue bridges (z = -80 and 80): the downtown avenue, the bridge, then the avenue into the industrial grid
addBridge('bridge avenue z=-80', 'avenue', -80);
addBridge('bridge avenue z=80', 'avenue', 80);
add('industrial link z=-80', 'avenue', [[400, -80], [440, -80]]);
add('industrial link z=80', 'avenue', [[400, 80], [440, 80]]);

// ---------------------------------------------------------------------------------------------------------------------------------
// (3) The big ring road (highway, 14 m) around Downtown and the Industrial Area. West leg, north leg, bridge, east leg, south leg, bridge.
// ---------------------------------------------------------------------------------------------------------------------------------
const RING_NW: Pt = [-258, -190];
addCurve('ring west', 'highway', [RING_NW, [-258, -100], [-258, -8], [-258, 50], [-240, 85], [-212, 124], [-200, 160], [-200, 195]]);
add('ring north', 'highway', [RING_NW, [320, -190]]);
addBridge('bridge ring north', 'highway', -190);
add('ring north east', 'highway', [[400, -190], [680, -190]]);
addCurve('ring east', 'highway', RING_EAST);
add('ring south', 'highway', [[-200, 195], [320, 195]]);
addBridge('bridge ring south', 'highway', 195);
add('ring south east', 'highway', [[400, 195], [540, 195]]);
// links between the downtown grid and the ring, and between the industrial grid and the ring
for (const x of [-200, 40, 320]) add(`link north x=${x}`, 'avenue', [[x, -160], [x, -190]]);
for (const x of [40, 160, 320]) add(`link south x=${x}`, 'avenue', [[x, 160], [x, 195]]);
for (const x of [440, 600]) add(`link industrial north x=${x}`, 'avenue', [[x, -120], [x, -190]]);
add('link industrial south x=440', 'avenue', [[440, 80], [440, 195]]);

// ---------------------------------------------------------------------------------------------------------------------------------
// (4) The coastal road (highway): from the ring over the beach headland and along the south coast to the Military Base road and the Airport.
// ---------------------------------------------------------------------------------------------------------------------------------
addCurve('coastal road', 'highway', [[540, 195], [525, 245], [505, 295], [470, 335], [440, 365], [413, 380]]);
// the river reaches the south coast near x = 373: the coastal road crosses it on a fifth bridge (80 m, centred on the axis at z = 380)
raw.push({ name: 'bridge coastal road', cls: 'highway', points: [[333, 380], [413, 380]], bridge: { ...BRIDGE } });
addCurve('coastal road south', 'highway', [[333, 380], [260, 395], [165, 395]]);
addCurve('coastal road west', 'highway', [[165, 395], [60, 398], [-60, 395], [-140, 385], [-200, 360], [-215, 290], [-215, 240], [-200, 195]]);

// ---------------------------------------------------------------------------------------------------------------------------------
// (5) Roads to the Port, the Airport and the Military Base (service, 6 m; the way in is a street)
// ---------------------------------------------------------------------------------------------------------------------------------
// Port: a spine from the ring to the quay and a small grid of yards.
add('port spine', 'street', [[-258, -8], [-440, -8]]);
add('port yard north', 'service', [[-430, -80], [-300, -80]]);
add('port yard south', 'service', [[-430, 64], [-300, 64]]);
for (const x of [-400, -340]) add(`port yard x=${x}`, 'service', [[x, -80], [x, 64]]);
// Airport: from the south-west corner of the ring, along the peninsula (the terminal is at the zone centre)
addCurve('airport road', 'street', [[-215, 290], [-260, 292], [-320, 292], [-378, 292]]);
add('airport apron', 'service', [[-378, 292], [-540, 292]]);
add('airport gate north', 'service', [[-378, 292], [-378, 240]]);
add('airport gate south', 'service', [[-378, 292], [-378, 345]]);
// Military Base: from the south ring down to the gate at the middle of the base and on to the coastal road
add('base road', 'street', [[160, 195], [160, 395]]);
add('base yard', 'service', [[60, 292], [260, 292]]);

// ---------------------------------------------------------------------------------------------------------------------------------
// (6) The Villa District (winding streets; the old Car Garage and Safe House stand on its main street) and Hilltop.
// ---------------------------------------------------------------------------------------------------------------------------------
addCurve('villa stem', 'street', [RING_NW, [-262, -222], [-258, -252]]);
addCurve('villa main', 'street', [[-340, -262], [-300, -254], [-258, -252], [-220, -252], [-185, -258], [-150, -275]]);
addCurve('villa loop', 'street', [[-300, -254], [-312, -292], [-292, -332], [-250, -352], [-208, -342], [-190, -300], [-185, -258]]);
addCurve('villa west', 'street', [[-340, -262], [-375, -290], [-385, -330], [-355, -362], [-312, -292]]);
addCurve('hill stem', 'street', [[120, -190], [135, -225], [170, -255], [215, -275], [245, -300]]);
addCurve('hill loop', 'street', [[245, -300], [290, -320], [300, -360], [270, -395], [225, -390], [195, -360], [190, -325]]);
addCurve('hill back', 'street', [[190, -325], [185, -290], [170, -255]]);

// (7) The mountain pass: from the end of the Villa District over the foot of the mountains to Hilltop.
addCurve('mountain pass', 'street', [[-150, -275], [-120, -312], [-90, -352], [-50, -388], [0, -412], [50, -402], [100, -377], [150, -347], [190, -325]]);

/** The raw roads in the order above. */
export const RAW_ROADS: readonly RawRoad[] = raw;

/**
 * Points on the roads where the later sessions hang the districts' set pieces (S8, S9): the gates of the Port, the Airport and the Military
 * Base, and the middle of the Villa District and Hilltop. Each is exactly a node of the graph (the tests check it).
 */
export const ROAD_GATES = {
  port: [-340, -8] as Pt,
  airport: [-378, 292] as Pt,
  military: [160, 292] as Pt,
  villas: [-258, -252] as Pt,
  hills: [190, -325] as Pt,
  /** Where the old city centre is: the crossing in front of the school. */
  downtown: [40, 40] as Pt,
} as const;
