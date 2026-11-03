/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tiledBox, rng, AabbCollider, Village } from './VillageBuilder';

import wallUrl from '../assets/minecraft/block/polished_blackstone_bricks.png';
import floorUrl from '../assets/minecraft/block/deepslate_tiles.png';
import pathUrl from '../assets/minecraft/block/polished_blackstone.png';
import groundUrl from '../assets/minecraft/block/blackstone.png';
import paveUrl from '../assets/minecraft/block/cobbled_deepslate.png';
import deepUrl from '../assets/minecraft/block/deepslate_bricks.png';
import accentUrl from '../assets/minecraft/block/crying_obsidian.png';
import obsUrl from '../assets/minecraft/block/obsidian.png';
import plankUrl from '../assets/minecraft/block/dark_oak_planks.png';
import logUrl from '../assets/minecraft/block/dark_oak_log.png';
import sandUrl from '../assets/minecraft/block/soul_sand.png';
import soilUrl from '../assets/minecraft/block/soul_soil.png';
import brickUrl from '../assets/minecraft/block/nether_bricks.png';
import lavaUrl from '../assets/minecraft/block/lava_still.png';
import soulFireUrl from '../assets/minecraft/block/soul_fire_0.png';

/**
 * MAP 4: Malgrath's Dark Castle, built for "The Lost Princess" level 4 (scene `darkcastle`).
 * One bounded map (x east, z south, bounds +-44). Textures are the real Minecraft tiles in
 * `src/assets/minecraft/block`; the lava and the soul fire use their animation strips (see their .mcmeta).
 *
 *   z  33..44   Approach field (start at (0, 41)): dead trees, banners, soul-fire torches, a broken fence
 *   z  27..33   Lava moat across the whole width, crossed only by the stone-and-plank Bridge (x -3..3)
 *   z  26       Outer wall with the main gate (x -3..3) and two gate towers
 *   z  -34..25  Courtyard: braziers, statues, crates, three Magic Seals at (-14, 10) (14, 10) (0, -8)
 *   x -31..-7, z -33..-16   Malgrath's Great Keep (solid, with a purple arch)
 *   x 14..30, z -30..-14    Princess's Tower (hollow, door in the south wall at (22, -14), tall glowing spire)
 *
 * Torches (warm, Minecraft-style stick + flame) line the road, the courtyard and the walls; a few warm point lights
 * sit between them so the castle is dark but readable. Three loot chests (chest1-3 closed, chest1Open-3Open opened)
 * stand in the courtyard; the story opens one whenever the hero picks an item up.
 * Props: gate, gateOpen, seal1-3, towerDoor, towerWindows, chest1-3, chest1Open-3Open. Door and gate colliders only exist while their
 * prop is visible. Levels 5 and 6 still use the interior scene in CastleBuilder.ts.
 */

type K = 'wall' | 'floor' | 'path' | 'ground' | 'pave' | 'deep' | 'accent' | 'obs' | 'plank' | 'log' | 'sand' | 'soil' | 'brick';

const TILES: Record<K, { url: string; color: number; tint?: number }> = {
  wall: { url: wallUrl, color: 0x3b3744 },
  floor: { url: floorUrl, color: 0x3a3a42 },
  path: { url: pathUrl, color: 0x2f2c36 },
  ground: { url: groundUrl, color: 0x26232c },
  pave: { url: paveUrl, color: 0x4a4a54 },
  deep: { url: deepUrl, color: 0x45454f },
  accent: { url: accentUrl, color: 0x2b1650 },
  obs: { url: obsUrl, color: 0x120c1e },
  plank: { url: plankUrl, color: 0x3e2a18, tint: 0xd8d0e0 },
  log: { url: logUrl, color: 0x2e2012, tint: 0xd8d0e0 },
  sand: { url: sandUrl, color: 0x5a4636 },
  soil: { url: soilUrl, color: 0x4a3b30 },
  brick: { url: brickUrl, color: 0x2e1519 },
};

export interface Tile {
  tex: THREE.CanvasTexture | null;
  update(t: number): void;
}

