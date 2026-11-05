/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tiledBox, AabbCollider, Village } from './VillageBuilder';
import { makeTile } from './DarkCastleBuilder';
import { TRIAL as T } from './trialLayout';

import tuffBrickUrl from '../assets/minecraft/block/tuff_bricks.png';
import tuffUrl from '../assets/minecraft/block/tuff.png';
import cutCopperUrl from '../assets/minecraft/block/cut_copper.png';
import oxCopperUrl from '../assets/minecraft/block/oxidized_cut_copper.png';
import expCopperUrl from '../assets/minecraft/block/exposed_cut_copper.png';
import grateUrl from '../assets/minecraft/block/copper_grate.png';
import bulbUrl from '../assets/minecraft/block/copper_bulb_lit.png';
import sInUrl from '../assets/minecraft/block/trial_spawner_side_inactive.png';
import sActUrl from '../assets/minecraft/block/trial_spawner_side_active.png';
import sInOUrl from '../assets/minecraft/block/trial_spawner_side_inactive_ominous.png';
import sActOUrl from '../assets/minecraft/block/trial_spawner_side_active_ominous.png';
import vOffUrl from '../assets/minecraft/block/vault_front_off.png';
import vOnUrl from '../assets/minecraft/block/vault_front_on.png';
import vOffOUrl from '../assets/minecraft/block/vault_front_off_ominous.png';
import vOnOUrl from '../assets/minecraft/block/vault_front_on_ominous.png';

type K = 'brick' | 'tuff' | 'cut' | 'ox' | 'exp' | 'grate' | 'bulb' | 'sIn' | 'sAct' | 'sInO' | 'sActO' | 'vOff' | 'vOn' | 'vOffO' | 'vOnO';
const URLS: Record<K, string> = { brick: tuffBrickUrl, tuff: tuffUrl, cut: cutCopperUrl, ox: oxCopperUrl, exp: expCopperUrl, grate: grateUrl, bulb: bulbUrl, sIn: sInUrl, sAct: sActUrl, sInO: sInOUrl, sActO: sActOUrl, vOff: vOffUrl, vOn: vOnUrl, vOffO: vOffOUrl, vOnO: vOnOUrl };
const FALLBACK: Record<K, number> = { brick: 0x6a6358, tuff: 0x5a5850, cut: 0xc06a44, ox: 0x4aa08a, exp: 0xb08a6a, grate: 0xc08060, bulb: 0xffc070, sIn: 0x3a4a60, sAct: 0x4a7a9a, sInO: 0x3a4a5a, sActO: 0x4a7a8a, vOff: 0x5a5a66, vOn: 0x6a8aa0, vOffO: 0x4a5a60, vOnO: 0x6a9a9a };

/**
 * Trial Chambers for the Minecraft Basics episode (scene `trial`, underground). Coordinates: trialLayout.ts.
 * Tuff brick walls, copper pillars with oxidized bands, copper bulbs on the ceiling, real trial spawner and vault tiles.
 * Props: door1 / door1Open, door2 / door2Open, door3 / door3Open (colliders only while visible),
 * spawnerA / spawnerAOn / spawnerAEject, spawnerB / spawnerBOn / spawnerBEject (ominous), vault1 / vault1Open, vault2 / vault2Open.
 * 6 point lights; the ominous trial tints them blue while spawnerBOn is visible.
 */
