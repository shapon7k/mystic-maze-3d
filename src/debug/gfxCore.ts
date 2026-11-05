/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Graphic bug logger: three.js-free core (types, overlap maths, report text).
 * Kept free of `three` so it can be unit-tested in plain Node (tests/gfxCore.test.ts).
 */

export type V3 = [number, number, number];
export type Axis = 0 | 1 | 2;
export const AXIS_NAME = ['x', 'y', 'z'] as const;

/** Depth-buffer sizes differ per phone; 24-bit is the usual, 16-bit shows up on weak Android GPUs. */
const DEPTH_STEPS = 16777216;

export interface GfxBox {
  center: V3;
  size: V3;
}

/** One side of a conflict: which surface, which block, which plane. */
export interface GfxFaceInfo {
  /** Texture file name (e.g. oxidized_cut_copper.png) or material name / colour. */
  material: string;
  /** Scene path, e.g. "TrialChambers > door1 > mesh". */
  path: string;
  /** The block (box) this face belongs to, when it could be worked out. */
  box: GfxBox | null;
  axis: 'x' | 'y' | 'z';
  /** Direction the face looks. */
  side: '+' | '-';
  /** Coordinate of the face along `axis`. */
  plane: number;
}

/**
 * zfight  = two different surfaces on the very same plane: sure to blink.
 * near    = planes closer than ~3 cm: blinks on weak GPUs / at a distance.
 * samemat = same material, overlapping on one plane (texture phase may differ).
 * manual  = marked by hand, no overlap found (shadow / light / texture issue?).
 * error   = a WebGL / three.js error or warning.
 */
export type GfxKind = 'zfight' | 'near' | 'samemat' | 'manual' | 'error';

export interface GfxContext {
  episode: string;
  title: string;
  scene: string;
  beat: number;
  beatInfo: string;
  objective: string | null;
  controlling: boolean;
  hero: [number, number];
  camera: V3;
  yaw: number;
  pitch: number;
}

export const EMPTY_CTX: GfxContext = {
  episode: '-',
  title: '-',
  scene: '-',
  beat: -1,
  beatInfo: '',
  objective: null,
  controlling: false,
  hero: [0, 0],
  camera: [0, 0, 0],
  yaw: 0,
  pitch: 0,
};

export type GfxSource = 'auto' | 'pick' | 'scan' | 'audit' | 'error';

export interface GfxBugEntry {
  id: string;
  /** ISO time. */
  time: string;
  source: GfxSource;
  kind: GfxKind;
  /** How many times the same spot was seen again. */
  count: number;
  ctx: GfxContext;
  /** World position of the problem. */
  point: V3;
  /** Distance between the two planes (0 = exactly coplanar). */
  gap: number | null;
  a?: GfxFaceInfo;
  b?: GfxFaceInfo;
  note?: string;
  /** Small JPEG data URL (memory only, not saved to localStorage). */
  thumb?: string;
}

// ---------------------------------------------------------------- numbers

export const r3 = (n: number) => Math.round(n * 1000) / 1000;
export const r3v = (v: V3): V3 => [r3(v[0]), r3(v[1]), r3(v[2])];

/** Smallest depth difference the buffer can tell apart at `distance` (metres). */
export function depthResolution(distance: number, near: number, steps = DEPTH_STEPS): number {
  return (distance * distance) / (Math.max(near, 0.001) * steps);
}

/** Planes closer than this (at this distance) are surely a z-fight; a small floor keeps float noise out. */
export function exactEps(distance: number, near: number): number {
  return Math.max(0.0015, 2 * depthResolution(distance, near));
}

/** Planes closer than this may still blink on 16-bit depth / far away. */
export const NEAR_EPS = 0.03;

/** Low-discrepancy sequence: spreads scan rays evenly over the screen over time. */
export function halton(index: number, base: number): number {
  let f = 1;
  let r = 0;
  let i = index;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}

/** Same spot + same two materials = same bug. */
export function dedupeKey(p: V3, labelA: string, labelB: string, cell = 0.75): string {
  const [l1, l2] = labelA <= labelB ? [labelA, labelB] : [labelB, labelA];
  return `${Math.round(p[0] / cell)},${Math.round(p[1] / cell)},${Math.round(p[2] / cell)}|${l1}|${l2}`;
}

// ---------------------------------------------------------------- face overlap maths

