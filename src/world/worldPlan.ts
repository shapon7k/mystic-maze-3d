/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The WorldPlan: the island as pure data (no three.js). One source for the 3D ground, the roads, the lots, the minimap and the big 2D map.
 * See Docs/city-map-plan.md (sections 2, 3 and 9.8). Units are metres. The centre of the island is (0, 0); x grows to the east, z grows to
 * the SOUTH (north is -z, as in the reference picture Docs/images/city-map-reference.png and as in the old city, where the airport is at +z).
 *
 * The shared types below are the contracts of the 10 work sessions (Docs/city-map-plan.md 9.8): change a name only with a note in a Handoff.
 */

export const WORLD = {
  width: 1600,
  depth: 1120,
  /** One streaming cell (as in the old city). */
  cell: 40,
  cellsX: 40,
  cellsZ: 28,
  minX: -800,
  maxX: 800,
  minZ: -560,
  maxZ: 560,
} as const;

/** What a place of the island is (`terrain.zoneAt`). `sea` is every point that is not land. */
export type Zone =
  | 'downtown'
  | 'industrial'
  | 'port'
  | 'airport'
  | 'military'
  | 'villas'
  | 'hills'
  | 'mountain'
  | 'forest'
  | 'beach'
  | 'lighthouse'
  | 'sea';

export const ZONES: readonly Zone[] = [
  'downtown', 'industrial', 'port', 'airport', 'military', 'villas', 'hills', 'mountain', 'forest', 'beach', 'lighthouse', 'sea',
];

/** Display names (original names; the reference picture's "Richman" and "Vinewood" are Villa District and Hilltop). */
export const ZONE_NAMES: Record<Zone, string> = {
  downtown: 'Downtown',
  industrial: 'Industrial Area',
  port: 'Port',
  airport: 'Airport',
  military: 'Military Base',
  villas: 'Villa District',
  hills: 'Hilltop',
  mountain: 'Mountains',
  forest: 'Forest',
  beach: 'Beach',
  lighthouse: 'Lighthouse Island',
  sea: 'Sea',
};

/** Road classes and their widths in metres (the S3 graph and the S4 meshes use these). */
export type RoadClass = 'avenue' | 'highway' | 'street' | 'service';
export const ROAD_WIDTH: Record<RoadClass, number> = { avenue: 10, highway: 14, street: 8, service: 6 };

export interface RoadNode {
  id: number;
  x: number;
  z: number;
}

export interface RoadEdge {
  id: number;
  a: number;
  b: number;
  cls: RoadClass;
  /** The polyline between the two nodes, curves included (first = node a, last = node b). */
  points: [number, number][];
  bridge?: { height: number; rampLength: number };
}

export interface WaterBody {
  id: string;
  kind: 'river' | 'lake' | 'sea';
  polygon: [number, number][];
  depth: number;
}

/** A place where a building may stand (S7). An axis-aligned rectangle. */
export interface Lot {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** The side that faces the street, in degrees. */
  facing: 0 | 90 | 180 | 270;
  zone: Zone;
  /** A named site (school, hospital, garage ...). */
  site?: string;
  minH: number;
  maxH: number;
}

/** The Player Home and the place where a new game starts: in Downtown, at the middle of the island. */
export const START = { x: 0, z: 0 } as const;

/** The coast sand band in metres: land closer than this to the sea is beach (and slopes gently into the sea). */
export const BEACH_BAND = 14;

// ---------------------------------------------------------------------------------------------------------------------------------
// The island, from the reference picture. The points below are PICTURE pixels (1536 x 1024) read off Docs/images/city-map-reference.png,
// clockwise from the north-west; `fromPicture` turns them into metres. The coast gets a few deterministic bumps (`bumpy`).
// ---------------------------------------------------------------------------------------------------------------------------------

/** Picture pixel to world metres (the picture is stretched 1536 x 1024 -> 1600 x 1120 m). */
export function fromPicture(px: number, py: number): [number, number] {
  return [(px / 1536 - 0.5) * WORLD.width, (py / 1024 - 0.5) * WORLD.depth];
}

