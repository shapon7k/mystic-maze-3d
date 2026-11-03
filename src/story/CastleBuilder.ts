/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintTile, tiledBox, TexKind, AabbCollider, Village, tileTint } from './VillageBuilder';

/**
 * Malgrath's Dark Castle for "The Lost Princess" levels 4-6. One bounded scene with three zones
 * (x east, z south, bounds +-42):
 *  - Courtyard (south half): outer wall at +-36, gate gap at x = 0, z = +36, three Magic Seals on the ground.
 *  - Princess's Tower (north-east, centre 22,-22): hollow 16x16 room, door in the south wall at x = 22,
 *    a cell behind an iron door (partition at z = -27), three Magic Runes lying around, three rune slots.
 *  - Crystal Chamber (north-west, centre -22,-22): hollow 16x16 room with the floating Magic Crystal and
 *    three Magic Seals around it.
 *
 * Props: gate, gateOpen, towerDoor, cellDoor, seal1-3, rune1-3, slot1-3, slotLit1-3, crystal, bseal1-3, barrier.
 * Door/gate colliders only exist while their prop is visible.
 */
export function buildCastle(): Village {
  const group = new THREE.Group();
  group.name = 'DarkCastle';
  const colliders: AabbCollider[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const buckets = new Map<TexKind, THREE.BufferGeometry[]>();
  const props: Record<string, THREE.Object3D> = {};
  const gated: { c: AabbCollider; prop: string }[] = [];

  const mats = {} as Record<TexKind, THREE.MeshStandardMaterial>;
  const kinds: TexKind[] = ['grass', 'dirt', 'plank', 'bark', 'leaves', 'stone', 'roof', 'coal', 'wool', 'cobble'];
  kinds.forEach((k, i) => {
    const t = paintTile(k, i + 1);
    if (t) textures.push(t);
    const m = new THREE.MeshStandardMaterial({ map: t ?? undefined, color: t ? tileTint(k) : 0x888888, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    materials.push(m);
    mats[k] = m;
  });
  // everything is dark and cold
  mats.stone.color.setHex(0x4b4b60);
  mats.cobble.color.setHex(0x6a6a7c);
  mats.plank.color.setHex(0x5a4030);
  mats.roof.color.setHex(0x3a3048);
  const plain = (color: number, emissive = 0, ei = 0, opacity = 1) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, emissive, emissiveIntensity: ei, side: THREE.DoubleSide, transparent: opacity < 1, opacity });
    materials.push(m);
    return m;
  };
  const blue = plain(0x7cc4ff, 0x3a9bff, 1.6);
  const purple = plain(0xc08cff, 0x9a4dff, 1.6);
  const iron = plain(0x6b6e78);
  const black = plain(0x14141c);

  const block = (k: TexKind, w: number, h: number, d: number, x: number, y: number, z: number) => {
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(tiledBox(w, h, d, x, y, z));
  };
  const pbox = (g: THREE.Group, k: TexKind | THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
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
  const wall = (k: TexKind, x0: number, x1: number, z0: number, z1: number, h: number) => {
    block(k, x1 - x0, h, z1 - z0, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };

  // ---- ground ----
  const ground = new THREE.PlaneGeometry(240, 240);
  ground.rotateX(-Math.PI / 2);
  const gu = ground.getAttribute('uv');
  for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 240, gu.getY(i) * 240);
  buckets.set('cobble', [ground]);
  block('dirt', 24, 0.06, 74, 0, 0.03, 0); // darker path inside
  mats.dirt.color.setHex(0x3a3340);

  // ---- outer wall with gate gap ----
  const W = 36;
  wall('stone', -W - 0.8, -3, W - 0.8, W + 0.8, 7);
  wall('stone', 3, W + 0.8, W - 0.8, W + 0.8, 7);
  block('stone', 6, 1.4, 1.6, 0, 6.3, W); // lintel over the gate
  wall('stone', -W - 0.8, W + 0.8, -W - 0.8, -W + 0.8, 7);
  wall('stone', -W - 0.8, -W + 0.8, -W + 0.8, W - 0.8, 7);
  wall('stone', W - 0.8, W + 0.8, -W + 0.8, W - 0.8, 7);
  for (const [cx, cz] of [[-W, -W], [W, -W], [-W, W], [W, W]] as [number, number][]) {
    block('stone', 5, 11, 5, cx, 5.5, cz);
    block('roof', 5.6, 1.2, 5.6, cx, 11.6, cz);
  }
  for (const side of [-1, 1]) {
    // gate towers
    block('stone', 3.6, 10, 3.6, side * 5.2, 5, W);
    block('roof', 4.2, 1.1, 4.2, side * 5.2, 10.5, W);
  }
  // battlements
  for (let x = -W; x <= W; x += 3) {
    if (Math.abs(x) > 6) block('stone', 1.2, 1.1, 1.4, x, 7.55, W);
    block('stone', 1.2, 1.1, 1.4, x, 7.55, -W);
  }

  // ---- gate (closed leaf) and gate (open leaves) ----
  const gate = newProp('gate', true);
  pbox(gate, 'plank', 6, 5.6, 0.7, 0, 2.8, W);
  pbox(gate, iron, 6.2, 0.3, 0.8, 0, 1.2, W);
  pbox(gate, iron, 6.2, 0.3, 0.8, 0, 4.2, W);
  gated.push({ c: { minX: -3, maxX: 3, minZ: W - 0.6, maxZ: W + 0.6 }, prop: 'gate' });
  const gateOpen = newProp('gateOpen', false);
  pbox(gateOpen, 'plank', 0.7, 5.6, 2.8, -3.2, 2.8, W - 1.6);
  pbox(gateOpen, 'plank', 0.7, 5.6, 2.8, 3.2, 2.8, W - 1.6);

  // ---- courtyard dressing ----
  for (const [x, z] of [[-12, 30], [12, 30], [-12, 14], [12, 14], [-12, -2], [12, -2]] as [number, number][]) {
    block('cobble', 1.4, 3.4, 1.4, x, 1.7, z);
    block('stone', 1.8, 0.4, 1.8, x, 3.5, z);
    colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
  }
  const flame = plain(0x7cc4ff, 0x3a9bff, 2);
  for (const [x, z] of [[-12, 30], [12, 30], [-12, 14], [12, 14], [-12, -2], [12, -2]] as [number, number][]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), flame);
    f.position.set(x, 4, z);
    geometries.push(f.geometry);
    group.add(f);
  }
  // dead trees outside the walls
  for (const [x, z] of [[-20, 40], [22, 41], [-34, 44], [34, 46]] as [number, number][]) block('bark', 0.8, 4.5, 0.8, x, 2.25, z);

  // ---- courtyard Magic Seals ----
  const sealGlyph = (g: THREE.Group) => {
    pbox(g, black, 3.2, 0.1, 3.2, 0, 0.08, 0);
    pbox(g, blue, 2.4, 0.14, 2.4, 0, 0.12, 0);
    pbox(g, black, 1.4, 0.16, 1.4, 0, 0.14, 0);
    pbox(g, blue, 0.6, 0.18, 0.6, 0, 0.16, 0);
  };
  for (const [i, x, z] of [[1, -14, 20], [2, 14, 20], [3, 0, 4]] as [number, number, number][]) sealGlyph(newProp('seal' + i, true, x, z));

  // ---- Princess's Tower (north-east) ----
  const tx = 22;
  const tz = -22;
  const R = 8;
  const TH = 9;
  wall('stone', tx - R, tx + R, tz - R, tz - R + 1, TH); // north
  wall('stone', tx - R, tx - R + 1, tz - R, tz + R, TH); // west
  wall('stone', tx + R - 1, tx + R, tz - R, tz + R, TH); // east
  wall('stone', tx - R, tx - 1.2, tz + R - 1, tz + R, TH); // south-left
  wall('stone', tx + 1.2, tx + R, tz + R - 1, tz + R, TH); // south-right
  block('stone', 2.4, 5.6, 1, tx, TH - 2.8, tz + R - 0.5); // above the door
  for (const [x, z] of [[tx - R, tz - R], [tx + R, tz - R], [tx - R, tz + R], [tx + R, tz + R]] as [number, number][]) {
    block('stone', 2.4, 18, 2.4, x, 9, z);
    block('roof', 3, 1.4, 3, x, 18.7, z);
  }
  // glowing windows on the outside of the south face
  const winG = newProp('towerWindows', true);
  for (const [dx, y] of [[-4.6, 5.2], [-3.2, 5.2], [3.2, 5.2], [4.6, 5.2], [-4.6, 7.4], [4.6, 7.4]] as [number, number][]) pbox(winG, blue, 0.7, 1.1, 0.3, tx + dx, y, tz + R + 0.1);
  // door
  const towerDoor = newProp('towerDoor', true);
  pbox(towerDoor, iron, 2.4, 3.4, 0.4, tx, 1.7, tz + R - 0.5);
  pbox(towerDoor, blue, 0.5, 0.5, 0.5, tx, 1.8, tz + R + 0.0);
  gated.push({ c: { minX: tx - 1.2, maxX: tx + 1.2, minZ: tz + R - 1.1, maxZ: tz + R + 0.1 }, prop: 'towerDoor' });
  // cell partition at z = -27 with an iron door gap at x = 22
  const pz = -27;
  wall('stone', tx - R + 1, tx - 1.2, pz - 0.4, pz + 0.4, 6);
  wall('stone', tx + 1.2, tx + R - 1, pz - 0.4, pz + 0.4, 6);
  block('stone', 2.4, 2.6, 0.8, tx, 4.7, pz);
  const cellDoor = newProp('cellDoor', true);
  for (let i = -2; i <= 2; i++) pbox(cellDoor, iron, 0.14, 3.4, 0.14, tx + i * 0.5, 1.7, pz);
  pbox(cellDoor, iron, 2.4, 0.14, 0.14, tx, 1.2, pz);
  pbox(cellDoor, iron, 2.4, 0.14, 0.14, tx, 2.6, pz);
  gated.push({ c: { minX: tx - 1.2, maxX: tx + 1.2, minZ: pz - 0.5, maxZ: pz + 0.5 }, prop: 'cellDoor' });
  // tower floor
  block('cobble', 14, 0.1, 14, tx, 0.06, tz);
  // runes (pick-ups) and slots beside the cell door
  const runeMat = [plain(0xff8a5c, 0xff5a1f, 1.6), plain(0x7cffa0, 0x1fe05a, 1.6), plain(0x7cc4ff, 0x3a9bff, 1.6)];
  for (const [i, x, z] of [[1, 17.5, -17.5], [2, 27, -18.5], [3, 17.5, -23.5]] as [number, number, number][]) {
    const r = newProp('rune' + i, true, x, z);
    pbox(r, 'cobble', 0.8, 0.5, 0.8, 0, 0.25, 0);
    pbox(r, runeMat[i - 1], 0.4, 0.4, 0.4, 0, 1.0, 0).rotation.y = 0.7;
  }
  const slotX = [tx - 3.6, tx + 3.6, tx];
  const slotY = [2.2, 2.2, 3.9];
  slotX.forEach((x, k) => {
    const sl = newProp('slot' + (k + 1), true);
    pbox(sl, black, 0.9, 0.9, 0.2, x, slotY[k], pz + 0.45);
    const lit = newProp('slotLit' + (k + 1), false);
    pbox(lit, runeMat[k], 0.6, 0.6, 0.3, x, slotY[k], pz + 0.5);
  });

  // ---- Crystal Chamber (north-west) ----
  const cx = -22;
  const cz = -22;
  wall('stone', cx - R, cx + R, cz - R, cz - R + 1, TH);
  wall('stone', cx - R, cx - R + 1, cz - R, cz + R, TH);
  wall('stone', cx + R - 1, cx + R, cz - R, cz + R, TH);
  wall('stone', cx - R, cx - 1.6, cz + R - 1, cz + R, TH);
  wall('stone', cx + 1.6, cx + R, cz + R - 1, cz + R, TH);
  block('stone', 3.2, 5.6, 1, cx, TH - 2.8, cz + R - 0.5);
  block('dirt', 14, 0.1, 14, cx, 0.07, cz);
  block('cobble', 5, 0.4, 5, cx, 0.2, cz);
  block('stone', 1.6, 1.2, 1.6, cx, 0.8, cz);
  colliders.push({ minX: cx - 0.9, maxX: cx + 0.9, minZ: cz - 0.9, maxZ: cz + 0.9 });
  const crystal = newProp('crystal', true, cx, cz);
  const cMesh = pbox(crystal, purple, 1.1, 2.2, 1.1, 0, 3.0, 0);
  cMesh.rotation.y = 0.8;
  pbox(crystal, purple, 0.6, 1.2, 0.6, 0.9, 2.2, 0.4).rotation.y = 0.3;
  for (const [i, k] of [[1, 90], [2, 210], [3, 330]] as [number, number][]) {
    const a = (k * Math.PI) / 180;
    const bs = newProp('bseal' + i, true, cx + Math.cos(a) * 5.2, cz + Math.sin(a) * 5.2);
    pbox(bs, 'cobble', 1.2, 0.8, 1.2, 0, 0.4, 0);
    pbox(bs, black, 0.9, 1.8, 0.9, 0, 1.7, 0);
    pbox(bs, purple, 0.55, 0.55, 0.55, 0, 2.9, 0).rotation.y = 0.8;
  }
  const barrier = newProp('barrier', false, cx, cz);
  pbox(barrier, plain(0x9a6bff, 0x7a3bff, 0.6, 0.28), 7, 7, 7, 0, 3.5, 0);
  gated.push({ c: { minX: cx - 3.5, maxX: cx + 3.5, minZ: cz - 3.5, maxZ: cz + 3.5 }, prop: 'barrier' });

  // lights: tower (blue), chamber (purple), courtyard (cold)
  const lTower = new THREE.PointLight(0x5aaaff, 5, 24, 1.4);
  lTower.position.set(tx, 5, tz);
  const lChamber = new THREE.PointLight(0xb070ff, 7, 24, 1.3);
  lChamber.position.set(cx, 5, cz);
  const lYard = new THREE.PointLight(0x6aa0ff, 4, 36, 1.2);
  lYard.position.set(0, 7, 18);
  group.add(lTower, lChamber, lYard);

  // ---- merge static blocks ----
  buckets.forEach((geos, k) => {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    geos.forEach((g) => g.dispose());
    if (!merged) return;
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, mats[k]);
    mesh.receiveShadow = k === 'cobble' || k === 'dirt' || k === 'stone';
    mesh.castShadow = k !== 'cobble' && k !== 'dirt';
    group.add(mesh);
  });

  const live = colliders;
  for (const g of gated) if (props[g.prop].visible) live.push(g.c);

  return {
    group,
    colliders: live,
    bounds: 42,
    props,
    update(t: number) {
      lTower.intensity = 5 + Math.sin(t * 3) * 0.6;
      lChamber.intensity = 7 + Math.sin(t * 4.2) * 1.2;
      props.crystal.position.y = Math.sin(t * 1.6) * 0.25;
      props.crystal.rotation.y = t * 0.5;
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
