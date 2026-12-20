/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeStaticByMaterial } from './mergeModel';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lotOfSite, lotsInCell, lotCentre } from '../world';
import { loadCityModel, modelClips } from './CityModels';
import { HOUSE, houseDoorCentre, houseDoorCollider, prepareHouseTemplate } from './HouseInterior';
import { makeSchoolLabel, type SchoolLabelKey } from './SchoolBuilder';
import { buildSpecial, disposeSpecial, type HouseSpot, type SpecialFloor, type SpecialParts } from './islandSpecialParts';
import { rng, type AabbCollider } from './VillageBuilder';

/**
 * THE HAND-BUILT PLACES, STREAMED (session S8 of Docs/city-map-plan.md): School, walk-in House, Park, Plaza, Tower, Shop and Helipad (the geometry
 * is islandSpecialParts.ts). They are built with the 40 m cell their lot lies in (`buildCell` / `freeCell`, like the kit buildings), and their
 * colliders join the village's shared `colliders` array. Four things are not per cell:
 *  - the helicopter stands on the helipad all the time (`heli`, a small group; hidden until the glTF has loaded),
 *  - the glTF of the house, its animated door and the roof that hides while the hero is inside (same logic as CityBuilder.ts),
 *  - `floorAt(x, z)`: the height above the ground where the hero stands on a house step / floor (the island's `heightAt` adds it),
 *  - a door sound hook (`setSfx`).
 */

interface Placed {
  parts: SpecialParts;
  colliders: AabbCollider[];
  group: THREE.Group;
  geos: THREE.BufferGeometry[];
  house: THREE.Object3D | null;
  roof: THREE.Object3D[];
  door: DoorState | null;
}
// (the house clone and the door holder are children of the specials group itself, not of `Placed.group`: findHouseAt() looks at the grandchildren of the village group)
interface DoorState {
  mixer: THREE.AnimationMixer;
  open: THREE.AnimationAction;
  close: THREE.AnimationAction;
  isOpen: boolean;
  cx: number;
  cz: number;
  block: AabbCollider;
  holder: THREE.Group;
}

export interface IslandSpecials {
  group: THREE.Group;
  /** The helicopter on the helipad (`userData.rotors` once loaded); StoryDirector flies it like the old city's one. */
  heli: THREE.Group;
  buildCell(cx: number, cz: number): void;
  freeCell(cx: number, cz: number): void;
  builtCells(): number;
  /** Height above the ground on a house step or floor at (x, z), or null (not on one). */
  floorAt(x: number, z: number): number | null;
  setHero(x: number, z: number): void;
  setSfx(fn: ((name: string, volume?: number) => void) | undefined): void;
  update(t: number): void;
  dispose(): void;
}