export function buildTrial(): Village {
  const group = new THREE.Group();
  group.name = 'TrialChambers';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const tiles: { update(t: number): void }[] = [];
  const buckets = new Map<K, THREE.BufferGeometry[]>();
  const solidBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Group> = {};
  const gated: { c: AabbCollider; prop: string }[] = [];

  const mats = {} as Record<K, THREE.MeshStandardMaterial>;
  (Object.keys(URLS) as K[]).forEach((k) => {
    const t = makeTile(URLS[k]);
    if (t.tex) textures.push(t.tex);
    tiles.push(t);
    const m = new THREE.MeshStandardMaterial({ map: t.tex ?? undefined, color: t.tex ? (k === 'tuff' ? 0xb8b8b0 : 0xffffff) : FALLBACK[k], roughness: 1, metalness: 0 });
    m.name = k;
    if (k === 'bulb') {
      m.emissive.setHex(0xffb060);
      m.emissiveMap = t.tex ?? null;
      m.emissiveIntensity = 0.9;
    }
    if (k === 'sAct' || k === 'sActO' || k === 'vOn' || k === 'vOnO') {
      m.emissive.setHex(k.endsWith('O') ? 0x3a7a9a : 0x9a7a3a);
      m.emissiveMap = t.tex ?? null;
      m.emissiveIntensity = 0.6;
    }
    materials.push(m);
    mats[k] = m;
  });
  // Decoration materials that sit on walls / floors: pushed slightly towards the camera in the depth buffer
  // so they never fight with the surface under them, even on 16-bit depth GPUs.
  for (const k of ['ox', 'exp', 'cut'] as K[]) {
    mats[k].polygonOffset = true;
    mats[k].polygonOffsetFactor = -1;
    mats[k].polygonOffsetUnits = -1;
  }
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    materials.push(m);
    return m;
  };
  const keyGlow = plain(0xffe08a, 0xffc040, 1.6);
  const okeyGlow = plain(0xaee8ff, 0x5ac8ff, 1.8);
  const rewardGlow = plain(0xfff2b0, 0xffd86a, 1.6, 0.8);
  const orewardGlow = plain(0xbfefff, 0x5ac8ff, 1.6, 0.8);
  const doorFrame = plain(0x6a4a38);

  const block = (k: K, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  const solid = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!solidBuckets.has(m)) solidBuckets.set(m, []);
    solidBuckets.get(m)!.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  const pbox = (g: THREE.Group, k: K | THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const geo = typeof k === 'string' ? tiledBox(w, h, d, 0, 0, 0) : new THREE.BoxGeometry(w, h, d);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, typeof k === 'string' ? mats[k] : k);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const newProp = (name: string, visible: boolean, x = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.visible = visible;
    g.name = name;
    props[name] = g;
    group.add(g);
    return g;
  };
  const collide = (x0: number, x1: number, z0: number, z1: number) => colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  const collideAt = (x: number, z: number, w: number, d = w) => collide(x - w / 2, x + w / 2, z - d / 2, z + d / 2);

  const H = 6;
  /** A wall slab [x0..x1] x [z0..z1] with optional doorway gaps along its long axis; tuff bricks, a copper band, lintels. */
  const wall = (x0: number, x1: number, z0: number, z1: number, gaps: [number, number][] = []) => {
    const alongX = x1 - x0 >= z1 - z0;
    const a0 = alongX ? x0 : z0;
    const a1 = alongX ? x1 : z1;
    const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
    const cuts = [a0, ...sorted.flatMap(([a, b]) => [a, b]), a1];
    // `grow` makes a decoration band stick out of the wall faces (same-plane faces blink = z-fighting);
    // `inset` pulls its ends back so they do not share the door jamb / corner planes either.
    const put = (k: K, s0: number, s1: number, y0: number, y1: number, grow = 0, inset = 0) => {
      s0 += inset;
      s1 -= inset;
      if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
      if (alongX) block(k, s1 - s0, y1 - y0, z1 - z0 + grow * 2, (s0 + s1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      else block(k, x1 - x0 + grow * 2, y1 - y0, s1 - s0, (x0 + x1) / 2, (y0 + y1) / 2, (s0 + s1) / 2);
    };
    for (let i = 0; i < cuts.length; i += 2) {
      const s0 = cuts[i];
      const s1 = cuts[i + 1];
      if (s1 - s0 < 0.05) continue;
      put('brick', s0, s1, 0, H);
      put('ox', s0, s1, 3.4, 3.8, 0.03, 0.02);
      if (alongX) collide(s0, s1, z0, z1);
      else collide(x0, x1, s0, s1);
    }
    for (const [a, b] of sorted) put('brick', a, b, 4.4, H); // lintel
  };

  // ---- floor and ceiling ----
  const S = T.shell;
  const midZ = (S.z0 + S.z1) / 2;
  const lenZ = S.z1 - S.z0;
  block('tuff', S.x1 - S.x0, 0.2, lenZ, 0, -0.1, midZ);
  block('tuff', S.x1 - S.x0 + 2, 0.4, lenZ + 2, 0, H + 0.2, midZ);
  block('tuff', 240, 0.2, 240, 0, -0.3, 0); // the rock around the chambers
  block('cut', 2.6, 0.04, 80, 0, 0.02, midZ - 0.5); // a copper-tiled walkway down the middle (visual only)
  block('exp', 20, 0.04, 17, 0, 0.07, 16); // 5 cm above the copper walkway (0.04 top): no shared depth
  block('exp', 20, 0.04, 17, 0, 0.07, -15);

  // ---- walls ----
  wall(-4, -3, 26, 42); // C1
  wall(3, 4, 26, 42);
  wall(-4, 4, 41, 42);
  wall(-11, 11, 25, 26, [[-T.door1.half, T.door1.half]]); // Room A south (door1)
  wall(-11, -10, 6, 26); // Room A sides
  wall(10, 11, 6, 26);
  wall(-11, 11, 6, 7, [[-T.door2.half, T.door2.half]]); // Room A north (door2)
  wall(-4, -3, -5, 6); // C2
  wall(3, 4, -5, 6);
  wall(-11, 11, -6, -5, [[-1.5, 1.5]]); // Room B south (open doorway)
  wall(-11, -10, -25, -5); // Room B sides
  wall(10, 11, -25, -5);
  wall(-11, 11, -25, -24, [[-T.door3.half, T.door3.half]]); // Room B north (door3)
  wall(-9, -8, -39, -25); // chamber
  wall(8, 9, -39, -25);
  wall(-9, 9, -39, -38);

  // ---- copper doors (closed leaf; open: leaves pushed to the sides) ----
  const door = (name: string, z: number, half: number) => {
    const g = newProp(name, true);
    pbox(g, 'cut', half * 2, 4.4, 0.4, 0, 2.2, z);
    pbox(g, 'grate', half * 1.2, 1.2, 0.5, 0, 3.0, z);
    pbox(g, doorFrame, half * 2, 0.16, 0.5, 0, 1.2, z);
    gated.push({ c: { minX: -half, maxX: half, minZ: z - 0.5, maxZ: z + 0.5 }, prop: name });
    const o = newProp(name + 'Open', false);
    pbox(o, 'cut', 0.4, 4.4, 1.4, -half - 0.2, 2.2, z);
    pbox(o, 'cut', 0.4, 4.4, 1.4, half + 0.2, 2.2, z);
  };
  door('door1', T.door1.z, T.door1.half);
  door('door2', T.door2.z, T.door2.half);
  door('door3', T.door3.z, T.door3.half);

  // ---- pillars with copper rings, bulbs ----
  const pillar = (x: number, z: number) => {
    block('cut', 1.1, H, 1.1, x, H / 2, z);
    block('ox', 1.3, 0.4, 1.3, x, 1.2, z);
    block('ox', 1.3, 0.4, 1.3, x, 4.6, z);
    // (rings are wider than the pillar: no shared faces)
    collideAt(x, z, 1.3);
  };
  for (const z of [9, 23, -8, -22]) for (const x of [-9, 9]) {
    if (x === 9 && z === 23) continue;
    pillar(x, z);
  }
  for (const z of [-28, -35]) for (const x of [-7, 7]) pillar(x, z);
  const bulb = (x: number, z: number) => block('bulb', 1.1, 0.3, 1.1, x, H - 0.15, z);
  for (const [x, z] of [[0, 38], [0, 30], [-6, 12], [6, 12], [-6, 20], [0, 1], [-6, -10], [6, -10], [-6, -19], [6, -19], [0, -30], [0, -35]] as [number, number][]) bulb(x, z);

  // ---- spawners ----
  const spawner = (n: 'A' | 'B', at: [number, number], ominous: boolean) => {
    const inK: K = ominous ? 'sInO' : 'sIn';
    const actK: K = ominous ? 'sActO' : 'sAct';
    const [x, z] = at;
    const base = (g: THREE.Group, k: K) => {
      pbox(g, 'tuff', 1.6, 0.4, 1.6, 0, 0.2, 0);
      pbox(g, k, 1.2, 1.2, 1.2, 0, 1.0, 0);
    };
    base(newProp('spawner' + n, true, x, z), inK);
    base(newProp('spawner' + n + 'On', false, x, z), actK);
    const e = newProp('spawner' + n + 'Eject', false, x, z);
    base(e, actK);
    pbox(e, ominous ? okeyGlow : keyGlow, 0.3, 0.5, 0.12, 0, 2.2, 0); // the ejected key, floating
    collideAt(x, z, 1.7);
  };
  spawner('A', T.spawnerA.at, false);
  spawner('B', T.spawnerB.at, true);

  // ---- vaults ----
  const vault = (n: 1 | 2, at: [number, number], ominous: boolean, face: number) => {
    const off: K = ominous ? 'vOffO' : 'vOff';
    const on: K = ominous ? 'vOnO' : 'vOn';
    const [x, z] = at;
    const mk = (g: THREE.Group, k: K, open: boolean) => {
      pbox(g, k, 1.3, 1.3, 1.3, 0, 0.65, 0);
      pbox(g, 'tuff', 1.5, 0.2, 1.5, 0, 0.1, 0);
      if (open) {
        pbox(g, ominous ? orewardGlow : rewardGlow, 0.9, 0.12, 0.9, 0, 1.4, 0);
        pbox(g, ominous ? okeyGlow : keyGlow, 0.35, 0.45, 0.2, 0, 1.85, 0); // the reward floating above the vault
      }
    };
    const closed = newProp('vault' + n, true, x, z);
    mk(closed, off, false);
    const open = newProp('vault' + n + 'Open', false, x, z);
    mk(open, on, true);
    closed.rotation.y = open.rotation.y = face;
    collideAt(x, z, 1.5);
  };
  vault(1, T.vault1.at, false, Math.PI / 2);
  vault(2, T.vault2.at, true, 0);

  // ---- lights ----
  const light = (x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(0xffb870, i, d, 1.4);
    l.position.set(x, y, z);
    return l;
  };
  const lights = [light(0, 4.5, 34, 7, 20), light(0, 4.5, 16, 10, 26), light(0, 4.5, 0.5, 7, 18), light(0, 4.5, -15, 10, 26), light(0, 4.5, -23, 6, 16), light(0, 4.5, -32, 9, 22)];
  const baseI = lights.map((l) => l.intensity);
  group.add(...lights);

  // ---- merge ----
  const mergeInto = (geos: THREE.BufferGeometry[], mat: THREE.Material, shadow: boolean) => {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.receiveShadow = shadow;
    group.add(mesh);
  };
  buckets.forEach((geos, k) => mergeInto(geos, mats[k], true));
  solidBuckets.forEach((geos, m) => mergeInto(geos, m, false));

  const live = colliders;
  for (const g of gated) if (props[g.prop].visible) live.push(g.c);
  const warm = new THREE.Color(0xffb870);
  const cold = new THREE.Color(0x7ac8ff);

  return {
    group,
    colliders: live,
    bounds: T.bounds,
    props,
    update(t: number) {
      const ominous = props.spawnerBOn.visible || props.spawnerBEject.visible;
      lights.forEach((l, i) => {
        l.intensity = baseI[i] + Math.sin(t * (3 + i) + i) * 0.25;
        l.color.copy(ominous && i >= 3 ? cold : warm);
      });
      for (const g of gated) {
        const on = props[g.prop].visible;
        const idx = live.indexOf(g.c);
        if (on && idx < 0) live.push(g.c);
        if (!on && idx >= 0) live.splice(idx, 1);
      }
      tiles.forEach((tl) => tl.update(t));
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
    },
  };
}
