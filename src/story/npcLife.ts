/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * NPC LIFE SCRIPT: the people of Block City live by a written daily plan, they do not roam at random.
 * Every citizen has a name, a home, a workplace and a few other places, and a list of "at HH:MM leave for PLACE" lines. Where a citizen is
 * at any hour is a pure function of the hour of the day (`lifeAt`): at home (indoors: not shown), walking along the sidewalks from one
 * place to the next at a normal pace, or standing at a place (at work, on a bench, on a corner). Same hour, same place, every day,
 * and nothing in it is random. Pure numbers, no three.js; the pedestrians in CityBuilder.ts follow it; Docs/npc-life.md is the readable script.
 *
 * Places are street corners (the crossing points of the sidewalks), written as grid cell + corner: `N(a, b, 'ne')` is the north-east
 * corner of the crossing of avenue x = 40a with avenue z = 40b, 6.6 m off both avenue centres. Walking between two corners goes along
 * the sidewalks only (first along the row, then along the column), so a person never cuts through a building.
 *
 * Time: the game day lasts 15 minutes of real time (StoryDirector), so one game hour is 37.5 s. People walk 1.4 m/s, so a 100 m walk takes
 * about 1.9 game hours: homes and workplaces are close together (the test keeps every walk short enough to be finished before the next one starts).
 */

export const DAY_SECONDS = 900;
export const SECONDS_PER_HOUR = DAY_SECONDS / 24;
export const WALK_SPEED = 1.4;
/** Distance of the sidewalk line from the avenue centre (CITY.roadHalf + 1.6). */
const SIDEWALK = 6.6;
const SPACING = 40;
/** Corner cells are kept this far from the map edge (|a|, |b| <= MAX_CELL) so nobody lives outside the wall. */
export const MAX_CELL = 6;

export type Corner = 'ne' | 'nw' | 'se' | 'sw';
export interface Place {
  id: string;
  label: string;
  x: number;
  z: number;
  /** The way a person stands there (radians, the same convention as the actors: 0 = looks toward -z). */
  yaw: number;
  /** What he does while standing here: `home` = indoors (not shown), `work` = busy (waiting pose), `idle` = just stands. */
  kind: 'home' | 'work' | 'idle';
  /** The cell numbers the place was made from (for the tests). */
  cell: [number, number];
}

const CORNER: Record<Corner, [number, number]> = { ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] };

/** A corner place: the (corner) of the crossing of avenues x = 40a and z = 40b. `face` turns the person toward the crossing. */
export function N(id: string, label: string, a: number, b: number, corner: Corner, kind: Place['kind'] = 'idle'): Place {
  const [sx, sz] = CORNER[corner];
  const x = a * SPACING + sx * SIDEWALK;
  const z = b * SPACING + sz * SIDEWALK;
  // looks toward the middle of the crossing
  const yaw = Math.atan2(sx, sz);
  return { id, label, x, z, yaw, kind, cell: [a, b] };
}

export interface Stop {
  /** Game hour (0..24) at which the person leaves the place he is at. */
  at: number;
  /** The place he walks to. */
  to: Place;
}

export interface Citizen {
  id: string;
  name: string;
  /** What he is, for the script and for the dialogue. */
  role: string;
  female: boolean;
  /** The colour of the top (any 0xRRGGBB). */
  top: number;
  /** The first line: where he is at 00:00 when the day starts (always where his last walk of the day ends). */
  plan: Stop[];
}

const h = (id: string, label: string, a: number, b: number, c: Corner) => N(id, label, a, b, c, 'home');