/**
 * A 16x16 tile painted from a Minecraft PNG. A tall PNG is an animation strip (like lava_still.png): with `anim`
 * the frames are stepped over time, otherwise only the first frame shows. No canvas (tests) gives a null texture
 * and the caller falls back to a flat colour.
 */
export function makeTile(url: string, anim?: { fps: number; pingpong?: boolean }): Tile {
  const none: Tile = { tex: null, update() {} };
  if (typeof document === 'undefined') return none;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    if (!g) return none;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    let loaded: HTMLImageElement | null = null;
    let frames = 1;
    let shown = -1;
    const draw = (i: number) => {
      if (!loaded || i === shown) return;
      shown = i;
      g.clearRect(0, 0, 16, 16);
      g.drawImage(loaded, 0, i * loaded.width, loaded.width, loaded.width, 0, 0, 16, 16);
      tex.needsUpdate = true;
    };
    if (typeof Image !== 'undefined') {
      const im = new Image();
      im.onload = () => {
        loaded = im;
        frames = Math.max(1, Math.floor(im.height / im.width));
        shown = -1;
        draw(0);
      };
      im.src = url;
    }
    return {
      tex,
      update(t: number) {
        if (!anim || !loaded || frames < 2) return;
        const k = Math.floor(t * anim.fps);
        let idx: number;
        if (anim.pingpong) {
          const cycle = frames * 2 - 2;
          const m = k % cycle;
          idx = m < frames ? m : cycle - m;
        } else {
          idx = k % frames;
        }
        draw(idx);
      },
    };
  } catch {
    return none;
  }
}