/**
 * An axis-aligned face. `plane` is the coordinate along `axis`; `u*` / `v*` are the extents along the
 * other two axes in ascending axis order (axis 0 → y,z; axis 1 → x,z; axis 2 → x,y).
 * `sign` is the direction the face looks (+1 / -1).
 */
export interface Face<R = unknown> {
  axis: Axis;
  sign: 1 | -1;
  plane: number;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  /** Identifies the block the face belongs to (faces of one block never conflict with each other). */
  boxId: number;
  /** Material identity (same id = same material). */
  matId: string;
  ref: R;
}

export interface Overlap<R = unknown> {
  kind: 'zfight' | 'near' | 'samemat';
  /** The face on top (further along its normal) and the one under it. */
  outer: Face<R>;
  inner: Face<R>;
  gap: number;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

export interface OverlapOptions {
  nearEps?: number;
  exactEps?: number;
  /** Overlaps thinner than this (metres) are just touching edges. */
  minOverlap?: number;
}

/**
 * Finds faces that look the same way, lie on (nearly) the same plane and overlap in area.
 * Hidden faces (inside walls) are included: the caller checks visibility.
 */
export function findOverlaps<R>(faces: Face<R>[], opts: OverlapOptions = {}): Overlap<R>[] {
  const nearEps = opts.nearEps ?? NEAR_EPS;
  const exact = opts.exactEps ?? 0.0015;
  const minOv = opts.minOverlap ?? 0.002;
  const groups = new Map<number, Face<R>[]>();
  for (const f of faces) {
    const key = f.axis * 2 + (f.sign > 0 ? 1 : 0);
    let g = groups.get(key);
    if (!g) groups.set(key, (g = []));
    g.push(f);
  }
  const out: Overlap<R>[] = [];
  groups.forEach((g) => {
    g.sort((p, q) => p.plane - q.plane);
    for (let i = 0; i < g.length; i++) {
      const a = g[i];
      for (let j = i + 1; j < g.length; j++) {
        const b = g[j];
        const gap = b.plane - a.plane;
        if (gap > nearEps) break;
        if (a.boxId === b.boxId) continue;
        const u0 = Math.max(a.u0, b.u0);
        const u1 = Math.min(a.u1, b.u1);
        const v0 = Math.max(a.v0, b.v0);
        const v1 = Math.min(a.v1, b.v1);
        if (u1 - u0 <= minOv || v1 - v0 <= minOv) continue;
        const sameMat = a.matId === b.matId;
        if (sameMat && gap > exact) continue; // same texture a few cm apart: nothing to see
        const kind: Overlap<R>['kind'] = sameMat ? 'samemat' : gap <= exact ? 'zfight' : 'near';
        // outer = the one further out along its own normal
        const aOuter = a.sign > 0 ? false : true; // a has the smaller plane value
        out.push({ kind, outer: aOuter ? a : b, inner: aOuter ? b : a, gap, u0, u1, v0, v1 });
      }
    }
  });
  return out;
}

/** World-space point on the outer plane for fractions (fu, fv) of the overlap rectangle. */
export function overlapPoint<R>(o: Overlap<R>, fu: number, fv: number): V3 {
  const u = o.u0 + (o.u1 - o.u0) * fu;
  const v = o.v0 + (o.v1 - o.v0) * fv;
  const p: V3 = [0, 0, 0];
  const axis = o.outer.axis;
  const others = ([0, 1, 2] as Axis[]).filter((x) => x !== axis);
  p[axis] = o.outer.plane;
  p[others[0]] = u;
  p[others[1]] = v;
  return p;
}

/** Centre and four quarter points of the overlap, for visibility tests. */
export function overlapSamples<R>(o: Overlap<R>): V3[] {
  return [overlapPoint(o, 0.5, 0.5), overlapPoint(o, 0.25, 0.25), overlapPoint(o, 0.75, 0.25), overlapPoint(o, 0.25, 0.75), overlapPoint(o, 0.75, 0.75)];
}

/** Unit normal of a face. */
export function faceNormal(f: { axis: Axis; sign: 1 | -1 }): V3 {
  const n: V3 = [0, 0, 0];
  n[f.axis] = f.sign;
  return n;
}

// ---------------------------------------------------------------- report text

const f1 = (n: number) => (Math.round(n * 100) / 100).toString();
const v3s = (v: V3) => `(${f1(v[0])}, ${f1(v[1])}, ${f1(v[2])})`;

export function faceText(f: GfxFaceInfo): string {
  const box = f.box ? `block ${f1(f.box.size[0])}×${f1(f.box.size[1])}×${f1(f.box.size[2])} @ ${v3s(f.box.center)}` : 'block ?';
  return `${f.material} · ${box} · face ${f.side}${f.axis} at ${f.axis}=${r3(f.plane)} · ${f.path}`;
}

/** Plain-words suggestion for the fix; the developer (or the AI) still decides. */
export function fixHint(e: GfxBugEntry): string {
  if (e.kind === 'error') return 'A WebGL/three.js message: read the note; shader or context problems are not geometry bugs.';
  if (e.kind === 'manual') {
    return 'No overlapping faces here, so it is probably not z-fighting. Check: shadow acne (light.shadow.bias / normalBias), a light that pulses, a texture still loading, a transparent or alpha-tested material, or a very thin block.';
  }
  if (!e.a || !e.b) return '';
  const ax = e.a.axis;
  if (e.kind === 'samemat') {
    return `Two blocks of the same material overlap on ${ax}=${r3(e.a.plane)}. Usually harmless, but if the texture pattern jumps, remove the duplicate or shrink one block.`;
  }
  const idx = ax === 'x' ? 0 : ax === 'y' ? 1 : 2;
  const small = e.a.box && e.b.box ? (e.a.box.size[idx] <= e.b.box.size[idx] ? e.a : e.b) : e.a;
  const big = small === e.a ? e.b : e.a;
  return (
    `Two different surfaces share the ${ax}-plane ${ax}=${r3(e.a.plane)}. ` +
    `Make the decoration (${small.material}) stick out: add about +0.06 to its thickness along ${ax} (0.03 each side), or inset the other face (${big.material}); ` +
    `alternatively give the decoration material polygonOffset (factor -1, units -1).`
  );
}

const KIND_LABEL: Record<GfxKind, string> = {
  zfight: 'Z-FIGHT (same plane, will blink)',
  near: 'NEAR-PLANE (blinks on weak GPUs / far away)',
  samemat: 'SAME-MATERIAL OVERLAP',
  manual: 'MARKED BY HAND',
  error: 'WEBGL / THREE ERROR',
};

export function kindLabel(k: GfxKind): string {
  return KIND_LABEL[k];
}

export function formatEntry(e: GfxBugEntry, index: number): string {
  const L: string[] = [];
  L.push(`### #${index + 1} ${KIND_LABEL[e.kind]}`);
  L.push(`- Where: scene \`${e.ctx.scene}\` · episode \`${e.ctx.episode}\` (${e.ctx.title}) · beat ${e.ctx.beat}${e.ctx.beatInfo ? ` ${e.ctx.beatInfo}` : ''}`);
  if (e.ctx.objective) L.push(`- Objective on screen: "${e.ctx.objective}"`);
  L.push(`- Position: ${v3s(e.point)} · camera ${v3s(e.ctx.camera)} yaw ${f1(e.ctx.yaw)} pitch ${f1(e.ctx.pitch)} · hero (${f1(e.ctx.hero[0])}, ${f1(e.ctx.hero[1])})${e.ctx.controlling ? ' · player in control' : ' · cutscene'}`);
  if (e.a) L.push(`- Surface A: ${faceText(e.a)}`);
  if (e.b) L.push(`- Surface B: ${faceText(e.b)}`);
  if (e.gap !== null) L.push(`- Gap between planes: ${r3(e.gap)} m`);
  if (e.note) L.push(`- Note: ${e.note}`);
  L.push(`- Source: ${e.source} · seen ${e.count}× · ${e.time}`);
  const hint = fixHint(e);
  if (hint) L.push(`- Fix idea: ${hint}`);
  return L.join('\n');
}

export interface ReportMeta {
  device: string;
  gpu: string;
  generated: string;
}

export function formatReport(entries: GfxBugEntry[], meta: ReportMeta): string {
  const head = [
    '# Graphic bug report',
    '',
    `Generated: ${meta.generated}`,
    `Device: ${meta.device}`,
    `GPU: ${meta.gpu}`,
    `Entries: ${entries.length} (${(['zfight', 'near', 'samemat', 'manual', 'error'] as GfxKind[]).map((k) => `${k} ${entries.filter((e) => e.kind === k).length}`).join(', ')})`,
    '',
    'Axes: x = east, y = up, z = south. Sizes are width×height×depth in metres.',
    '',
  ];
  return head.concat(entries.map((e, i) => formatEntry(e, i) + '\n')).join('\n');
}