// ---- places (every place is one corner, so every walk is along the sidewalks) -------------------------------------------------------
export const PLACES = {
  // Courier Depot (west of the centre at x -160, z 0), Car Garage (south-west), School, Helipad, Airport gate
  depot: N('depot', 'Courier Depot', -4, 0, 'ne', 'work'),
  garage: N('garage', 'Car Garage', -6, -6, 'se', 'work'),
  school: N('school', 'School gate', 0, 0, 'se', 'work'),
  helipad: N('helipad', 'Helipad', 3, -2, 'sw', 'work'),
  airport: N('airport', 'Airport gate', 0, 4, 'nw', 'work'),
  // meeting places
  plaza: N('plaza', 'Corner plaza', -1, -1, 'se'),
  yard: N('yard', 'Garage street corner', -5, -5, 'sw'),
  bench: N('bench', 'Park bench', 1, 1, 'nw'),
  corner: N('corner', 'Dogs corner', -2, -2, 'ne'),
  cafe: N('cafe', 'Cafe corner', -3, 1, 'nw'),
  shop: N('shop', 'Shop', 2, 1, 'se', 'work'),
  track: N('track', 'Park track', 1, 2, 'ne'),
};

export const HOMES = {
  mia: h('home-mia', 'Mia\'s home', -5, 1, 'se'),
  rose: h('home-rose', 'Rose\'s home', 1, 0, 'ne'),
  malik: h('home-malik', 'Malik\'s home', -5, -5, 'ne'),
  kite: h('home-kite', 'Kite\'s home', 1, 4, 'ne'),
  fang: h('home-fang', 'Fang\'s home', -2, -3, 'se'),
  dog: h('home-dog', 'Dog\'s home', -3, -2, 'se'),
  jogger: h('home-jogger', 'Jogger\'s home', 2, 2, 'sw'),
  guard: h('home-guard', 'Guard\'s home', 4, -2, 'se'),
  oldman: h('home-oldman', 'Old man\'s home', 0, 1, 'sw'),
  student1: h('home-student1', 'Student\'s home', 1, 1, 'se'),
  student2: h('home-student2', 'Student\'s home', 2, 0, 'sw'),
  baker: h('home-baker', 'Baker\'s home', -3, 2, 'sw'),
};

/**
 * THE SCRIPT. Each line: at that hour the person leaves where he is for the place. The last line brings him home for the night.
 * (`at` must grow from line to line and may pass 24 = after midnight, 26.5 is 02:30 the next night; the whole plan fits in 24 hours.)
 */
export const CITIZENS: Citizen[] = [
  { id: 'mia', name: 'Mia', role: 'Courier Depot dispatcher', female: true, top: 0xe05a5a, plan: [
    { at: 7.5, to: PLACES.depot }, { at: 17.5, to: PLACES.cafe }, { at: 19.5, to: HOMES.mia },
  ] },
  { id: 'rose', name: 'Teacher Rose', role: 'teacher at the School', female: true, top: 0x58b368, plan: [
    { at: 7, to: PLACES.school }, { at: 16, to: PLACES.shop }, { at: 19.5, to: HOMES.rose },
  ] },
  { id: 'malik', name: 'Malik', role: 'mechanic at the Car Garage', female: false, top: 0x4a90d9, plan: [
    { at: 7.5, to: PLACES.garage }, { at: 18, to: PLACES.yard }, { at: 19.5, to: HOMES.malik },
  ] },
  { id: 'kite', name: 'Kite', role: 'pilot at the Airport', female: false, top: 0xf0c040, plan: [
    { at: 8.5, to: PLACES.airport }, { at: 18.5, to: HOMES.kite },
  ] },
  { id: 'fang', name: 'Fang', role: 'leader of the Velvet Dogs', female: false, top: 0xb03030, plan: [
    { at: 12, to: PLACES.corner }, { at: 26.5, to: HOMES.fang },
  ] },
  { id: 'dog', name: 'Dog', role: 'Velvet Dogs crew', female: false, top: 0x802020, plan: [
    { at: 13, to: PLACES.corner }, { at: 26, to: HOMES.dog },
  ] },
  { id: 'jogger', name: 'Jogger', role: 'runs the park track at dawn', female: true, top: 0xb06ad0, plan: [
    { at: 5.5, to: PLACES.track }, { at: 7, to: PLACES.bench }, { at: 8.5, to: HOMES.jogger },
  ] },
  { id: 'guard', name: 'Night guard', role: 'guards the Helipad at night', female: false, top: 0x3a4a6a, plan: [
    { at: 19, to: PLACES.helipad }, { at: 29, to: HOMES.guard },
  ] },
  { id: 'oldman', name: 'Old Samir', role: 'sits on the park bench all day', female: false, top: 0x9a7a4a, plan: [
    { at: 9, to: PLACES.bench }, { at: 17, to: HOMES.oldman },
  ] },
  { id: 'student1', name: 'Student Noor', role: 'student, School then the bench', female: true, top: 0xf08a3c, plan: [
    { at: 7.5, to: PLACES.school }, { at: 15, to: PLACES.bench }, { at: 18, to: HOMES.student1 },
  ] },
  { id: 'student2', name: 'Student Ravi', role: 'student, School then the shop', female: false, top: 0x40a0a0, plan: [
    { at: 7.5, to: PLACES.school }, { at: 15, to: PLACES.shop }, { at: 17.5, to: HOMES.student2 },
  ] },
  { id: 'baker', name: 'Baker Lila', role: 'bakes at the cafe corner', female: true, top: 0xd08aa0, plan: [
    { at: 5, to: PLACES.cafe }, { at: 14, to: HOMES.baker },
  ] },
];

