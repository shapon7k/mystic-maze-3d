/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tiledBox, rng, AabbCollider, Village } from './VillageBuilder';
import { makeTile } from './DarkCastleBuilder';
import { generateWorld, Surface, World, CHUNK } from './worldgen';
import { REALM, REALM_SPEC } from './realmLayout';

import grassTopUrl from '../assets/minecraft/block/grass_block_top.png';
import grassSideUrl from '../assets/minecraft/block/grass_block_side.png';
import grassOverlayUrl from '../assets/minecraft/block/grass_block_side_overlay.png';
import dirtUrl from '../assets/minecraft/block/dirt.png';
import sandUrl from '../assets/minecraft/block/sand.png';
import stoneUrl from '../assets/minecraft/block/stone.png';
import snowUrl from '../assets/minecraft/block/snow.png';
import bedrockUrl from '../assets/minecraft/block/bedrock.png';
import waterUrl from '../assets/minecraft/block/water_still.png';
import logUrl from '../assets/minecraft/block/oak_log.png';
import leavesUrl from '../assets/minecraft/block/oak_leaves.png';
import brickUrl from '../assets/minecraft/block/stone_bricks.png';
import mossyUrl from '../assets/minecraft/block/mossy_cobblestone.png';
import planksUrl from '../assets/minecraft/block/oak_planks.png';
import woolUrl from '../assets/minecraft/block/red_wool.png';

type K = 'grassTop' | 'grassSide' | 'dirt' | 'sand' | 'stone' | 'snow' | 'bedrock' | 'water' | 'log' | 'leaves' | 'brick' | 'mossy' | 'planks' | 'wool';
const URLS: Record<Exclude<K, 'grassSide'>, string> = { grassTop: grassTopUrl, dirt: dirtUrl, sand: sandUrl, stone: stoneUrl, snow: snowUrl, bedrock: bedrockUrl, water: waterUrl, log: logUrl, leaves: leavesUrl, brick: brickUrl, mossy: mossyUrl, planks: planksUrl, wool: woolUrl };
const FALLBACK: Record<K, number> = { grassTop: 0x6aa84f, grassSide: 0x6f8f45, dirt: 0x8a6a45, sand: 0xdccf8f, stone: 0x8b8b8b, snow: 0xf2f6f8, bedrock: 0x2a2a2a, water: 0x3a6fd8, log: 0x6a5230, leaves: 0x3f7a2a, brick: 0x7a7a7a, mossy: 0x667a5a, planks: 0xb58a4f, wool: 0xb02e26 };

/** Half the width of an actor's footprint (m). */
const FOOT = 0.34;
const footprint = (x: number, z: number): [number, number][] => [[x, z], [x - FOOT, z - FOOT], [x + FOOT, z - FOOT], [x - FOOT, z + FOOT], [x + FOOT, z + FOOT]];
function footprintHeight(world: World, x: number, z: number): number {
  let h = -Infinity;
  for (const [px, pz] of footprint(x, z)) h = Math.max(h, world.heightAt(px, pz));
  return h;
}

/** Grass side = dirt with the tinted grass fringe on top (the overlay PNG is grey and takes the biome colour). */
function makeGrassSide(): { tex: THREE.CanvasTexture | null } {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return { tex: null };
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    if (!g) return { tex: null };
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    const side = new Image();
    const over = new Image();
    let got = 0;
    const draw = () => {
      if (++got < 2) return;
      g.clearRect(0, 0, 16, 16);
      g.drawImage(side, 0, 0, 16, 16);
      const t = document.createElement('canvas');
      t.width = t.height = 16;
      const tg = t.getContext('2d');
      if (tg) {
        tg.drawImage(over, 0, 0, 16, 16);
        tg.globalCompositeOperation = 'source-in';
        tg.fillStyle = '#7cbd6b';
        tg.fillRect(0, 0, 16, 16);
        g.drawImage(t, 0, 0);
      }
      tex.needsUpdate = true;
    };
    side.onload = draw;
    over.onload = draw;
    side.src = grassSideUrl;
    over.src = grassOverlayUrl;
    return { tex };
  } catch {
    return { tex: null };
  }
}

interface Bucket {
  pos: number[];
  nor: number[];
  uv: number[];
}

/**
 * The Emerald Realm: a generated open world (worldgen.ts) of hills, a lake, trees and four landmarks, closed by a border wall
 * with a yellow marker pole at every chunk corner. Props: none (the world is static; the Spawn campfire and camp fire flicker).
 * Village.blockedAt tells the director where actors cannot step (border, lake, a step over 1 block).
 */