export function buildDarkCastle(): Village {
  const group = new THREE.Group();
  group.name = 'DarkCastleMap4';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<K, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Object3D> = {};
  const gated: { c: AabbCollider; prop: string }[] = [];
  const animated: Tile[] = [];

  // ---- materials ----
  const mats = {} as Record<K, THREE.MeshStandardMaterial>;
  (Object.keys(TILES) as K[]).forEach((k) => {
    const d = TILES[k];
    const t = makeTile(d.url);
    if (t.tex) textures.push(t.tex);
    const m = new THREE.MeshStandardMaterial({ map: t.tex ?? undefined, color: t.tex ? d.tint ?? 0xffffff : d.color, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    materials.push(m);
    mats[k] = m;
  });
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide, transparent: opacity < 1, opacity });
    materials.push(m);
    return m;
  };
  const blue = plain(0x7cc4ff, 0x3a9bff, 1.6);
  const purple = plain(0xc08cff, 0x9a4dff, 1.6);
  const portalGlow = plain(0xa060ff, 0x7a3bff, 1.2, 0.55);
  const iron = plain(0x6b6e78);
  const black = plain(0x14141c);
  const cloth = plain(0x3a1f5c);
  const eye = plain(0x7cc4ff, 0x3a9bff, 2);
  const torchFlame = plain(0xffb347, 0xff8a1f, 2.4);
  const gold = plain(0xf4c542, 0xf4c542, 0.5);
  const chestGlow = plain(0xfff2b0, 0xffd86a, 1.6, 0.75);

  const lavaTile = makeTile(lavaUrl, { fps: 10, pingpong: true });
  animated.push(lavaTile);
  if (lavaTile.tex) textures.push(lavaTile.tex);
  const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTile.tex ?? undefined, color: lavaTile.tex ? 0xffffff : 0xff6a1f });
  materials.push(lavaMat);
  const fireTile = makeTile(soulFireUrl, { fps: 16 });
  animated.push(fireTile);
  if (fireTile.tex) textures.push(fireTile.tex);
  const fireMat = new THREE.MeshBasicMaterial({ map: fireTile.tex ?? undefined, color: fireTile.tex ? 0xffffff : 0x6ac8ff, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
  materials.push(fireMat);

  // ---- helpers ----
  const block = (k: K, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  const pbox = (g: THREE.Object3D, k: K | THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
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
  const solid = (k: K, x0: number, x1: number, z0: number, z1: number, h: number) => {
    block(k, x1 - x0, h, z1 - z0, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };
  const post = (x: number, z: number, half = 0.5) => colliders.push({ minX: x - half, maxX: x + half, minZ: z - half, maxZ: z + half });
  /** Minecraft-style torch: a thin dark-oak stick topped by a bright flame block (merged at the end, no extra lights). */
  const flameBits: THREE.BufferGeometry[] = [];
  const torch = (x: number, y: number, z: number) => {
    block('log', 0.16, 0.7, 0.16, x, y + 0.35, z);
    flameBits.push(new THREE.BoxGeometry(0.3, 0.3, 0.3).translate(x, y + 0.85, z));
    flameBits.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(x, y + 1.12, z));
  };
  /** a torch bolted to a wall: bracket plate plus torch, on the face that points along (nx, nz) */
  const wallTorch = (x: number, y: number, z: number, nx: number, nz: number) => {
    block('obs', nx ? 0.16 : 0.4, 0.4, nz ? 0.16 : 0.4, x + nx * 0.08, y, z + nz * 0.08);
    torch(x + nx * 0.3, y - 0.2, z + nz * 0.3);
  };
  /** a lamp post: log post with a torch on top */
  const lampPost = (x: number, z: number, h = 2.6) => {
    block('log', 0.35, h, 0.35, x, h / 2, z);
    block('obs', 0.7, 0.25, 0.7, x, h + 0.1, z);
    torch(x, h + 0.2, z);
    post(x, z, 0.3);
  };
  /** soul-fire flame: two crossed planes, like Minecraft fire */
  const flameGeo = new THREE.PlaneGeometry(0.9, 1.2);
  geometries.push(flameGeo);
  const flame = (x: number, y: number, z: number) => {
    const a = new THREE.Mesh(flameGeo, fireMat);
    a.position.set(x, y, z);
    const b = new THREE.Mesh(flameGeo, fireMat);
    b.position.set(x, y, z);
    b.rotation.y = Math.PI / 2;
    group.add(a, b);
  };
  const deadTree = (x: number, z: number, h: number, collide = true) => {
    block('log', 0.8, h, 0.8, x, h / 2, z);
    block('log', 0.5, 0.5, 1.8, x, h * 0.62, z + 1.1);
    block('log', 1.6, 0.5, 0.5, x - 1.0, h * 0.8, z);
    block('log', 0.4, 0.4, 1.2, x + 0.4, h + 0.4, z - 0.5);
    if (collide) post(x, z, 0.55);
  };

  // ---- ground (dark blackstone) ----
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  buckets.set('ground', [ground]);

  // =============================================================== approach field (z 33.4 .. 44)
  block('pave', 6, 0.08, 12, 0, 0.04, 39.6); // the road to the bridge
  const r = rng(404);
  for (let i = 0; i < 26; i++) {
    const x = (r() - 0.5) * 64;
    const z = 34.8 + r() * 9;
    if (Math.abs(x) < 3.8) continue;
    if (r() < 0.5) block('soil', 1.6 + r() * 1.8, 0.05, 1.6 + r() * 1.8, x, 0.03, z);
    else block('pave', 0.9 + r() * 1.1, 0.14 + r() * 0.2, 0.9 + r() * 1.1, x, 0.1, z); // rubble
  }
  for (const [x, z, h] of [[-9, 38, 5.2], [11, 40.5, 4.4], [-19, 41, 6], [19, 36, 5], [-30, 39, 4.6], [30, 41, 5.4], [-25, 35.5, 4], [26, 35, 4.8]] as [number, number, number][]) deadTree(x, z, h);
  // torches and war banners along the road
  for (const [x, z] of [[-3.8, 41.5], [3.8, 41.5], [-3.8, 36.5], [3.8, 36.5]] as [number, number][]) {
    lampPost(x, z, 2.4);
  }
  for (const side of [-1, 1]) {
    const bx = side * 7;
    block('log', 0.3, 6.4, 0.3, bx, 3.2, 38);
    block('log', 1.9, 0.3, 0.3, bx + side * 0.8, 6.2, 38);
    post(bx, 38, 0.3);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 0.08), cloth);
    flag.position.set(bx + side * 0.8, 4.4, 38);
    geometries.push(flag.geometry);
    group.add(flag);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.1), eye);
    mark.position.set(bx + side * 0.8, 4.8, 38.06);
    geometries.push(mark.geometry);
    group.add(mark);
  }
  // a broken wooden fence by the road
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const fx = side * (10 + i * 2.2);
      block('plank', 0.3, 1.5 - (i % 2) * 0.6, 0.3, fx, 0.75 - (i % 2) * 0.3, 43);
    }
    block('plank', 7, 0.2, 0.2, side * 12.6, 1.0, 43);
  }

  // =============================================================== lava moat (z 27.4 .. 33.4) and the Bridge
  const MZ0 = 27.4;
  const MZ1 = 33.4;
  const lava = new THREE.PlaneGeometry(88, MZ1 - MZ0);
  lava.rotateX(-Math.PI / 2);
  const lu = lava.getAttribute('uv');
  for (let i = 0; i < lu.count; i++) lu.setXY(i, lu.getX(i) * 88, lu.getY(i) * (MZ1 - MZ0));
  lava.translate(0, 0.06, (MZ0 + MZ1) / 2);
  geometries.push(lava);
  group.add(new THREE.Mesh(lava, lavaMat));
  // stone coping on both banks (the bridge side is open) and at the ends
  for (const side of [-1, 1]) {
    block('wall', 41, 0.5, 0.5, side * 23.5, 0.25, MZ0 - 0.05);
    block('wall', 41, 0.5, 0.5, side * 23.5, 0.25, MZ1 + 0.05);
    block('wall', 0.5, 0.5, MZ1 - MZ0 + 0.6, side * 43.75, 0.25, (MZ0 + MZ1) / 2);
    colliders.push({ minX: side < 0 ? -44.6 : 3, maxX: side < 0 ? -3 : 44.6, minZ: MZ0, maxZ: MZ1 }); // nobody swims in lava
  }
  // the Bridge: dark oak deck on stone beams, log posts and rails
  const deckZ = (26.8 + MZ1) / 2;
  const deckLen = MZ1 - 26.8;
  block('plank', 6, 0.1, deckLen, 0, 0.1, deckZ);
  for (const side of [-1, 1]) {
    block('wall', 0.7, 0.8, deckLen, side * 3.15, 0.4, deckZ);
    for (let z = 28; z <= 33; z += 1.65) block('log', 0.4, 1.8, 0.4, side * 3.15, 0.9, z);
    block('log', 0.3, 0.3, deckLen, side * 3.15, 1.75, deckZ);
  }
  // brazier posts at the start of the bridge
  for (const [x, z] of [[-3.7, 34.4], [3.7, 34.4]] as [number, number][]) {
    block('wall', 1.0, 2.6, 1.0, x, 1.3, z);
    block('brick', 1.4, 0.4, 1.4, x, 2.8, z);
    flame(x, 3.6, z);
    post(x, z, 0.55);
  }

  // =============================================================== outer wall, gate, towers
  const WZ = 26;
  const WX = 34;
  const WH = 7;
  solid('wall', -WX - 0.8, -3, WZ - 0.8, WZ + 0.8, WH);
  solid('wall', 3, WX + 0.8, WZ - 0.8, WZ + 0.8, WH);
  block('wall', 6, 1.4, 1.6, 0, 6.3, WZ); // lintel over the gate
  solid('wall', -WX - 0.8, WX + 0.8, -WX - 0.8, -WX + 0.8, WH); // back wall at z = -34
  solid('wall', -WX - 0.8, -WX + 0.8, -WX + 0.8, WZ - 0.8, WH);
  solid('wall', WX - 0.8, WX + 0.8, -WX + 0.8, WZ - 0.8, WH);
  for (const [cx, cz] of [[-WX, -WX], [WX, -WX], [-WX, WZ], [WX, WZ]] as [number, number][]) {
    block('deep', 5, 12, 5, cx, 6, cz);
    block('brick', 5.8, 1.2, 5.8, cx, 12.6, cz);
    block('brick', 3.6, 1.2, 3.6, cx, 13.8, cz);
    block('brick', 1.6, 1.4, 1.6, cx, 15.1, cz);
  }
  for (const side of [-1, 1]) {
    block('deep', 3.6, 11, 3.6, side * 5.2, 5.5, WZ); // gate towers
    block('brick', 4.4, 1.1, 4.4, side * 5.2, 11.5, WZ);
    block('brick', 2.4, 1.1, 2.4, side * 5.2, 12.6, WZ);
    pbox(group, blue, 0.5, 1.4, 0.3, side * 5.2, 7.5, WZ + 1.9);
  }
  for (let x = -WX; x <= WX; x += 3) {
    if (Math.abs(x) > 7) block('wall', 1.2, 1.1, 1.4, x, WH + 0.55, WZ);
    block('wall', 1.2, 1.1, 1.4, x, WH + 0.55, -WX);
  }
  for (let z = -WX + 3; z < WZ - 2; z += 3) {
    block('wall', 1.4, 1.1, 1.2, -WX, WH + 0.55, z);
    block('wall', 1.4, 1.1, 1.2, WX, WH + 0.55, z);
  }

  // gate (closed) and gate (open leaves), same prop names as the interior castle
  const gate = newProp('gate', true);
  pbox(gate, 'plank', 6, 5.6, 0.7, 0, 2.8, WZ);
  pbox(gate, iron, 6.2, 0.3, 0.8, 0, 1.2, WZ);
  pbox(gate, iron, 6.2, 0.3, 0.8, 0, 4.2, WZ);
  pbox(gate, blue, 0.6, 0.6, 0.2, 0, 3.0, WZ + 0.45);
  gated.push({ c: { minX: -3, maxX: 3, minZ: WZ - 0.6, maxZ: WZ + 0.6 }, prop: 'gate' });
  const gateOpen = newProp('gateOpen', false);
  pbox(gateOpen, 'plank', 0.7, 5.6, 2.8, -3.2, 2.8, WZ - 1.6);
  pbox(gateOpen, 'plank', 0.7, 5.6, 2.8, 3.2, 2.8, WZ - 1.6);

  // =============================================================== courtyard
  block('floor', 66.4, 0.08, 58.4, 0, 0.04, -4); // inside the walls: x -33.2..33.2, z -33.2..25.2
  block('path', 4, 0.1, 27.2, 0, 0.06, 11.6); // gate -> plaza
  block('path', 12, 0.1, 12, 0, 0.06, -8); // plaza with the third seal
  block('path', 14, 0.1, 3.4, 13, 0.06, -8); // plaza -> Princess's Tower
  block('path', 4, 0.1, 12, 22, 0.06, -8);
  block('path', 14.7, 0.1, 3.4, -13.35, 0.06, -8); // plaza -> Great Keep
  block('path', 3.4, 0.1, 8, -19, 0.06, -12);
  // braziers (soul fire) in two rows
  for (const [x, z] of [[-12, 22], [12, 22], [-12, 6], [12, 6], [-12, -12], [12, -12]] as [number, number][]) {
    block('wall', 1.4, 3.4, 1.4, x, 1.7, z);
    block('brick', 1.9, 0.4, 1.9, x, 3.6, z);
    flame(x, 4.5, z);
    post(x, z, 0.7);
  }
  // dark knight statues flanking the gate
  for (const side of [-1, 1]) {
    const sx = side * 8;
    block('wall', 1.6, 0.6, 1.6, sx, 0.3, 22);
    block('deep', 1.0, 2.4, 0.8, sx, 1.8, 22);
    block('obs', 0.8, 0.8, 0.8, sx, 3.4, 22);
    block('wall', 0.2, 2.8, 0.2, sx + side * 0.8, 2.0, 22.4);
    post(sx, 22, 0.9);
  }
  // crates and barrels by the walls
  for (const [x, z, s] of [[-31, 22, 1.5], [-29.2, 22.4, 1.2], [-31, 20.2, 1.3], [-30.4, 21.6, 1.1], [31, 18, 1.5], [29.3, 18.5, 1.2], [31, 16.2, 1.3]] as [number, number, number][]) {
    const y = x === -30.4 ? 1.5 + s / 2 : s / 2;
    block('plank', s, s, s, x, y, z);
    if (x !== -30.4) post(x, z, s / 2 + 0.1);
  }
  deadTree(-26, 8, 5);
  deadTree(27, 11, 4.4);

  // torches: lamp posts along the gate road and the plaza, wall torches round the courtyard, at the tower door and keep arch
  for (const [x, z] of [[-3.4, 16], [3.4, 16], [-3.4, 4], [3.4, 4], [-3.4, -3], [3.4, -3]] as [number, number][]) lampPost(x, z);
  for (let z = -28; z <= 20; z += 8) {
    wallTorch(-WX + 0.8 + 0.1, 3.2, z, 1, 0);
    wallTorch(WX - 0.8 - 0.1, 3.2, z, -1, 0);
  }
  for (const x of [-26, -14, 14, 26]) wallTorch(x, 3.2, WZ - 0.8 - 0.1, 0, -1); // inside face of the front wall
  for (const x of [8, 20]) wallTorch(x, 3.2, -WX + 0.8 + 0.1, 0, 1); // inside face of the back wall
  for (const dx of [-2.2, 2.2]) wallTorch(22 + dx, 2.6, -22 + 8 + 0.1, 0, 1); // by the tower door
  for (const x of [-22.6, -15.4]) wallTorch(x, 2.6, -16 + 0.1, 0, 1); // by the keep arch

  // loot chests: dark oak with iron bands, closed (chestN) and open with a glow (chestNOpen). Solid, so the hero stands in front.
  const chestAt: [number, number, number][] = [[1, 8.5, 18], [2, 9, -1], [3, 28, -10]];
  for (const [i, x, z] of chestAt) {
    const mk = (g: THREE.Group, open: boolean) => {
      pbox(g, 'plank', 1.3, 0.75, 0.9, 0, 0.38, 0);
      pbox(g, iron, 1.36, 0.14, 0.96, 0, 0.62, 0);
      pbox(g, iron, 0.14, 0.76, 0.96, -0.45, 0.38, 0);
      pbox(g, iron, 0.14, 0.76, 0.96, 0.45, 0.38, 0);
      const lid = pbox(g, 'plank', 1.3, 0.3, 0.9, 0, 0.9, 0);
      if (open) {
        lid.position.set(0, 1.22, -0.55);
        lid.rotation.x = -1.7;
        pbox(g, chestGlow, 1.0, 0.1, 0.6, 0, 0.78, 0);
      } else {
        pbox(g, gold, 0.2, 0.22, 0.08, 0, 0.8, 0.47);
      }
    };
    mk(newProp('chest' + i, true, x, z), false);
    mk(newProp('chest' + i + 'Open', false, x, z), true);
    colliders.push({ minX: x - 0.75, maxX: x + 0.75, minZ: z - 0.55, maxZ: z + 0.55 });
  }

  // Magic Seals on the floor (props: seal1-3)
  const sealGlyph = (g: THREE.Group) => {
    pbox(g, 'sand', 3.8, 0.08, 3.8, 0, 0.1, 0);
    pbox(g, black, 3.2, 0.1, 3.2, 0, 0.14, 0);
    pbox(g, blue, 2.4, 0.14, 2.4, 0, 0.18, 0);
    pbox(g, black, 1.4, 0.16, 1.4, 0, 0.2, 0);
    pbox(g, blue, 0.6, 0.18, 0.6, 0, 0.22, 0);
  };
  for (const [i, x, z] of [[1, -14, 10], [2, 14, 10], [3, 0, -8]] as [number, number, number][]) sealGlyph(newProp('seal' + i, true, x, z));

  // =============================================================== Great Keep (north-west, solid)
  const KX0 = -31;
  const KX1 = -7;
  const KZ0 = -33;
  const KZ1 = -16;
  const kcx = (KX0 + KX1) / 2;
  const kcz = (KZ0 + KZ1) / 2;
  solid('deep', KX0, KX1, KZ0, KZ1, 12);
  block('brick', KX1 - KX0 + 1.6, 1.2, KZ1 - KZ0 + 1.6, kcx, 12.6, kcz);
  block('brick', KX1 - KX0 - 4, 1.2, KZ1 - KZ0 - 4, kcx, 13.8, kcz);
  block('brick', KX1 - KX0 - 12, 1.2, KZ1 - KZ0 - 10, kcx, 15.0, kcz);
  for (const [x, z] of [[KX0, KZ0], [KX1, KZ0], [KX0, KZ1], [KX1, KZ1]] as [number, number][]) {
    block('wall', 2.4, 17, 2.4, x, 8.5, z);
    block('brick', 3.2, 1.2, 3.2, x, 17.6, z);
    block('brick', 1.6, 1.6, 1.6, x, 18.9, z);
  }
  // arch (crying obsidian) with a purple glow, facing the plaza
  block('accent', 1.2, 6, 1.4, -21.6, 3, KZ1 + 0.3);
  block('accent', 1.2, 6, 1.4, -16.4, 3, KZ1 + 0.3);
  block('accent', 6.4, 1.2, 1.4, -19, 6.6, KZ1 + 0.3);
  pbox(group, portalGlow, 4, 6, 0.1, -19, 3, KZ1 + 0.05);
  for (const x of [-28, -25, -13, -10]) for (const y of [4.5, 8.5]) pbox(group, y > 6 ? purple : blue, 0.8, 1.4, 0.3, x, y, KZ1 + 0.1);

  // =============================================================== Princess's Tower (north-east, hollow, tall)
  const tx = 22;
  const tz = -22;
  const R = 8;
  const TH = 9;
  solid('deep', tx - R, tx + R, tz - R, tz - R + 1, TH);
  solid('deep', tx - R, tx - R + 1, tz - R, tz + R, TH);
  solid('deep', tx + R - 1, tx + R, tz - R, tz + R, TH);
  solid('deep', tx - R, tx - 1.2, tz + R - 1, tz + R, TH);
  solid('deep', tx + 1.2, tx + R, tz + R - 1, tz + R, TH);
  block('deep', 2.4, 5.6, 1, tx, TH - 2.8, tz + R - 0.5); // above the door
  block('deep', 2 * R, 1, 2 * R, tx, TH + 0.5, tz); // ceiling of the hall
  block('floor', 14, 0.1, 14, tx, 0.06, tz);
  for (const [x, z] of [[tx - R, tz - R], [tx + R, tz - R], [tx - R, tz + R], [tx + R, tz + R]] as [number, number][]) {
    block('wall', 2.4, 18, 2.4, x, 9, z);
    block('brick', 3.2, 1.2, 3.2, x, 18.6, z);
    block('brick', 1.8, 1.4, 1.8, x, 19.9, z);
  }
  // the tall spire above the hall: shaft, crown and a blue beacon
  block('wall', 10, 8, 10, tx, TH + 1 + 4, tz);
  block('brick', 12, 1, 12, tx, 18.5, tz);
  block('brick', 9, 1, 9, tx, 19.5, tz);
  block('brick', 6, 1, 6, tx, 20.5, tz);
  block('brick', 3, 1.4, 3, tx, 21.7, tz);
  pbox(group, blue, 1, 2.2, 1, tx, 23.5, tz);
  const winG = newProp('towerWindows', true);
  for (const [dx, y] of [[-4.6, 5.2], [-3.2, 5.2], [3.2, 5.2], [4.6, 5.2], [-4.6, 7.4], [4.6, 7.4]] as [number, number][]) pbox(winG, blue, 0.7, 1.1, 0.3, tx + dx, y, tz + R + 0.1);
  for (const [dx, y] of [[-2.4, 12.5], [2.4, 12.5], [-2.4, 15.5], [2.4, 15.5], [0, 14]] as [number, number][]) pbox(winG, blue, 0.8, 1.4, 0.3, tx + dx, y, tz + 5.1);
  for (const dz of [-2.4, 2.4]) {
    pbox(winG, blue, 0.3, 1.4, 0.8, tx + 5.1, 14, tz + dz);
    pbox(winG, blue, 0.3, 1.4, 0.8, tx - 5.1, 14, tz + dz);
  }
  // door (closed by the Dark Lord's magic until the story opens it)
  const towerDoor = newProp('towerDoor', true);
  pbox(towerDoor, iron, 2.4, 3.4, 0.4, tx, 1.7, tz + R - 0.5);
  pbox(towerDoor, blue, 0.5, 0.5, 0.5, tx, 1.8, tz + R + 0.0);
  gated.push({ c: { minX: tx - 1.2, maxX: tx + 1.2, minZ: tz + R - 1.1, maxZ: tz + R + 0.1 }, prop: 'towerDoor' });

  // =============================================================== distant spires beyond the map edge
  const sr = rng(77);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + sr() * 0.3;
    const dist = 62 + sr() * 18;
    const sx = Math.cos(a) * dist;
    const sz = Math.sin(a) * dist;
    const base = 5 + sr() * 3;
    const widths = [6, 4.4, 3, 1.6];
    let y = 0;
    widths.forEach((w, j) => {
      const h = base * (1 - j * 0.12);
      block(j % 2 ? 'deep' : 'wall', w, h, w, sx, y + h / 2, sz);
      y += h;
    });
  }

  // =============================================================== lights
  // 8 point lights in all: warm torch pools along the road and courtyard, cold blue in the tower, purple at the keep, lava glow
  const warm = (x: number, y: number, z: number, i: number, d: number) => {
    const l = new THREE.PointLight(0xffa24a, i, d, 1.3);
    l.position.set(x, y, z);
    return l;
  };
  const lApproach = warm(0, 4.5, 38, 9, 26);
  const lGate = warm(0, 4.5, 19, 10, 28);
  const lMid = warm(0, 4.5, 3, 10, 28);
  const lPlaza = warm(10, 4.5, -8, 9, 26);
  const lDoor = warm(22, 4, -11, 8, 20);
  const lTower = new THREE.PointLight(0x5aaaff, 5, 26, 1.4);
  lTower.position.set(tx, 5, tz);
  const lLava = new THREE.PointLight(0xff6a1f, 7, 40, 1.2);
  lLava.position.set(0, 2.2, 30.4);
  const lKeep = new THREE.PointLight(0xb070ff, 5, 18, 1.4);
  lKeep.position.set(-19, 4, KZ1 + 3);
  const warmLights = [lApproach, lGate, lMid, lPlaza, lDoor];
  group.add(lTower, lLava, lKeep, ...warmLights);
  if (flameBits.length) {
    const fm = mergeGeometries(flameBits, false);
    flameBits.forEach((g) => g.dispose());
    if (fm) {
      geometries.push(fm);
      group.add(new THREE.Mesh(fm, torchFlame));
    }
  }

  // ---- merge static blocks ----
  buckets.forEach((geos, k) => {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.receiveShadow = k === 'ground' || k === 'floor' || k === 'path' || k === 'pave' || k === 'soil' || k === 'wall' || k === 'deep';
    mesh.castShadow = k !== 'ground' && k !== 'floor' && k !== 'path' && k !== 'soil';
    group.add(mesh);
  });

  const live = colliders;
  for (const g of gated) if (props[g.prop].visible) live.push(g.c);

  return {
    group,
    colliders: live,
    bounds: 44,
    props,
    update(t: number) {
      animated.forEach((a) => a.update(t));
      lTower.intensity = 5 + Math.sin(t * 3) * 0.6;
      lLava.intensity = 7 + Math.sin(t * 2.3) * 1;
      warmLights.forEach((l, i) => (l.intensity = [9, 10, 10, 9, 8][i] + Math.sin(t * (7 + i) + i) * 0.7 + Math.sin(t * 3.1 + i * 2) * 0.4));
      torchFlame.emissiveIntensity = 2.4 + Math.sin(t * 9) * 0.3;
      lKeep.intensity = 5 + Math.sin(t * 4.2) * 0.8;
      for (const g of gated) {
        const on = props[g.prop].visible;
        const idx = live.indexOf(g.c);
        if (on && idx < 0) live.push(g.c);
        if (!on && idx >= 0) live.splice(idx, 1);
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