const MAIN_COAST_PX: [number, number][] = [
  // north coast, west to east
  [440, 95], [520, 55], [620, 30], [740, 12], [860, 18], [980, 8], [1080, 22], [1190, 50], [1300, 80], [1400, 130],
  // east coast
  [1470, 200], [1495, 290], [1500, 390], [1480, 470], [1450, 550], [1400, 630], [1330, 690],
  // the beach headland in the south-east
  [1300, 740], [1325, 790], [1285, 855],
  // south coast, east to west
  [1200, 885], [1110, 905], [1020, 925], [930, 935], [840, 930], [740, 910], [640, 895], [520, 885], [400, 880], [290, 880], [200, 870],
  // the airport peninsula in the south-west
  [140, 830], [125, 780], [160, 705], [200, 685],
  // the sea inlet between the airport and the port (it opens to the west)
  [330, 675], [430, 672], [500, 666], [528, 646], [505, 622], [430, 620], [330, 636],
  // the port peninsula, then the west coast of the Villa District up to the start
  [285, 600], [270, 520], [285, 430], [320, 385], [345, 330], [315, 270], [300, 235], [325, 190], [365, 150], [410, 115],
];

const LIGHTHOUSE_ISLET_PX: [number, number][] = [
  [1400, 775], [1420, 752], [1450, 745], [1482, 755], [1492, 778], [1478, 802], [1448, 812], [1415, 802],
];

/** Small deterministic random numbers (the coast is the same on every run). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Splits every side into pieces of about `step` metres and moves each new point a little sideways: a natural, not a straight, coast. */
function bumpy(poly: [number, number][], step: number, amp: number, seed: number): [number, number][] {
  const rnd = seeded(seed);
  const out: [number, number][] = [];
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    out.push([ax, az]);
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / step);
    const nx = -(bz - az) / (len || 1);
    const nz = (bx - ax) / (len || 1);
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1);
      const d = (rnd() - 0.5) * 2 * Math.min(amp, len / 8);
      out.push([ax + (bx - ax) * t + nx * d, az + (bz - az) * t + nz * d]);
    }
  }
  return out;
}

/** The main island (closed polygon, clockwise on a map with z down). */
export const ISLAND: readonly [number, number][] = bumpy(MAIN_COAST_PX.map(([x, y]) => fromPicture(x, y)), 45, 9, 11);
/** The small lighthouse island, in the sea south-east of the beach. */
export const LIGHTHOUSE_ISLET: readonly [number, number][] = bumpy(LIGHTHOUSE_ISLET_PX.map(([x, y]) => fromPicture(x, y)), 30, 3, 5);

/** An axis-aligned rectangle of a district [minX, maxX, minZ, maxZ] in metres. */
export type Rect = readonly [number, number, number, number];

/**
 * The districts as rectangles, read off the reference picture (section 3 of the plan). They do not overlap. Land outside every rectangle is
 * `forest`; land within BEACH_BAND of the sea is `beach` (not in the port and airport); the lighthouse islet is `lighthouse`.
 * Downtown is the 40 m grid of the old city, moved to the middle (560 x 360 m): the rest of the old 600 m square is not kept.
 */
export const ZONE_RECTS: readonly { zone: Zone; rect: Rect }[] = [
  { zone: 'downtown', rect: [-230, 330, -170, 190] },
  { zone: 'industrial', rect: [400, 650, -170, 115] },
  { zone: 'port', rect: [-455, -285, -110, 110] },
  { zone: 'airport', rect: [-600, -155, 200, 385] },
  { zone: 'military', rect: [0, 330, 205, 380] },
  { zone: 'villas', rect: [-420, -135, -385, -195] },
  { zone: 'hills', rect: [160, 440, -400, -200] },
  { zone: 'mountain', rect: [-130, 155, -520, -300] },
  { zone: 'beach', rect: [335, 560, 150, 370] },
];

/** The middle of every district: a point that is on land and inside the district (tests keep it so). */
export const DISTRICT_CENTRE: Record<Zone, [number, number]> = {
  downtown: [35, 10],
  industrial: [525, -28],
  port: [-370, -8],
  airport: [-378, 292],
  military: [165, 292],
  villas: [-278, -290],
  hills: [300, -300],
  mountain: [12, -410],
  forest: [60, -230],
  beach: [450, 260],
  lighthouse: [705, 288],
  sea: [-780, -500],
};