export function createIslandSpecials(colliders: AabbCollider[], base: number): IslandSpecials {
  const group = new THREE.Group();
  group.name = 'IslandSpecials';
  const cells = new Map<string, Placed[]>();
  const disposables: { dispose(): void }[] = [];
  let heroX = 0;
  let heroZ = 0;
  let lastT = Number.NaN;
  let sfx: ((name: string, volume?: number) => void) | undefined;
  let houseTemplate: THREE.Object3D | null = null;
  let doorTemplate: THREE.Object3D | null = null;
  let disposed = false;

  // ---- materials (a window texture needs a canvas: without one, plain tinted walls) ----
  const winCanvas = (lit: boolean): THREE.Texture | null => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (!g) return null;
    g.fillStyle = lit ? '#000' : '#ffffff';
    g.fillRect(0, 0, 64, 64);
    const rr = rng(lit ? 5 : 9);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        const x = 5 + i * 15;
        const yy = 8 + j * 28;
        if (lit) {
          if (rr() < 0.4) {
            g.fillStyle = '#ffd98a';
            g.fillRect(x, yy, 9, 16);
          }
        } else {
          g.fillStyle = '#35506b';
          g.fillRect(x, yy, 9, 16);
        }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    disposables.push(t);
    return t;
  };
  const wallTex = winCanvas(false);
  const litTex = winCanvas(true);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex ?? undefined, vertexColors: true, emissiveMap: litTex ?? undefined, emissive: litTex ? 0xffffff : 0x000000, emissiveIntensity: 0.35, roughness: 0.95 });
  const staticMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  disposables.push(wallMat, staticMat, glowMat);
  const labels = new Map<SchoolLabelKey, THREE.Material>();
  const labelMat = (key: SchoolLabelKey): THREE.Material => {
    let m = labels.get(key);
    if (!m) {
      const made = makeSchoolLabel(key);
      m = made.material;
      disposables.push(m);
      if (made.texture) disposables.push(made.texture);
      labels.set(key, m);
    }
    return m;
  };

  // ---- the helicopter on the helipad ----
  const heliGeos: THREE.BufferGeometry[] = [];
  const heli = new THREE.Group();
  heli.name = 'IslandHeli';
  const pad = lotOfSite('helipad');
  if (pad) {
    const [px, pz] = lotCentre(pad);
    heli.position.set(px, base + 0.05, pz);
  }
  heli.visible = false;
  group.add(heli);
  void loadCityModel('heli').then((m) => {
    if (!m || disposed) return;
    const o = m.clone();
    o.rotation.y = Math.PI; // the model's nose is +Z, the car convention is -Z
    o.position.y = 1.145;
    heliGeos.push(...mergeStaticByMaterial(o, (n) => n.name === 'MainRotor' || n.name === 'TailRotor').geometries); // S10 B2: fewer draw calls, the rotors still turn
    heli.add(o);
    heli.userData.rotors = [o.getObjectByName('MainRotor'), o.getObjectByName('TailRotor')];
    heli.visible = true;
  });

  // ---- the walk-in house ----
  const addHouse = (p: Placed, spot: HouseSpot) => {
    if (!houseTemplate || p.house) return;
    const o = houseTemplate.clone();
    o.position.set(spot.x, base, spot.z);
    o.rotation.y = spot.yaw;
    group.add(o);
    p.house = o;
    o.traverse((m) => {
      const mt = (m as THREE.Mesh).material;
      const first = Array.isArray(mt) ? mt[0] : mt;
      if ((m as THREE.Mesh).isMesh && first && /^(roof|pot)$/.test(first.name)) p.roof.push(m);
    });
    if (!doorTemplate) return;
    const clips = modelClips.door ?? [];
    const d = doorTemplate.clone();
    d.position.set(HOUSE.door.hinge[0], 0.4, HOUSE.door.hinge[1]);
    const holder = new THREE.Group();
    holder.position.set(spot.x, base, spot.z);
    holder.rotation.y = spot.yaw;
    holder.add(d);
    group.add(holder);
    const mixer = new THREE.AnimationMixer(d);
    const mk = (clip?: THREE.AnimationClip) => {
      const a = mixer.clipAction(clip ?? new THREE.AnimationClip('none', 0.01, []));
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      return a;
    };
    const block = houseDoorCollider(spot.x, spot.z, spot.yaw);
    const [cx, cz] = houseDoorCentre(spot.x, spot.z, spot.yaw);
    p.colliders.push(block);
    colliders.push(block);
    p.door = { mixer, open: mk(clips.find((k) => k.name === 'Open')), close: mk(clips.find((k) => k.name === 'Close')), isOpen: false, cx, cz, block, holder };
  };
  void Promise.all([loadCityModel('house'), loadCityModel('door')]).then(([m, door]) => {
    if (disposed) return;
    doorTemplate = door;
    if (m) {
      const prepared = prepareHouseTemplate(m, { animatedDoor: !!door });
      disposables.push(...prepared.geometries, ...prepared.materials);
    }
    houseTemplate = m;
    if (m) cells.forEach((list) => list.forEach((p) => p.parts.house && addHouse(p, p.parts.house)));
  });

  const removeColliders = (list: AabbCollider[]) => {
    for (const c of list) {
      const i = colliders.indexOf(c);
      if (i >= 0) colliders.splice(i, 1);
    }
  };
  const free = (list: Placed[]) => {
    for (const p of list) {
      removeColliders(p.colliders);
      group.remove(p.group);
      if (p.house) group.remove(p.house);
      if (p.door) group.remove(p.door.holder);
      p.door?.mixer.stopAllAction();
      p.geos.forEach((g) => g.dispose());
      disposeSpecial(p.parts);
    }
  };

  return {
    group,
    heli,
    buildCell(cx, cz) {
      const key = `${cx},${cz}`;
      if (cells.has(key)) return;
      const list: Placed[] = [];
      for (const lot of lotsInCell(cx, cz)) {
        const parts = buildSpecial(lot, base);
        if (!parts) continue;
        const p: Placed = { parts, colliders: [...parts.colliders], group: new THREE.Group(), geos: [], house: null, roof: [], door: null };
        p.group.name = `Special ${parts.site}`;
        const merge = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
          if (!geos.length) return;
          const m = mergeGeometries(geos, false);
          if (!m) return;
          p.geos.push(m);
          p.group.add(new THREE.Mesh(m, mat));
        };
        merge(parts.stat, staticMat);
        merge(parts.walls, wallMat);
        merge(parts.glow, glowMat);
        for (const s of parts.signs) p.group.add(new THREE.Mesh(s.geo, labelMat(s.key)));
        group.add(p.group);
        colliders.push(...p.colliders);
        if (parts.house) addHouse(p, parts.house);
        list.push(p);
      }
      cells.set(key, list);
    },
    freeCell(cx, cz) {
      const key = `${cx},${cz}`;
      const list = cells.get(key);
      if (!list) return;
      free(list);
      cells.delete(key);
    },
    builtCells: () => cells.size,
    floorAt(x, z) {
      for (const list of cells.values()) {
        for (const p of list) {
          for (const f of p.parts.floors) if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) return f.y;
        }
      }
      return null;
    },
    setHero(x, z) {
      heroX = x;
      heroZ = z;
    },
    setSfx(fn) {
      sfx = fn;
    },
    update(t) {
      const dt = Number.isFinite(lastT) ? Math.min(0.1, Math.max(0, t - lastT)) : 0;
      lastT = t;
      cells.forEach((list) => {
        for (const p of list) {
          if (p.parts.house) {
            const s = p.parts.house;
            const dx = heroX - s.x;
            const dz = heroZ - s.z;
            const lx = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
            const lz = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw);
            const inside = Math.abs(lx) < 4 && lz > -4.3 && lz < 4.3;
            for (const m of p.roof) m.visible = !inside;
          }
          const d = p.door;
          if (!d) continue;
          const dist = Math.hypot(heroX - d.cx, heroZ - d.cz);
          if (!d.isOpen && dist < 3.2) {
            d.isOpen = true;
            d.close.stop();
            d.open.reset().play();
            removeColliders([d.block]);
            sfx?.('house-door-open', Math.max(0.1, 0.6 - dist * 0.12));
          } else if (d.isOpen && dist > 5) {
            d.isOpen = false;
            d.open.stop();
            d.close.reset().play();
            if (!colliders.includes(d.block)) colliders.push(d.block);
            sfx?.('house-door-close', Math.max(0.1, 0.6 - dist * 0.08));
          }
          d.mixer.update(dt);
        }
      });
    },
    dispose() {
      disposed = true;
      cells.forEach(free);
      cells.clear();
      disposables.forEach((d) => d.dispose());
      heliGeos.forEach((g) => g.dispose());
    },
  };
}
export type { SpecialFloor };
