/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tiledBox, paintTile, rng, AabbCollider, Village } from './VillageBuilder';
import { makeTile } from './DarkCastleBuilder';
import { CRYSTAL as C } from './crystalLayout';
import type { Vec2 } from './types';

import deepBrickUrl from '../assets/minecraft/block/deepslate_bricks.png';
import deepTileUrl from '../assets/minecraft/block/deepslate_tiles.png';
import polishedUrl from '../assets/minecraft/block/polished_deepslate.png';
import obsidianUrl from '../assets/minecraft/block/obsidian.png';
import cryingUrl from '../assets/minecraft/block/crying_obsidian.png';
import amethystUrl from '../assets/minecraft/block/amethyst_block.png';
import lavaUrl from '../assets/minecraft/block/lava_still.png';
import brickUrl from '../assets/minecraft/block/stone_bricks.png';
import crackedUrl from '../assets/minecraft/block/cracked_stone_bricks.png';
import mossyUrl from '../assets/minecraft/block/mossy_stone_bricks.png';
import logUrl from '../assets/minecraft/block/oak_log.png';
import leavesUrl from '../assets/minecraft/block/oak_leaves.png';

type K = 'deep' | 'tile' | 'pol' | 'obs' | 'cry' | 'ame' | 'brick' | 'cracked' | 'mossy' | 'log' | 'leaves' | 'grass';
const URLS: Record<Exclude<K, 'grass'>, string> = { deep: deepBrickUrl, tile: deepTileUrl, pol: polishedUrl, obs: obsidianUrl, cry: cryingUrl, ame: amethystUrl, brick: brickUrl, cracked: crackedUrl, mossy: mossyUrl, log: logUrl, leaves: leavesUrl };
const FALLBACK: Record<K, number> = { deep: 0x2a2a34, tile: 0x34343c, pol: 0x3c3c46, obs: 0x14101e, cry: 0x2a1a4a, ame: 0x7a4ac0, brick: 0x7a7a7a, cracked: 0x727272, mossy: 0x667a5a, log: 0x6a5230, leaves: 0x3f7a2a, grass: 0x55a038 };

/**
 * The Crystal Cavern and the castle-ruin plaza for Level 6, The Final Battle. Coordinates: crystalLayout.ts.
 * Deepslate cavern with obsidian pillars and soul torches, lava moats along the side walls, the Magic Crystal on a dais,
 * three Seals around it; the plaza on the surface (open sky) is where the Ending is played.
 * Props: crystal, bseal1-3, barrier (collider only while visible), gate / gateOpen (plaza gate, collider only while visible).
 * Lights: purple crystal light, 4 cold blue, 2 lava; torches are one merged mesh.
 */