/** The walk from place A to place B along the sidewalks: along the row of A to the column of B, then along the column. */
export function route(a: Place, b: Place): [number, number][] {
  const pts: [number, number][] = [[a.x, a.z]];
  if (a.x !== b.x && a.z !== b.z) pts.push([b.x, a.z]);
  if (a.x !== b.x || a.z !== b.z) pts.push([b.x, b.z]);
  return pts;
}

export function routeLength(pts: [number, number][]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len;
}

/** Game hours a walk of `len` metres takes. */
export const walkHours = (len: number) => len / WALK_SPEED / SECONDS_PER_HOUR;

export interface Life {
  /** False: indoors (at home), not shown. */
  visible: boolean;
  x: number;
  z: number;
  /** Heading as a direction vector (the way he faces / walks). */
  dx: number;
  dz: number;
  /** True while walking. */
  moving: boolean;
  place: Place;
  /** What he does now. */
  doing: 'home' | 'walk' | 'work' | 'idle';
  /** The place he walks to, while walking. */
  heading: Place | null;
}

/** The citizen's start place of the day: where his last walk ends. */
export const homePlace = (c: Citizen) => c.plan[c.plan.length - 1].to;

/** Where the citizen is, and what he does, at this game hour (0..24). */
export function lifeAt(c: Citizen, hour: number): Life {
  const hh = ((hour % 24) + 24) % 24;
  const n = c.plan.length;
  // the line whose hour came last (hours of the lines may run past 24 = after midnight; the day wraps)
  let i = 0;
  let since = Infinity;
  for (let k = 0; k < n; k++) {
    const s = (((hh - c.plan[k].at) % 24) + 24) % 24;
    if (s < since) {
      since = s;
      i = k;
    }
  }
  const stop = c.plan[i];
  const from = c.plan[(i + n - 1) % n].to;
  const pts = route(from, stop.to);
  const len = routeLength(pts);
  const walked = since * SECONDS_PER_HOUR * WALK_SPEED;
  if (walked >= len) {
    const p = stop.to;
    return { visible: p.kind !== 'home', x: p.x, z: p.z, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw), moving: false, place: p, doing: p.kind === 'home' ? 'home' : p.kind, heading: null };
  }
  // along the polyline
  let left = walked;
  for (let k = 1; k < pts.length; k++) {
    const sl = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    if (left <= sl || k === pts.length - 1) {
      const f = sl > 0 ? Math.min(1, left / sl) : 1;
      const dx = sl > 0 ? (pts[k][0] - pts[k - 1][0]) / sl : 0;
      const dz = sl > 0 ? (pts[k][1] - pts[k - 1][1]) / sl : 1;
      return {
        visible: true,
        x: pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f,
        z: pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f,
        dx,
        dz,
        moving: true,
        place: from,
        doing: 'walk',
        heading: stop.to,
      };
    }
    left -= sl;
  }
  return { visible: false, x: from.x, z: from.z, dx: 0, dz: 1, moving: false, place: from, doing: 'idle', heading: null };
}