export function buildRealm(world: World = generateWorld(REALM_SPEC)): Village & { world: World } {
  const group = new THREE.Group();
  group.name = 'EmeraldRealm';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const tiles: { update(t: number): void }[] = [];
  const buckets = new Map<K, Bucket>();
  const boxBuckets = new Map<K, THREE.BufferGeometry[]>();

  const mats = {} as Record<K, THREE.MeshStandardMaterial>;
  const side = makeGrassSide();
  if (side.tex) textures.push(side.tex);
  (Object.keys(URLS) as Exclude<K, 'grassSide'>[]).forEach((k) => {
    const t = makeTile(URLS[k], k === 'water' ? { fps: 3 } : undefined);
    if (t.tex) textures.push(t.tex);
    if (k === 'water') tiles.push(t);
    const tint = k === 'grassTop' ? 0x7cbd6b : k === 'leaves' ? 0x5fa845 : k === 'water' ? 0x4a78e0 : 0xffffff;
    const m = new THREE.MeshStandardMaterial({ map: t.tex ?? undefined, color: t.tex ? tint : FALLBACK[k], roughness: 1, metalness: 0 });
    if (k === 'leaves') {
      m.side = THREE.DoubleSide;
      m.alphaTest = 0.45;
    }
    if (k === 'water') {
      m.transparent = true;
      m.opacity = 0.72;
      m.depthWrite = false;
      m.roughness = 0.25;
    }
    materials.push(m);
    mats[k] = m;
  });
  mats.grassSide = new THREE.MeshStandardMaterial({ map: side.tex ?? undefined, color: side.tex ? 0xffffff : FALLBACK.grassSide, roughness: 1, metalness: 0 });
  materials.push(mats.grassSide);

  const bucket = (k: K): Bucket => {
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = { pos: [], nor: [], uv: [] }));
    return b;
  };
  /** One 1 m x 1 m face, corners given bottom-left, bottom-right, top-right, top-left as seen from outside. */
  const quad = (k: K, bl: number[], br: number[], tr: number[], tl: number[], n: number[]) => {
    const b = bucket(k);
    for (const p of [bl, br, tr, bl, tr, tl]) {
      b.pos.push(p[0], p[1], p[2]);
      b.nor.push(n[0], n[1], n[2]);
    }
    b.uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  };
  const box = (k: K, w: number, h: number, d: number, x: number, y: number, z: number) => {
    let a = boxBuckets.get(k);
    if (!a) boxBuckets.set(k, (a = []));
    a.push(tiledBox(w, h, d, x, y, z));
  };

  const { size, half, heights: H, surface: S } = world;
  const topKind = (s: number): K => (s === Surface.Grass ? 'grassTop' : s === Surface.Sand ? 'sand' : s === Surface.Stone ? 'stone' : s === Surface.Snow ? 'snow' : 'bedrock');
  const sideTop = (s: number): K => (s === Surface.Grass ? 'grassSide' : s === Surface.Sand ? 'sand' : s === Surface.Snow ? 'snow' : s === Surface.Stone ? 'stone' : 'bedrock');
  const sideLow = (s: number): K => (s === Surface.Grass ? 'dirt' : s === Surface.Sand ? 'sand' : s === Surface.Border ? 'bedrock' : 'stone');
  const at = (i: number, j: number) => j * size + i;

  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = at(i, j);
      const h = H[k];
      const s = S[k];
      const x0 = i - half;
      const z0 = j - half;
      quad(topKind(s), [x0, h, z0 + 1], [x0 + 1, h, z0 + 1], [x0 + 1, h, z0], [x0, h, z0], [0, 1, 0]);
      if (h < world.spec.waterLevel) {
        const wy = world.spec.waterLevel - 0.15;
        quad('water', [x0, wy, z0 + 1], [x0 + 1, wy, z0 + 1], [x0 + 1, wy, z0], [x0, wy, z0], [0, 1, 0]);
      }
      const faces: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]]; // dx, dz
      for (const [dx, dz] of faces.map((f) => [f[0], f[1]] as [number, number])) {
        const ni = i + dx;
        const nj = j + dz;
        if (ni < 0 || nj < 0 || ni >= size || nj >= size) continue;
        const nh = H[at(ni, nj)];
        for (let y = nh; y < h; y++) {
          const kind = y === h - 1 ? sideTop(s) : sideLow(s);
          if (dx === 1) quad(kind, [x0 + 1, y, z0 + 1], [x0 + 1, y, z0], [x0 + 1, y + 1, z0], [x0 + 1, y + 1, z0 + 1], [1, 0, 0]);
          else if (dx === -1) quad(kind, [x0, y, z0], [x0, y, z0 + 1], [x0, y + 1, z0 + 1], [x0, y + 1, z0], [-1, 0, 0]);
          else if (dz === 1) quad(kind, [x0, y, z0 + 1], [x0 + 1, y, z0 + 1], [x0 + 1, y + 1, z0 + 1], [x0, y + 1, z0 + 1], [0, 0, 1]);
          else quad(kind, [x0 + 1, y, z0], [x0, y, z0], [x0, y + 1, z0], [x0 + 1, y + 1, z0], [0, 0, -1]);
        }
      }
    }
  }

  // ---- trees (the trunk stops walkers; trunk and canopy also keep the camera out) ----
  const rnd = rng(REALM.seed + 3);
  const solids: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }[] = [];
  for (const t of world.trees) {
    box('log', 0.9, t.trunk, 0.9, t.x, t.h + t.trunk / 2, t.z);
    box('leaves', 5, 1.6, 5, t.x, t.h + t.trunk - 0.6, t.z);
    box('leaves', 3, 1.4, 3, t.x, t.h + t.trunk + 0.9, t.z);
    if (rnd() < 0.5) box('leaves', 1.4, 1, 1.4, t.x, t.h + t.trunk + 1.9, t.z);
    colliders.push({ minX: t.x - 0.5, maxX: t.x + 0.5, minZ: t.z - 0.5, maxZ: t.z + 0.5 });
    solids.push({ x0: t.x - 0.5, x1: t.x + 0.5, y0: t.h, y1: t.h + t.trunk, z0: t.z - 0.5, z1: t.z + 0.5 }, { x0: t.x - 2.6, x1: t.x + 2.6, y0: t.h + t.trunk - 1.5, y1: t.h + t.trunk + 1.7, z0: t.z - 2.6, z1: t.z + 2.6 });
  }

  // ---- chunk border: yellow poles at every chunk corner on the inside of the wall, like Minecraft's chunk-border view ----
  const poleMat = new THREE.MeshBasicMaterial({ color: 0xffd23a });
  materials.push(poleMat);
  const poleGeos: THREE.BufferGeometry[] = [];
  const edge = half - 1;
  for (let c = 0; c <= world.spec.chunks; c++) {
    const p = Math.min(edge, Math.max(-edge, c * CHUNK - half));
    for (const [px, pz] of [[p, -edge], [p, edge], [-edge, p], [edge, p]] as [number, number][]) {
      poleGeos.push(new THREE.BoxGeometry(0.14, world.spec.borderHeight, 0.14).translate(px, world.spec.borderHeight / 2, pz));
    }
  }
  // glowing rim along the top of the wall
  const rim = world.spec.borderHeight + 0.06;
  poleGeos.push(new THREE.BoxGeometry(2 * half, 0.12, 0.12).translate(0, rim, -edge - 0.5), new THREE.BoxGeometry(2 * half, 0.12, 0.12).translate(0, rim, edge + 0.5), new THREE.BoxGeometry(0.12, 0.12, 2 * half).translate(-edge - 0.5, rim, 0), new THREE.BoxGeometry(0.12, 0.12, 2 * half).translate(edge + 0.5, rim, 0));

  // ---- landmarks ----
  const lights: THREE.PointLight[] = [];
  const fireMat = new THREE.MeshStandardMaterial({ color: 0xff8a1a, emissive: 0xff6a00, emissiveIntensity: 2 });
  materials.push(fireMat);
  const fireGeos: THREE.BufferGeometry[] = [];
  const campfire = (x: number, z: number) => {
    const y = world.heightAt(x, z);
    box('log', 1.2, 0.25, 0.25, x, y + 0.13, z);
    box('log', 0.25, 0.25, 1.2, x, y + 0.13, z);
    box('stone', 1.5, 0.12, 0.2, x, y + 0.06, z - 0.7);
    box('stone', 1.5, 0.12, 0.2, x, y + 0.06, z + 0.7);
    fireGeos.push(new THREE.BoxGeometry(0.5, 0.6, 0.5).translate(x, y + 0.5, z));
    const l = new THREE.PointLight(0xffa24a, 1.6, 16, 1.6);
    l.position.set(x, y + 1.4, z);
    group.add(l);
    lights.push(l);
    colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
  };
  campfire(REALM.spawn[0], REALM.spawn[1]);
  // spawn: a bench and a signpost
  const sy = world.heightAt(REALM.spawn[0], REALM.spawn[1]);
  box('planks', 2, 0.5, 0.5, REALM.spawn[0] - 3, sy + 0.25, REALM.spawn[1] + 1.5);
  colliders.push({ minX: REALM.spawn[0] - 4, maxX: REALM.spawn[0] - 2, minZ: REALM.spawn[1] + 1.25, maxZ: REALM.spawn[1] + 1.75 });

  // lookout: a banner pole on the hilltop
  const [lx, lz] = REALM.goals.lookout.at;
  const ly = world.heightAt(lx, lz);
  box('log', 0.3, 6, 0.3, lx + 1.2, ly + 3, lz);
  box('wool', 0.1, 1.6, 2, lx + 1.2, ly + 5.1, lz - 1.1);
  box('stone', 1.4, 0.4, 1.4, lx + 1.2, ly + 0.2, lz);
  colliders.push({ minX: lx + 0.7, maxX: lx + 1.7, minZ: lz - 0.5, maxZ: lz + 0.5 });

  // lake camp: campfire, a table and two log seats
  const [cx, cz] = REALM.goals.camp.at;
  const cy = world.heightAt(cx, cz);
  campfire(cx + 2.2, cz - 1.4);
  box('planks', 1.8, 0.8, 0.9, cx - 2, cy + 0.4, cz + 1.2);
  box('log', 0.9, 0.45, 0.45, cx - 2, cy + 0.23, cz + 2.4);
  box('log', 0.9, 0.45, 0.45, cx - 2, cy + 0.23, cz - 0.3);
  colliders.push({ minX: cx - 3, maxX: cx - 1, minZ: cz + 0.7, maxZ: cz + 1.7 });

  // ruined watchtower: a hollow 7 x 7 ring of stone bricks, gaps in the south wall and broken tops
  const [tx, tz] = REALM.goals.tower.at;
  const ty = world.heightAt(tx, tz);
  const R = 3;
  for (let a = -R; a <= R; a++) {
    for (const [px, pz] of [[a, -R], [a, R], [-R, a], [R, a]] as [number, number][]) {
      if (pz === R && Math.abs(px) <= 1) continue; // doorway
      const hh = 2 + Math.floor(rnd() * 4);
      for (let y = 0; y < hh; y++) {
        if (y >= 2 && rnd() < 0.3) continue;
        box(rnd() < 0.25 ? 'mossy' : 'brick', 1, 1, 1, tx + px, ty + y + 0.5, tz + pz);
      }
    }
  }
  colliders.push(
    { minX: tx - R - 0.5, maxX: tx + R + 0.5, minZ: tz - R - 0.5, maxZ: tz - R + 0.5 },
    { minX: tx - R - 0.5, maxX: tx - R + 0.5, minZ: tz - R - 0.5, maxZ: tz + R + 0.5 },
    { minX: tx + R - 0.5, maxX: tx + R + 0.5, minZ: tz - R - 0.5, maxZ: tz + R + 0.5 },
    { minX: tx - R - 0.5, maxX: tx - 1.5, minZ: tz + R - 0.5, maxZ: tz + R + 0.5 },
    { minX: tx + 1.5, maxX: tx + R + 0.5, minZ: tz + R - 0.5, maxZ: tz + R + 0.5 }
  );

  // ---- merge ----
  buckets.forEach((b, k) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.computeBoundingSphere();
    geometries.push(g);
    const mesh = new THREE.Mesh(g, mats[k]);
    mesh.receiveShadow = true;
    mesh.castShadow = k !== 'water';
    if (k === 'water') mesh.renderOrder = 2;
    group.add(mesh);
  });
  const mergeBoxes = (geos: THREE.BufferGeometry[], mat: THREE.Material, shadow = true) => {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    geometries.push(merged);
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    group.add(m);
  };
  boxBuckets.forEach((geos, k) => mergeBoxes(geos, mats[k]));
  mergeBoxes(poleGeos, poleMat, false);
  mergeBoxes(fireGeos, fireMat, false);

  return {
    group,
    colliders,
    bounds: REALM.bounds,
    props: {},
    world,
    // an actor stands on the tallest block under its footprint (like Minecraft), so it never sinks into a block beside it
    heightAt: (x, z) => footprintHeight(world, x, z),
    blockedAt: (x, z, g) => footprint(x, z).some(([px, pz]) => world.blockedAt(px, pz, g)),
    solidAt: (x, y, z) => solids.some((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && y < s.y1),
    update(t: number) {
      lights.forEach((l, i) => (l.intensity = 1.5 + Math.sin(t * 9 + i * 2) * 0.25 + Math.sin(t * 23 + i) * 0.12));
      fireMat.emissiveIntensity = 1.9 + Math.sin(t * 11) * 0.3;
      tiles.forEach((tl) => tl.update(t));
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
    },
  };
}