export function buildCrystal(): Village {
  const group = new THREE.Group();
  group.name = 'CrystalCavern';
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
  (Object.keys(URLS) as Exclude<K, 'grass'>[]).forEach((k) => {
    const t = makeTile(URLS[k]);
    if (t.tex) textures.push(t.tex);
    const tint = k === 'leaves' ? 0x4f8f35 : k === 'cry' ? 0xc8b0ff : 0xffffff;
    const m = new THREE.MeshStandardMaterial({ map: t.tex ?? undefined, color: t.tex ? tint : FALLBACK[k], roughness: 1, metalness: 0, side: k === 'leaves' ? THREE.DoubleSide : THREE.FrontSide });
    if (k === 'leaves') m.alphaTest = 0.45;
    if (k === 'cry' || k === 'ame') {
      m.emissive.setHex(0x4a2a8a);
      m.emissiveMap = t.tex ?? null;
      m.emissiveIntensity = 0.5;
    }
    materials.push(m);
    mats[k] = m;
  });
  const gt = paintTile('grass', 3);
  if (gt) textures.push(gt);
  mats.grass = new THREE.MeshStandardMaterial({ map: gt ?? undefined, color: gt ? 0x7aa85a : FALLBACK.grass, roughness: 1, metalness: 0 });
  materials.push(mats.grass);
  const lavaTile = makeTile(lavaUrl, { fps: 10, pingpong: true });
  tiles.push(lavaTile);
  if (lavaTile.tex) textures.push(lavaTile.tex);
  const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTile.tex ?? undefined, color: lavaTile.tex ? 0xffffff : 0xff6a1f });
  materials.push(lavaMat);
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    materials.push(m);
    return m;
  };
  const soulFlame = plain(0x5ac8ff, 0x2a9aff, 2.6);
  const crystalMat = plain(0xb26bff, 0x8a3bff, 2.0);
  const sealGlow = plain(0xb26bff, 0x8a3bff, 1.4, 0.8);
  const barrierMat = plain(0x9a6bff, 0x7a3bff, 0.6, 0.28);
  const black = plain(0x14101e);
  const gold = plain(0xf4c542, 0xf4c542, 0.5);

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
    props[name] = g;
    group.add(g);
    return g;
  };
  const collide = (x0: number, x1: number, z0: number, z1: number) => colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  const collideAt = (x: number, z: number, w: number, d = w) => collide(x - w / 2, x + w / 2, z - d / 2, z + d / 2);

  const flameBits: THREE.BufferGeometry[] = [];
  const soulTorch = (x: number, z: number, nx: number, nz: number, y = 3.2) => {
    block('obs', nx ? 0.16 : 0.4, 0.4, nz ? 0.16 : 0.4, x + nx * 0.08, y, z + nz * 0.08);
    const tx = x + nx * 0.3;
    const tz = z + nz * 0.3;
    block('obs', 0.16, 0.7, 0.16, tx, y - 0.2 + 0.35, tz);
    flameBits.push(new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(tx, y + 0.65, tz));
    flameBits.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(tx, y + 0.92, tz));
  };

  const H = 7;
  const wall = (k: K, x0: number, x1: number, z0: number, z1: number, gaps: [number, number][] = [], h = H) => {
    const alongX = x1 - x0 >= z1 - z0;
    const a0 = alongX ? x0 : z0;
    const a1 = alongX ? x1 : z1;
    const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
    const cuts = [a0, ...sorted.flatMap(([a, b]) => [a, b]), a1];
    const put = (kk: K, s0: number, s1: number, y0: number, y1: number) => {
      if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
      if (alongX) block(kk, s1 - s0, y1 - y0, z1 - z0, (s0 + s1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      else block(kk, x1 - x0, y1 - y0, s1 - s0, (x0 + x1) / 2, (y0 + y1) / 2, (s0 + s1) / 2);
    };
    for (let i = 0; i < cuts.length; i += 2) {
      const s0 = cuts[i];
      const s1 = cuts[i + 1];
      if (s1 - s0 < 0.05) continue;
      put(k, s0, s1, 0, h);
      if (alongX) collide(s0, s1, z0, z1);
      else collide(x0, x1, s0, s1);
    }
    for (const [a, b] of sorted) put('deep', a, b, 4.6, h); // lintel
  };

  // ---- ground: grass outside, deepslate tiles in the cavern, stone bricks on the plaza ----
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  buckets.set('grass', [ground]);
  const A = C.arena;
  const [cx, cz] = C.crystal;
  block('tile', 30, 0.1, 40, 0, 0.03, -9); // cavern floor, tunnel and arena (z -29..11)
  block('tile', 8, 0.1, 15, 0, 0.03, 18.5); // tunnel floor
  block('pol', 11, 0.06, 11, cx, 0.1, cz); // crystal dais
  block('obs', 8.6, 0.07, 8.6, cx, 0.12, cz);
  for (const [dx, dz] of [[-4.5, 0], [4.5, 0], [0, -4.5], [0, 4.5]] as [number, number][]) block('cry', dx ? 0.8 : 8.6, 0.08, dz ? 0.8 : 8.6, cx + dx * 0.9, 0.14, cz + dz * 0.9);
  const pr = rng(66);
  for (let x = -C.plaza.x1; x < C.plaza.x1; x += 2) for (let z = C.plaza.z0; z < C.plaza.z1 + 1; z += 2) {
    const r = pr();
    block(r < 0.6 ? 'brick' : r < 0.82 ? 'cracked' : 'mossy', 2, 0.1, 2, x + 1, 0.04, z + 1);
  }

  // ---- cavern walls and ceiling, tunnel, cave mouth ----
  wall('deep', -12, 12, A.z0 - 1, A.z0); // north
  wall('deep', -12, -11, A.z0, A.z1 + 1); // west
  wall('deep', 11, 12, A.z0, A.z1 + 1); // east
  wall('deep', -12, 12, A.z1, A.z1 + 1, [[-C_T(), C_T()]]); // south wall with the tunnel mouth
  wall('deep', -C_T() - 1, -C_T(), C.tunnel.z0, C.tunnel.z1 + 1, [], 6); // tunnel sides
  wall('deep', C_T(), C_T() + 1, C.tunnel.z0, C.tunnel.z1 + 1, [], 6);
  wall('brick', -16, 16, C.tunnel.z1 + 1, C.tunnel.z1 + 2, [[-C_T(), C_T()]], 8); // cave mouth in the hillside
  block('deep', 26, 0.8, 41, 0, H + 0.4, -8.5); // ceiling over the cavern
  block('deep', 8.4, 0.8, 16, 0, 6.4, 18.5); // ceiling over the tunnel
  // lava moats along both side walls (blocked by an invisible collider: look, don't touch)
  for (const sx of [-1, 1]) {
    block('obs', 1.8, 0.08, A.z1 - A.z0, sx * 10.2, 0.06, (A.z0 + A.z1) / 2);
    const lava = new THREE.PlaneGeometry(1.4, A.z1 - A.z0 - 1);
    lava.rotateX(-Math.PI / 2);
    lava.translate(sx * 10.2, 0.11, (A.z0 + A.z1) / 2);
    geometries.push(lava);
    group.add(new THREE.Mesh(lava, lavaMat));
    collide(sx < 0 ? -11 : 9.6, sx < 0 ? -9.6 : 11, A.z0, A.z1);
  }
  // obsidian pillars with soul torches (arena)
  for (const z of [-4, -14, -24]) for (const sx of [-1, 1]) {
    block('obs', 1.2, H, 1.2, sx * 8, H / 2, z);
    block('cry', 1.5, 0.5, 1.5, sx * 8, 0.35, z);
    collideAt(sx * 8, z, 1.4);
    soulTorch(sx * 8 - sx * 0.6, z, -sx, 0, 3.2);
  }
  for (const sx of [-1, 1]) for (const z of [18, 14]) soulTorch(sx * 3, z, -sx, 0, 3);
  // plaza: border walls, broken pillars, gate posts with warm torches
  const P = C.plaza;
  wall('brick', P.x0 - 1, P.x0, P.z0, P.z1, [], 2);
  wall('brick', P.x1, P.x1 + 1, P.z0, P.z1, [], 2);
  wall('brick', P.x0 - 1, -C.gate.half - 0.6, C.gate.z - 0.5, C.gate.z + 0.5, [], 5);
  wall('brick', C.gate.half + 0.6, P.x1 + 1, C.gate.z - 0.5, C.gate.z + 0.5, [], 5);
  for (const sx of [-1, 1]) {
    block('deep', 1.2, 7, 1.2, sx * (C.gate.half + 0.6), 3.5, C.gate.z);
    collideAt(sx * (C.gate.half + 0.6), C.gate.z, 1.3);
  }
  block('deep', 8.4, 1, 1.2, 0, 7.5, C.gate.z);
  const warm = plain(0xffb347, 0xff8a1f, 2.4);
  for (const [x, z, h] of [[-8, 30, 5], [8, 30, 2.4], [-8, 36, 3.2], [8, 36, 5]] as [number, number, number][]) {
    block('brick', 1.2, h, 1.2, x, h / 2, z);
    block('cracked', 1.5, 0.4, 1.5, x, 0.2, z);
    collideAt(x, z, 1.4);
  }
  for (const sx of [-1, 1]) {
    solid(warm, 0.3, 0.3, 0.3, sx * (C.gate.half + 0.6), 7.5 + 0.1, C.gate.z - 0.8);
  }
  // gate (closed leaf / open leaves)
  const gate = newProp('gate', true);
  pbox(gate, 'deep', C.gate.half * 2, 5.4, 0.5, 0, 2.7, C.gate.z);
  pbox(gate, gold, 0.5, 0.5, 0.12, 0, 2.6, C.gate.z - 0.3);
  gated.push({ c: { minX: -C.gate.half, maxX: C.gate.half, minZ: C.gate.z - 0.6, maxZ: C.gate.z + 0.6 }, prop: 'gate' });
  const gateOpen = newProp('gateOpen', false);
  pbox(gateOpen, 'deep', 0.5, 5.4, 1.8, -C.gate.half - 0.25, 2.7, C.gate.z - 1.0);
  pbox(gateOpen, 'deep', 0.5, 5.4, 1.8, C.gate.half + 0.25, 2.7, C.gate.z - 1.0);

  // ---- the Magic Crystal, Seals and Barrier ----
  block('pol', 2.4, 0.5, 2.4, cx, 0.3, cz);
  block('obs', 1.6, 1.2, 1.6, cx, 0.9, cz);
  collideAt(cx, cz, 1.9);
  const crystal = newProp('crystal', true, cx, cz);
  pbox(crystal, crystalMat, 1.1, 2.2, 1.1, 0, 3.0, 0).rotation.y = 0.8;
  pbox(crystal, crystalMat, 0.6, 1.2, 0.6, 0.9, 2.2, 0.4).rotation.y = 0.3;
  pbox(crystal, crystalMat, 0.5, 1.0, 0.5, -0.8, 2.4, -0.3).rotation.y = 0.5;
  for (const i of [1, 2, 3] as const) {
    const [sx, sz] = C.seals[i];
    const bs = newProp('bseal' + i, true, sx, sz);
    pbox(bs, 'pol', 1.2, 0.8, 1.2, 0, 0.4, 0);
    pbox(bs, black, 0.9, 1.8, 0.9, 0, 1.7, 0);
    pbox(bs, sealGlow, 0.55, 0.55, 0.55, 0, 2.9, 0).rotation.y = 0.8;
  }
  const barrier = newProp('barrier', false, cx, cz);
  pbox(barrier, barrierMat, 7, 7, 7, 0, 3.5, 0);
  gated.push({ c: { minX: cx - 3.5, maxX: cx + 3.5, minZ: cz - 3.5, maxZ: cz + 3.5 }, prop: 'barrier' });

  // ---- trees on the hillside around the plaza (decoration, never on the plaza) ----
  const tr = rng(606);
  const tree = (x: number, z: number, h: number) => {
    block('log', 1.2, h, 1.2, x, h / 2, z);
    block('leaves', 5, 1, 5, x, h + 0.4, z);
    block('leaves', 3, 1, 3, x, h + 1.4, z);
    block('leaves', 6, 1, 6, x, h - 0.6, z);
    collideAt(x, z, 1.5);
  };
  const spots: Vec2[] = [];
  for (let gx = -40; gx <= 40; gx += 7) for (let gz = 26; gz <= 40; gz += 7) {
    const x = gx + (tr() - 0.5) * 3;
    const z = gz + (tr() - 0.5) * 3;
    if (Math.abs(x) < 19 || tr() < 0.2 || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 5)) continue;
    spots.push([x, z]);
    tree(x, z, 4 + tr() * 2);
  }
  for (let gx = -40; gx <= 40; gx += 8) for (const z of [-34, 16]) {
    const x = gx + (tr() - 0.5) * 3;
    if (Math.abs(x) < 20 || tr() < 0.3) continue;
    tree(x, z + (tr() - 0.5) * 3, 4 + tr() * 2);
  }

  // ---- lights ----
  const light = (color: number, x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(color, i, d, 1.3);
    l.position.set(x, y, z);
    return l;
  };
  const crystalLight = light(0xb26bff, cx, 3.5, cz, 14, 26);
  const lights = [crystalLight, light(0x5aaaff, -6, 4.5, -3, 8, 20), light(0x5aaaff, 6, 4.5, -3, 8, 20), light(0x5aaaff, 0, 4.5, -24, 8, 20), light(0x5aaaff, 0, 4, 16, 6, 14), light(0xff7a2a, -11.5, 1.8, -10, 6, 14), light(0xff7a2a, 11.5, 1.8, -10, 6, 14)];
  const baseI = lights.map((l) => l.intensity);
  group.add(...lights);

  // ---- merge ----
  if (flameBits.length) {
    const fm = mergeGeometries(flameBits, false);
    flameBits.forEach((g) => g.dispose());
    if (fm) {
      geometries.push(fm);
      group.add(new THREE.Mesh(fm, soulFlame));
    }
  }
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

  return {
    group,
    colliders: live,
    bounds: C.bounds,
    props,
    update(t: number) {
      lights.forEach((l, i) => (l.intensity = baseI[i] + Math.sin(t * (4 + i) + i) * (i === 0 ? 1.6 : 0.5)));
      soulFlame.emissiveIntensity = 2.6 + Math.sin(t * 8) * 0.3;
      props.crystal.position.y = Math.sin(t * 1.6) * 0.25;
      props.crystal.rotation.y = t * 0.5;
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

function C_T() {
  return C.tunnel.half;
}
