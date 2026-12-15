/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, AabbCollider, Village } from './VillageBuilder';
import { createCar as createStyledCar, CarStyle } from './CarModels';
import { modelClips, loadCityModel, createVehicle, hasCarModel, preloadCarModels } from './CityModels';
import { buildSchool, makeSchoolLabel, SCHOOL, SchoolLabelKey, SchoolSign } from './SchoolBuilder';
import { createHumanModel, type HumanBody } from './HumanModel';
import { GARAGE, GARAGE_SHELL, garageColliders, insideGarage, hiddenShellSides, shellSideOf, type ShellSide } from './garageLayout';
import { kitBlockPlan, kitChunkGeometry, kitColliders, KIT_KEYS, KIT_HALF, loadKitModels, type KitPlacement } from './KitCity';
import { houseColliders, houseUpperColliders, houseDoorCentre, houseDoorCollider, houseFloors, prepareHouseTemplate, HOUSE } from './HouseInterior';
import { AIRPORT, airportColliders, airportCovers, airportRects, inAirport } from './AirportBuilder';
import { PedMind, SCARE_RADIUS, NpcMood } from './npcMind';
import { CITIZENS, Citizen, lifeAt, WALK_SPEED, PLACES, spotsAt, shelterRoute, alongRoute, RAIN_PACE } from './npcLife';
import { PLACES as SERVICE_PLACES, isPlaceCell, placeEntry } from './cityPlaces';
import { buildPlaces } from './PlacesBuilder';
import { getCarChoice } from './profile';

/**
 * A GTA-style OPEN-WORLD city: a big finite map (about 576 m square, walkable bounds +-288, perimeter wall) made of
 * 15 x 15 road cells (roads every 40 m, 10 m wide). Only the cells near the player are built (chunk streaming, 7 x 7 cells),
 * so the map stays light on a phone. Each cell is generated from its coordinates (towers, shops, parks, plazas, lamps,
 * crosswalks), so the city is always the same. Traffic and pedestrians are a small pool that follows the player along the
 * avenues, all scripted. `map` feeds the minimap, `movers()` the traffic obstacles used by `drive`.
 *
 * Solid things: buildings, trees, the perimeter wall AND the street lamps (each lamp post has a small collider, so a car stops at it).
 * Traffic cars brake for the hero when he stands (or drives) in front of them in their lane, and stop before him.
 * Traffic cars also keep apart from EACH OTHER: the rear car of a queue keeps a gap, at a crossing the car that would arrive later waits
 * for the other one, and two bodies that still touch are pulled apart (so one car never sits inside another in a traffic jam).
 * Pedestrians are clones of the main character (the realistic human, HumanModel.ts), not blocky figures.
 * The AIRPORT (AirportBuilder.ts) lies on the south edge of the map: it replaces 8 blocks, covers the avenues under it and has permanent colliders.
 * The four PLACES that do something (cityPlaces.ts, PlacesBuilder.ts: Hospital, Police Station, Clothing Store, Safe House) each stand on their own
 * block: always built, solid, and marked on the minimap (their entry rings are where the player uses them).
 */
/** The helipad block (cell 0,-1): the helicopter stands at `pad`. */
/** The propeller plane: parked on the Airport runway, nose toward +X (heading as used by the scene: forward = (-sin h, -cos h)). */
export const PLANE = { at: [-8, 263] as [number, number], heading: -Math.PI / 2 }; // on the Airport runway
export const HELI = { cell: [3, -1] as [number, number], pad: [140, -20] as [number, number] };
/** No random buildings: the City has exactly ONE of each building type, each on its own block (cell). Every other block is empty pavement. */
export const CITY_SITES = {
  tower: [2, 2] as [number, number],
  shop: [-3, 2] as [number, number],
  house: [-3, -3] as [number, number],
  park: [2, -3] as [number, number],
  plaza: [-1, -3] as [number, number],
};

export const CITY = { spacing: 40, roadHalf: 5, grid: 7, bounds: 288, viewCells: 3 } as const;

export type CarParts = { group: THREE.Group; geometries: THREE.BufferGeometry[]; materials: THREE.Material[] };

function colored(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = ng.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  ng.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  ng.deleteAttribute('uv');
  return ng;
}
const cbox = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colored(g, color);
};

/** A blocky car, front toward -Z (heading 0). Dispose `geometries` and `materials` when done. */
export function createCar(color: number): CarParts {
  const body = [
    cbox(1.9, 0.55, 4.2, 0, 0.62, 0, color),
    cbox(1.6, 0.5, 2.1, 0, 1.15, 0.35, color),
    cbox(1.62, 0.34, 1.9, 0, 1.15, 0.35, 0x9fd4ff),
    cbox(0.28, 0.5, 0.5, -0.8, 0.28, -1.35, 0x15151a),
    cbox(0.28, 0.5, 0.5, 0.8, 0.28, -1.35, 0x15151a),
    cbox(0.28, 0.5, 0.5, -0.8, 0.28, 1.35, 0x15151a),
    cbox(0.28, 0.5, 0.5, 0.8, 0.28, 1.35, 0x15151a),
  ];
  const lights = [
    cbox(0.4, 0.2, 0.08, -0.6, 0.7, -2.12, 0xfff2b0),
    cbox(0.4, 0.2, 0.08, 0.6, 0.7, -2.12, 0xfff2b0),
    cbox(0.4, 0.2, 0.08, -0.6, 0.7, 2.12, 0xff3030),
    cbox(0.4, 0.2, 0.08, 0.6, 0.7, 2.12, 0xff3030),
  ];
  const mb = mergeGeometries(body, false)!;
  const ml = mergeGeometries(lights, false)!;
  body.concat(lights).forEach((g) => g.dispose());
  const matB = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  const matL = new THREE.MeshBasicMaterial({ vertexColors: true });
  const meshB = new THREE.Mesh(mb, matB);
  const meshL = new THREE.Mesh(ml, matL);
  meshB.castShadow = true;
  const group = new THREE.Group();
  group.add(meshB, meshL);
  return { group, geometries: [mb, ml], materials: [matB, matL] };
}

export function buildCity(): Village {
  const group = new THREE.Group();
  group.name = 'City';
  const S = CITY.spacing;
  const H = CITY.roadHalf;
  const G = CITY.grid;
  const B = CITY.bounds;
  const colliders: AabbCollider[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const mapRoads: number[][] = [];
  const mapBuildings: number[][] = [];

  // ---- window textures (tinted per building through vertex colours) ----
  const winCanvas = (lit: boolean): THREE.Texture | null => {
    if (typeof document === 'undefined') return null; // tests / no canvas: plain tinted walls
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
        const y = 8 + j * 28;
        if (lit) {
          if (rr() < 0.4) {
            g.fillStyle = '#ffd98a';
            g.fillRect(x, y, 9, 16);
          }
        } else {
          g.fillStyle = '#35506b';
          g.fillRect(x, y, 9, 16);
        }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    textures.push(t);
    return t;
  };
  const wallTex = winCanvas(false);
  const litTex = winCanvas(true);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex ?? undefined, vertexColors: true, emissiveMap: litTex ?? undefined, emissive: litTex ? 0xffffff : 0x000000, emissiveIntensity: 0.35, roughness: 0.95 });
  const staticMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  materials.push(wallMat, staticMat);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  materials.push(glowMat);
  const schoolLabels = new Map<SchoolLabelKey, THREE.Material>();
  const schoolLabel = (key: SchoolLabelKey): THREE.Material => {
    let m = schoolLabels.get(key);
    if (!m) {
      const made = makeSchoolLabel(key);
      m = made.material;
      materials.push(m);
      if (made.texture) textures.push(made.texture);
      schoolLabels.set(key, m);
    }
    return m;
  };
  const wallColors = [0xc9b79c, 0xa8b4c0, 0xb9a0a0, 0x9fb59f, 0xd6cdbd, 0x8f98a8];

  const CURB = 0.14;
  const slabGeo = (x0: number, z0: number, x1: number, z1: number, h: number, color: number) => {
    const g = new THREE.BoxGeometry(x1 - x0, h, z1 - z0);
    g.translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    return colored(g, color);
  };
  const flatGeo = (x0: number, z0: number, x1: number, z1: number, y: number, color: number) => {
    const g = new THREE.BoxGeometry(x1 - x0, 0.04, z1 - z0);
    g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    return colored(g, color);
  };
  /** Four window walls (no top / bottom) with vertex tint; 4 m x 3.5 m window tile. */
  const wallGeo = (x0: number, z0: number, x1: number, z1: number, h: number, color: number) => {
    const w = x1 - x0;
    const d = z1 - z0;
    const box = new THREE.BoxGeometry(w, h, d);
    const uv = box.getAttribute('uv');
    for (let f = 0; f < 6; f++) {
      if (f === 2 || f === 3) continue;
      const along = f < 2 ? d : w;
      for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, uv.getX(f * 4 + k) * (along / 4), uv.getY(f * 4 + k) * (h / 3.5));
    }
    box.translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    const ni = box.toNonIndexed();
    box.dispose();
    const keep = [0, 1, 4, 5];
    const out = new THREE.BufferGeometry();
    const col = new THREE.Color(color);
    for (const name of ['position', 'normal', 'uv']) {
      const a = ni.getAttribute(name);
      const sz = a.itemSize;
      const arr = new Float32Array(keep.length * 6 * sz);
      keep.forEach((f, n) => {
        for (let v = 0; v < 6; v++) for (let c = 0; c < sz; c++) arr[(n * 6 + v) * sz + c] = a.array[(f * 6 + v) * sz + c] as number;
      });
      out.setAttribute(name, new THREE.BufferAttribute(arr, sz));
    }
    const carr = new Float32Array(keep.length * 6 * 3);
    for (let i = 0; i < keep.length * 6; i++) {
      carr[i * 3] = col.r;
      carr[i * 3 + 1] = col.g;
      carr[i * 3 + 2] = col.b;
    }
    out.setAttribute('color', new THREE.BufferAttribute(carr, 3));
    ni.dispose();
    return out;
  };

  // ---- permanent parts: ground, roads, perimeter wall ----
  {
    const stat: THREE.BufferGeometry[] = [];
    const ground = new THREE.PlaneGeometry(1400, 1400);
    ground.rotateX(-Math.PI / 2);
    stat.push(colored(ground, 0x8a8f94));
    for (let k = -G; k <= G; k++) {
      stat.push(flatGeo(S * k - H, -B, S * k + H, B, 0.02, 0x2d2f34));
      stat.push(flatGeo(-B, S * k - H, B, S * k + H, 0.02, 0x2d2f34));
      mapRoads.push([S * k - H, -B, S * k + H, B], [-B, S * k - H, B, S * k + H]);
    }
    const wallBox = (x0: number, z0: number, x1: number, z1: number) => {
      const g = new THREE.BoxGeometry(x1 - x0, 8, z1 - z0);
      g.translate((x0 + x1) / 2, 4, (z0 + z1) / 2);
      stat.push(colored(g, 0x4d5057));
      colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
    };
    wallBox(-B - 4, -B - 4, B + 4, -B - 1);
    wallBox(-B - 4, B + 1, B + 4, B + 4);
    wallBox(-B - 4, -B - 1, -B - 1, B + 1);
    wallBox(B + 1, -B - 1, B + 4, B + 1);
    const merged = mergeGeometries(stat, false)!;
    stat.forEach((g) => g.dispose());
    geometries.push(merged);
    group.add(new THREE.Mesh(merged, staticMat));
  }
  // airport: terminal, tower, hangar, trucks, planes and trees are solid from the start (the model itself loads in the background below)
  colliders.push(...airportColliders());
  // the four places that do something (Hospital, Police Station, Clothing Store, Safe House): always built, solid from the start
  const places = buildPlaces(CURB);
  group.add(places.group);
  colliders.push(...places.colliders);
  const permanent = colliders.length;

  // ---- chunks (one road cell each) ----
  type HouseSpot = { x: number; z: number; yaw: number };
  type Floor = AabbCollider & { y: number };
  type Chunk = { group: THREE.Group; geos: THREE.BufferGeometry[]; colliders: AabbCollider[]; rects: number[][]; houses: HouseSpot[]; roofs: { spot: HouseSpot; meshes: THREE.Object3D[] }[]; housed: boolean; doors: HouseDoor[]; floors: Floor[]; garage: boolean; kit: KitPlacement[]; lamps: [number, number][]; kitBuilt?: boolean; garageModel?: THREE.Object3D; shell?: { part: THREE.Object3D; side: ShellSide }[]; roofY?: number };
  /** One animated front door: opens when the hero walks up, closes behind him (assets/city/door, clips Open / Close). */
  type HouseDoor = { mixer: THREE.AnimationMixer; open: THREE.AnimationAction; close: THREE.AnimationAction; isOpen: boolean; cx: number; cz: number; block: AabbCollider };
  const hooks: { sfx?: (name: string, volume?: number) => void } = {};
  let houseTemplate: THREE.Object3D | null = null;
  let doorTemplate: THREE.Object3D | null = null;
  let heroX = 0;
  let heroZ = 0;
  let doorT = Number.NaN;
  const allDoors = () => Array.from(chunks.values()).flatMap((c) => c.doors);
  const addDoors = (c: Chunk) => {
    if (!doorTemplate || c.doors.length || !c.housed) return;
    const clips = modelClips.door ?? [];
    const oc = clips.find((k) => k.name === 'Open');
    const cc = clips.find((k) => k.name === 'Close');
    for (const h of c.houses) {
      const d = doorTemplate.clone();
      d.position.set(HOUSE.door.hinge[0], 0.4, HOUSE.door.hinge[1]);
      const holder = new THREE.Group();
      holder.position.set(h.x, CURB, h.z);
      holder.rotation.y = h.yaw;
      holder.add(d);
      c.group.add(holder);
      const mixer = new THREE.AnimationMixer(d);
      const mk = (clip?: THREE.AnimationClip) => {
        const a = mixer.clipAction(clip ?? new THREE.AnimationClip('none', 0.01, []));
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        return a;
      };
      const block = houseDoorCollider(h.x, h.z, h.yaw);
      const [cx, cz] = houseDoorCentre(h.x, h.z, h.yaw);
      c.colliders.push(block);
      colliders.push(block);
      c.doors.push({ mixer, open: mk(oc), close: mk(cc), isOpen: false, cx, cz, block });
    }
  };
  /** The pitched roof of the house the hero is inside of is hidden, so the camera can see the first floor from above. */
  const updateRoofs = () => {
    chunks.forEach((c) => {
      for (const r of c.roofs) {
        const dx = heroX - r.spot.x;
        const dz = heroZ - r.spot.z;
        const lx = dx * Math.cos(r.spot.yaw) - dz * Math.sin(r.spot.yaw);
        const lz = dx * Math.sin(r.spot.yaw) + dz * Math.cos(r.spot.yaw);
        const inside = Math.abs(lx) < 4 && lz > -4.3 && lz < 4.3;
        for (const m of r.meshes) m.visible = !inside;
      }
    });
  };
  const updateDoors = (dt: number) => {
    updateRoofs();
    for (const d of allDoors()) {
      const dist = Math.hypot(heroX - d.cx, heroZ - d.cz);
      if (!d.isOpen && dist < 3.2) {
        d.isOpen = true;
        d.close.stop();
        d.open.reset().play();
        const i = colliders.indexOf(d.block);
        if (i >= 0) colliders.splice(i, 1);
        hooks.sfx?.('house-door-open', Math.max(0.1, 0.6 - dist * 0.12));
      } else if (d.isOpen && dist > 5) {
        d.isOpen = false;
        d.open.stop();
        d.close.reset().play();
        if (!colliders.includes(d.block)) colliders.push(d.block);
        hooks.sfx?.('house-door-close', Math.max(0.1, 0.6 - dist * 0.08));
      }
      d.mixer.update(dt);
    }
  };
  const addHouses = (c: Chunk) => {
    if (!houseTemplate || c.housed) return;
    c.housed = true;
    for (const h of c.houses) {
      const o = houseTemplate.clone();
      o.position.set(h.x, CURB, h.z);
      o.rotation.y = h.yaw;
      c.group.add(o);
      const meshes: THREE.Object3D[] = [];
      o.traverse((m) => {
        const mt = (m as THREE.Mesh).material;
        const first = Array.isArray(mt) ? mt[0] : mt;
        if ((m as THREE.Mesh).isMesh && first && /^(roof|pot)$/.test(first.name)) meshes.push(m);
      });
      c.roofs.push({ spot: h, meshes });
    }
    addDoors(c);
  };
  /** The kit buildings of a free block (KitCity.ts) as one merged mesh; built once the models have loaded. */
  const addKit = (c: Chunk) => {
    if (c.kitBuilt || !c.kit.length) return;
    const g = kitChunkGeometry(c.kit, CURB);
    if (!g) return;
    c.kitBuilt = true;
    c.geos.push(g);
    c.group.add(new THREE.Mesh(g, staticMat));
  };
  void loadKitModels(KIT_KEYS).then(() => chunks.forEach(addKit));
  let garageTemplate: THREE.Object3D | null = null;
  const addGarage = (c: Chunk) => {
    if (!garageTemplate || !c.garage || c.garageModel) return;
    const o = garageTemplate.clone();
    o.position.set(GARAGE.center[0], GARAGE.floorY, GARAGE.center[1]);
    o.scale.setScalar(GARAGE.scale);
    c.group.add(o);
    c.garageModel = o;
    // which side of the building each shell part belongs to: focus() hides only the sides the camera is outside of
    o.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const mid = new THREE.Vector3();
    c.shell = [];
    c.roofY = GARAGE.floorY + 4 * GARAGE.scale;
    for (const name of GARAGE_SHELL) {
      const part = o.getObjectByName(name);
      if (!part) continue;
      box.setFromObject(part).getCenter(mid);
      if (name === 'Roof') c.roofY = box.min.y;
      c.shell.push({ part, side: shellSideOf(name, mid.x - GARAGE.center[0], mid.z - GARAGE.center[1]) });
    }
  };
  // where the camera was in the last frame (read from the garage apron's render call), so focus() knows which walls are in its way
  const camPos = new THREE.Vector3();
  let camSeen = false;
  const chunks = new Map<string, Chunk>();
  /** Where the player stands higher than the pavement (the floors and door steps of the walk-in houses of the loaded cells). */
  const floorRects: Floor[] = [];
  const buildChunk = (i: number, j: number): Chunk => {
    const r = rng((i + 40) * 1009 + (j + 40) * 31 + 7);
    const stat: THREE.BufferGeometry[] = [];
    const walls: THREE.BufferGeometry[] = [];
    const cols: AabbCollider[] = [];
    const lamps: [number, number][] = [];
    const rects: number[][] = [];
    const houses: HouseSpot[] = [];
    const floors: Floor[] = [];
    let schoolGlow: THREE.BufferGeometry[] = [];
    let schoolSigns: SchoolSign[] = [];
    let kit: KitPlacement[] = [];
    const garageBlock = i === GARAGE.cell[0] && j === GARAGE.cell[1];
    const x0 = S * i;
    const z0 = S * j;
    // centre dashes on the west and north roads of this cell, skipping the intersections
    for (let t = 6; t < S - 6; t += 6) {
      stat.push(flatGeo(x0 - 0.12, z0 + t, x0 + 0.12, z0 + t + 3, 0.05, 0xe9e2b8));
      stat.push(flatGeo(x0 + t, z0 - 0.12, x0 + t + 3, z0 + 0.12, 0.05, 0xe9e2b8));
    }
    // crosswalks around the intersection at (x0, z0)
    for (let k = -4; k <= 4; k += 1.6) {
      stat.push(flatGeo(x0 + k - 0.4, z0 - H - 2.2, x0 + k + 0.4, z0 - H - 0.4, 0.06, 0xf2f2f2));
      stat.push(flatGeo(x0 + k - 0.4, z0 + H + 0.4, x0 + k + 0.4, z0 + H + 2.2, 0.06, 0xf2f2f2));
      stat.push(flatGeo(x0 - H - 2.2, z0 + k - 0.4, x0 - H - 0.4, z0 + k + 0.4, 0.06, 0xf2f2f2));
      stat.push(flatGeo(x0 + H + 0.4, z0 + k - 0.4, x0 + H + 2.2, z0 + k + 0.4, 0.06, 0xf2f2f2));
    }
    if (i < G && j < G) {
      const bx0 = x0 + H;
      const bz0 = z0 + H;
      const bx1 = x0 + S - H;
      const bz1 = z0 + S - H;
      const ix0 = bx0 + 2.5;
      const iz0 = bz0 + 2.5;
      const ix1 = bx1 - 2.5;
      const iz1 = bz1 - 2.5;
      const airportBlock = airportCovers(bx0, bz0, bx1, bz1); // the airport takes over this block (AirportBuilder.ts)
      if (!garageBlock && !airportBlock) {
        stat.push(slabGeo(bx0, bz0, bx1, bz1, CURB, 0xb4b6b8)); // raised sidewalk (the kerb separates it from the road)
        stat.push(slabGeo(bx0, bz0, bx1, bz0 + 0.25, CURB + 0.01, 0xd9dbdd), slabGeo(bx0, bz1 - 0.25, bx1, bz1, CURB + 0.01, 0xd9dbdd), slabGeo(bx0, bz0, bx0 + 0.25, bz1, CURB + 0.01, 0xd9dbdd), slabGeo(bx1 - 0.25, bz0, bx1, bz1, CURB + 0.01, 0xd9dbdd));
      }
      const cxm = (ix0 + ix1) / 2;
      const czm = (iz0 + iz1) / 2;
      const downtown = Math.exp(-Math.hypot(cxm, czm) / 170);
      r(); // (keeps the block's random sequence as before, e.g. for the School)
      const isSite = (s: [number, number]) => i === s[0] && j === s[1];
      const heliBlock = i === HELI.cell[0] && j === HELI.cell[1];
      const tower = (ax0: number, az0: number, ax1: number, az1: number, shop: boolean) => {
        const h = shop ? 5 + r() * 5 : 9 + r() * 12 + downtown * r() * 38;
        walls.push(wallGeo(ax0, az0, ax1, az1, h, wallColors[Math.floor(r() * wallColors.length)]));
        stat.push(cbox(ax1 - ax0 + 0.2, 0.4, az1 - az0 + 0.2, (ax0 + ax1) / 2, h + 0.2, (az0 + az1) / 2, 0x555a60));
        stat.push(cbox(Math.min(2.2, (ax1 - ax0) * 0.3), 1.2, Math.min(2.2, (az1 - az0) * 0.3), (ax0 + ax1) / 2, h + 1, (az0 + az1) / 2, 0x7a7f86));
        cols.push({ minX: ax0, maxX: ax1, minZ: az0, maxZ: az1 });
        rects.push([ax0, az0, ax1, az1]);
      };
      const schoolBlock = i === SCHOOL.cell[0] && j === SCHOOL.cell[1];
      if (airportBlock) {
        // a block under the airport: only a lawn (the model's own ground covers it, 10 cm higher); no buildings, no lamp posts
        stat.push(flatGeo(bx0, bz0, bx1, bz1, 0.06, AIRPORT.lawn));
      } else if (schoolBlock) {
        // the hand-built, walk-in School replaces the random block of cell 0,0
        const school = buildSchool(CURB, r);
        stat.push(...school.stat);
        cols.push(...school.colliders);
        rects.push(school.rect);
        schoolGlow = school.glow;
        schoolSigns = school.signs;
      } else if (garageBlock) {
        // the corner Car Garage: a flat apron (no kerb, so the car drives straight out) and the glTF garage (see garageLayout.ts)
        stat.push(flatGeo(bx0, bz0, bx1, bz1, 0, 0x6f7378));
        cols.push(...garageColliders());
        const [gx, gz] = GARAGE.center;
        rects.push([gx - 5 * GARAGE.scale, gz - 4 * GARAGE.scale, gx + 5 * GARAGE.scale, gz + 4 * GARAGE.scale]);
      } else if (heliBlock) {
        // the helipad: a concrete apron with a big H (the helicopter stands on it)
        stat.push(flatGeo(ix0, iz0, ix1, iz1, CURB + 0.03, 0x8d9096));
        stat.push(flatGeo(cxm - 7, czm - 7, cxm + 7, czm + 7, CURB + 0.05, 0x3f4349));
        stat.push(flatGeo(cxm - 4.2, czm - 4.5, cxm - 3.2, czm + 4.5, CURB + 0.07, 0xf2f2f2), flatGeo(cxm + 3.2, czm - 4.5, cxm + 4.2, czm + 4.5, CURB + 0.07, 0xf2f2f2), flatGeo(cxm - 3.2, czm - 0.5, cxm + 3.2, czm + 0.5, CURB + 0.07, 0xf2f2f2));
      } else if (isSite(CITY_SITES.house)) {
        // a UK style house with a lawn and a garden wall (glTF, see CityModels.ts). It is WALK-IN (HouseInterior.ts): walls with a
        // doorway, a gate in the garden wall, furniture inside and the floor height for the player.
        stat.push(flatGeo(ix0, iz0, ix1, iz1, CURB + 0.03, 0x55a040));
        const yaw = (Math.floor(hash(i, j, 5) * 4) * Math.PI) / 2;
        const dz = 3.5; // the model's footprint centre is 3.5 m in front of its origin (z -6..13)
        const hx = cxm - Math.sin(yaw) * dz;
        const hz = czm - Math.cos(yaw) * dz;
        houses.push({ x: hx, z: hz, yaw });
        const sideways = Math.abs(Math.sin(yaw)) > 0.5;
        const ex = sideways ? 9.5 : 9;
        const ez = sideways ? 9 : 9.5;
        cols.push(...houseColliders(hx, hz, yaw), ...houseUpperColliders(hx, hz, yaw, CURB));
        floors.push(...houseFloors(hx, hz, yaw));
        rects.push([cxm - ex, czm - ez, cxm + ex, czm + ez]);
      } else if (isSite(CITY_SITES.park)) {
        stat.push(flatGeo(ix0, iz0, ix1, iz1, CURB + 0.03, 0x4f9a3a)); // park
        for (let t = 0; t < 7; t++) {
          const x = ix0 + 2 + r() * (ix1 - ix0 - 4);
          const z = iz0 + 2 + r() * (iz1 - iz0 - 4);
          stat.push(cbox(0.7, 3, 0.7, x, 1.5, z, 0x5b3f22), cbox(3.2, 1.6, 3.2, x, 3.4, z, 0x3f8f2f), cbox(2, 1.4, 2, x, 4.8, z, 0x4aa036));
          cols.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
        }
        stat.push(cbox(3, 0.5, 3, cxm, 0.3, czm, 0xa0a4a8), cbox(1.2, 1.2, 1.2, cxm, 1, czm, 0x4aa8ff));
        cols.push({ minX: cxm - 1.5, maxX: cxm + 1.5, minZ: czm - 1.5, maxZ: czm + 1.5 });
      } else if (isSite(CITY_SITES.plaza)) {
        stat.push(flatGeo(ix0, iz0, ix1, iz1, CURB + 0.03, 0xcfc6b0)); // plaza
        stat.push(cbox(1.2, 6, 1.2, cxm, 3, czm, 0xd8d8d8));
        cols.push({ minX: cxm - 0.6, maxX: cxm + 0.6, minZ: czm - 0.6, maxZ: czm + 0.6 });
      } else if (isSite(CITY_SITES.tower)) {
        tower(ix0, iz0, ix1, iz1, false);
      } else if (isSite(CITY_SITES.shop)) {
        tower(ix0, iz0, ix1, iz1, true);
      } else if (isPlaceCell(i, j)) {
        // Hospital, Police Station, Clothing Store or Safe House (cityPlaces.ts, PlacesBuilder.ts): the building is always built, so no random buildings here
      } else if (!heliBlock && !(bz1 > PLANE.at[1] - 9 && bz0 < PLANE.at[1] + 9)) {
        // every other block (not the row of the Airport runway: the plane takes off along it and stays clear of buildings): Low Poly City Kit buildings (KitCity.ts), their colliders and minimap rectangles
        kit = kitBlockPlan(i, j, cxm, czm, downtown);
        cols.push(...kitColliders(kit));
        for (const p of kit) {
          const h = p.big ? KIT_HALF.big : KIT_HALF.small;
          rects.push([p.x - h, p.z - h, p.x + h, p.z + h]);
        }
      }
      // street lamps on the sidewalk corners
      // (well inside the sidewalk, never on the road or the crosswalks); each post is SOLID: a car that drives into it stops
      const lampSpots = garageBlock || airportBlock ? [] : [[bx0 + 1.8, bz0 + 1.8], [bx1 - 1.8, bz0 + 1.8], [bx0 + 1.8, bz1 - 1.8], [bx1 - 1.8, bz1 - 1.8], [cxm, bz0 + 1.8], [bx0 + 1.8, czm]];
      for (const [px, pz] of lampSpots) {
        lamps.push([px, pz]);
        stat.push(cbox(0.16, 4.2, 0.16, px, CURB + 2.1, pz, 0x3a3d42), cbox(0.5, 0.22, 0.5, px, CURB + 4.3, pz, 0xfff0b8));
        cols.push({ minX: px - 0.25, maxX: px + 0.25, minZ: pz - 0.25, maxZ: pz + 0.25 });
      }
    }
    const ch: Chunk = { group: new THREE.Group(), geos: [], colliders: cols, rects, houses, roofs: [], housed: false, doors: [], floors, garage: garageBlock, kit, lamps };
    if (walls.length) {
      const m = mergeGeometries(walls, false)!;
      walls.forEach((g) => g.dispose());
      ch.geos.push(m);
      ch.group.add(new THREE.Mesh(m, wallMat));
    }
    const ms = mergeGeometries(stat, false)!;
    stat.forEach((g) => g.dispose());
    ch.geos.push(ms);
    const staticMesh = new THREE.Mesh(ms, staticMat);
    if (garageBlock) {
      staticMesh.onBeforeRender = (_renderer, _scene, camera) => {
        camPos.setFromMatrixPosition(camera.matrixWorld);
        camSeen = true;
      };
    }
    ch.group.add(staticMesh);
    if (schoolGlow.length) {
      const mg = mergeGeometries(schoolGlow, false)!;
      schoolGlow.forEach((g) => g.dispose());
      ch.geos.push(mg);
      ch.group.add(new THREE.Mesh(mg, glowMat));
    }
    for (const sg of schoolSigns) {
      ch.geos.push(sg.geo);
      ch.group.add(new THREE.Mesh(sg.geo, schoolLabel(sg.key)));
    }
    return ch;
  };
  const refreshLists = () => {
    colliders.length = permanent;
    mapBuildings.length = 0;
    floorRects.length = 0;
    chunks.forEach((c) => {
      colliders.push(...c.colliders);
      mapBuildings.push(...c.rects);
      floorRects.push(...c.floors);
    });
    mapBuildings.push(...airportRects()); // the airport's terminal, tower and hangar are always on the minimap
    mapBuildings.push(...places.rects); // so are the four places
  };
  let lastCi = Number.NaN;
  let lastCj = Number.NaN;
  const focus = (fx: number, fz: number) => {
    heroX = fx;
    heroZ = fz;
    const ci = Math.max(-G, Math.min(G, Math.round((fx - S / 2) / S)));
    const cj = Math.max(-G, Math.min(G, Math.round((fz - S / 2) / S)));
    const R = CITY.viewCells;
    let changed = false;
    chunks.forEach((c, key) => {
      const [i, j] = key.split(',').map(Number);
      if (Math.abs(i - ci) > R + 1 || Math.abs(j - cj) > R + 1) {
        group.remove(c.group);
        c.geos.forEach((g) => g.dispose());
        chunks.delete(key);
        changed = true;
      }
    });
    let budget = chunks.size === 0 ? 1000 : 2;
    // nearest cells first
    const wanted: [number, number, number][] = [];
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) if (i >= -G && i <= G && j >= -G && j <= G && !chunks.has(`${i},${j}`)) wanted.push([i, j, Math.hypot(i - ci, j - cj)]);
    wanted.sort((a, b) => a[2] - b[2]);
    for (const [i, j] of wanted) {
      if (budget-- <= 0) break;
      const c = buildChunk(i, j);
      chunks.set(`${i},${j}`, c);
      group.add(c.group);
      addHouses(c);
      addGarage(c);
      addKit(c);
      changed = true;
    }
    if (changed || ci !== lastCi || cj !== lastCj) {
      if (changed) refreshLists();
      lastCi = ci;
      lastCj = cj;
    }
  };

  // ---- scripted traffic: a pool of 12 cars on the 3 nearest avenues each way ----
  const carColors = [0xd33a3a, 0xe8c030, 0x3a7ad3, 0xf0f0f0, 0x2e9e5b, 0xe07a2e, 0x7a4ad3, 0x222831];
  const carParts: CarParts[] = [];
  const carStyles: CarStyle[] = ['sedan', 'suv', 'sports', 'pickup'];
  type Slot = { axis: 'x' | 'z'; dir: 1 | -1; slot: number; car: THREE.Group; color: number; style: CarStyle };
  const slots: Slot[] = [];
  for (const axis of ['x', 'z'] as const) {
    for (const dir of [1, -1] as const) {
      for (let slot = 0; slot < 3; slot++) {
        const color = carColors[slots.length % carColors.length];
        const style = carStyles[(slots.length * 5) % carStyles.length];
        const parts = createStyledCar(color, style);
        carParts.push(parts);
        group.add(parts.group);
        slots.push({ axis, dir, slot, car: parts.group, color, style });
      }
    }
  }
  /** True when (x, z) lies outside the walkable map (the perimeter wall at +-bounds): traffic and pedestrians are never shown or counted there. */
  const outsideMap = (x: number, z: number, margin = 2) => Math.abs(x) > CITY.bounds - margin || Math.abs(z) > CITY.bounds - margin;
  const movers: { x: number; z: number; r: number }[] = slots.map(() => ({ x: 0, z: 0, r: 2.2 }));
  // once the glTF cars have arrived the sedan / sports traffic cars become the BMW- / Lamborghini-style models
  void preloadCarModels().then(() => {
    slots.forEach((sl) => {
      if (!hasCarModel(sl.style)) return;
      const np = createVehicle(sl.color, sl.style);
      carParts.push(np);
      group.remove(sl.car);
      group.add(np.group);
      sl.car = np.group;
    });
  });
  let quiet: [number, number, number, number] | null = null; // no traffic inside this rectangle (a street race)
  const inQuiet = (x: number, z: number) => !!quiet && x >= quiet[0] && x <= quiet[2] && z >= quiet[1] && z <= quiet[3];
  const takenUntil: number[] = slots.map(() => 0); // a car that was carjacked stays away until this time
  const heads: number[] = slots.map(() => 0);
  const P = 260; // traffic window along the avenue
  const hash = (a: number, b: number, c: number) => {
    const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  let fx = 0;
  let fz = 0;
  const trafficPos = slots.map(() => ({ x: 0, z: 0 }));
  let nowT = 0;
  /** A braking car loses time: `delay` grows while `ease` < 1, so the car slows down and stops (for the hero or for another car). */
  const delay: number[] = slots.map(() => 0);
  const ease: number[] = slots.map(() => 1);
  /** Cruising speed (m/s) of each car, and how long (s) it has been standing still behind something. */
  const cruise: number[] = slots.map(() => 9);
  const waited: number[] = slots.map(() => 0);
  let lastT = 0;
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const placeCars = (t: number) => {
    const dt = Math.max(0, Math.min(0.1, t - lastT));
    lastT = t;
    nowT = t;
    // pass 1: where every car is now
    slots.forEach((s, n) => {
      const te = t - delay[n];
      // each pool car serves the avenue (nearest index + offset), where offset in {-1,0,1} is fixed by the pool slot
      const across = s.axis === 'x' ? fz : fx;
      const along = s.axis === 'x' ? fx : fz;
      const ni = Math.round(across / S);
      const k = Math.max(-G, Math.min(G, ni + s.slot - 1));
      cruise[n] = 7 + hash(k, s.slot, s.dir) * 5;
      const base = hash(k, s.axis === 'x' ? 1 : 2, s.dir) * P + te * cruise[n] * s.dir;
      const p = base - P * Math.round((base - along) / P);
      const lane = S * k + 2.5 * s.dir * (s.axis === 'x' ? 1 : -1);
      const x = s.axis === 'x' ? p : lane;
      const z = s.axis === 'x' ? lane : p;
      s.car.position.set(x, 0, z);
      heads[n] = s.axis === 'x' ? (s.dir === 1 ? -Math.PI / 2 : Math.PI / 2) : s.dir === 1 ? Math.PI : 0;
      s.car.rotation.y = heads[n];
      trafficPos[n].x = x;
      trafficPos[n].z = z;
    });
    // pass 2: who has to slow down. A car brakes for the hero in front of it, for a car in front of it in its lane, and at a crossing
    // for the car that gets there first. It stops about 3.5 m short.
    slots.forEach((s, n) => {
      const px = trafficPos[n].x;
      const pz = trafficPos[n].z;
      const ffx = -Math.sin(heads[n]);
      const ffz = -Math.cos(heads[n]);
      const live = t >= takenUntil[n];
      let want = 1;
      {
        const rx = fx - px;
        const rz = fz - pz;
        const ahead = rx * ffx + rz * ffz;
        const lat = Math.abs(-rx * ffz + rz * ffx);
        if (ahead > 0 && ahead < 16 && lat < 2) want = clamp01((ahead - 5.5) / 9);
      }
      // a car that has stood still for 5 s goes on anyway (so a ring of cars waiting for each other can never freeze the traffic)
      if (live && waited[n] < 5) {
        for (let m = 0; m < slots.length; m++) {
          // (a car that is hidden inside the airport does not count: nobody queues behind a car they cannot see)
          if (m === n || t < takenUntil[m] || inAirport(trafficPos[m].x, trafficPos[m].z, 4) || outsideMap(trafficPos[m].x, trafficPos[m].z, 4) || inQuiet(trafficPos[m].x, trafficPos[m].z)) continue;
          const rx = trafficPos[m].x - px;
          const rz = trafficPos[m].z - pz;
          const mfx = -Math.sin(heads[m]);
          const mfz = -Math.cos(heads[m]);
          const dot = ffx * mfx + ffz * mfz;
          if (dot > 0.7) {
            // same direction: the rear car keeps a gap behind the car in front
            const ahead = rx * ffx + rz * ffz;
            const lat = Math.abs(-rx * ffz + rz * ffx);
            if (ahead > 0 && ahead < 14 && lat < 2.2) want = Math.min(want, clamp01((ahead - 5.2) / 8.8));
          } else if (Math.abs(dot) < 0.3) {
            // crossing paths: a = metres this car still drives to the crossing point, b = metres the other car does
            const a = rx * ffx + rz * ffz;
            const b = -(rx * mfx + rz * mfz);
            if (a > -3 && b > -3 && a < 25 && b < 25) {
              const tn = Math.max(0, a) / cruise[n];
              const tm = Math.max(0, b) / cruise[m];
              // both would be there at about the same time: the one that arrives later waits
              if (Math.abs(tn - tm) < 1.2 && (tn > tm || (tn === tm && n > m))) want = Math.min(want, clamp01((a - 6) / 10));
            }
          }
          // two bodies that still touch (a car 4.2 m long): pull the higher-numbered one back along its own road
          const dist = Math.hypot(rx, rz);
          if (n > m && dist < 3.2) delay[n] += Math.min(0.5, (3.6 - dist) / cruise[n]);
        }
      }
      ease[n] += Math.max(-4 * dt, Math.min(1.2 * dt, want - ease[n]));
      delay[n] += (1 - ease[n]) * dt;
      waited[n] = ease[n] < 0.05 ? waited[n] + dt : Math.max(0, waited[n] - dt * 2);
      const gone = !live || inAirport(px, pz, 4) || outsideMap(px, pz, 4) || inQuiet(px, pz); // inside the airport the avenues are under its ground: the car is not shown (and is no obstacle)
      s.car.visible = !gone;
      movers[n].x = gone ? 1e6 : px;
      movers[n].z = gone ? 1e6 : pz;
    });
  };

  // ---- pedestrians: the 12 citizens of Block City. They live by the written script of npcLife.ts (home, work, the bench, the corner ...),
  // not at random: where each one is depends only on the hour of the day (`clockHour`, set by the director). Only those within 90 m of the player are shown and
  // animated (light on a phone), and nobody is shown while at home. A scare (a hit, a carjack) makes a citizen run away along the sidewalk for a few seconds, then he
  // hurries back to where his script says he is. ----
  type Ped = { body: HumanBody; citizen: Citizen };
  const peds: Ped[] = [];
  const pedDownUntil: number[] = [];
  const pedPos: { x: number; z: number }[] = [];
  for (const citizen of CITIZENS) {
    const body = citizen.female ? createHumanModel({ model: 'female', look: { top: citizen.top } }) : createHumanModel({ look: { top: citizen.top } });
    body.root.visible = false;
    group.add(body.root);
    peds.push({ body, citizen });
    pedDownUntil.push(0);
    pedPos.push({ x: 0, z: 0 });
  }
  const benchGeos: THREE.BufferGeometry[] = [];
  /** Metres a sitting citizen is lowered, so he sits on the seat (the seat is 0.45 m high). */
  const SIT_DROP = 0;
  /** True while a citizen is indoors (at home): he is not shown, cannot be hit and is not counted. */
  const pedIndoors: boolean[] = peds.map(() => false);
  let clockHour = 12;
  let rainNow = 0;
  /** Benches at the places where people sit (the park bench, the cafe corner): a wooden seat and back on two legs, turned like the sitters. */
  {
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.8 });
    const geoSeat = new THREE.BoxGeometry(2.4, 0.08, 0.5);
    const geoBack = new THREE.BoxGeometry(2.4, 0.5, 0.07);
    const geoLeg = new THREE.BoxGeometry(0.08, 0.45, 0.46);
    benchGeos.push(geoSeat, geoBack, geoLeg);
    for (const pl of Object.values(PLACES)) {
      if (pl.kind !== 'sit') continue;
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(geoSeat, wood);
      seat.position.set(0, CURB + 0.45, 0);
      const back = new THREE.Mesh(geoBack, wood);
      back.position.set(0, CURB + 0.72, -0.25); // the back is behind the sitters (they face +z of the bench group)
      for (const lx of [-1.0, 1.0]) {
        const leg = new THREE.Mesh(geoLeg, iron);
        leg.position.set(lx, CURB + 0.22, 0);
        bench.add(leg);
      }
      bench.add(seat, back);
      bench.position.set(pl.x, 0, pl.z);
      bench.rotation.y = pl.yaw;
      group.add(bench);
    }
  }
  /** The mind of each pedestrian (npcMind.ts): greeting the hero when he is standing near, panicking and running away. No random waiting: the script decides. */
  const minds = peds.map((_, i) => new PedMind(i + 1, { randomWaits: false }));
  /** How far (m) a scared citizen has run from his scripted place, along (dx, dz) of the way he ran. */
  const pedOff = peds.map(() => ({ x: 0, z: 0 }));
  /** Rain: a citizen who hurries home (the route, and how far he got) stays indoors until the rain has stopped for a while. */
  const shelter: ({ pts: [number, number][]; d: number; dry: number } | null)[] = peds.map(() => null);
  let lastPedT = 0;
  const movePeds = (t: number) => {
    const dt = Math.max(0, Math.min(0.1, t - lastPedT));
    lastPedT = t;
    const spots = spotsAt(clockHour);
    peds.forEach((p, pi) => {
      const life = lifeAt(p.citizen, clockHour);
      const off = pedOff[pi];
      const spot = spots.get(p.citizen.id);
      // where the script puts him: on his spot (together with the others at the place), or on the sidewalk
      let bx = spot ? spot.x : life.x;
      let bz = spot ? spot.z : life.z;
      let faceX = spot ? spot.fx : life.dx;
      let faceZ = spot ? spot.fz : life.dz;
      let walking = life.moving;
      let doing = life.doing;
      let indoors = !life.visible;
      // ---- rain: everybody outdoors hurries home, stays there while it rains, and comes out again when it has been dry for a while
      let sh = shelter[pi];
      if (rainNow > 0.3 && !sh && life.visible) {
        sh = shelter[pi] = { pts: shelterRoute(p.citizen, life), d: 0, dry: 0 };
        pedOff[pi].x = pedOff[pi].z = 0;
      }
      if (sh) {
        if (rainNow > 0.05) sh.dry = 0;
        else sh.dry += dt;
        sh.d += RAIN_PACE * dt;
        const r = alongRoute(sh.pts, sh.d);
        if (r.done) {
          indoors = true;
          // dry for 10 s and the hero is not looking at his place: he comes out and goes on with his day
          if (sh.dry > 10 && Math.hypot(life.x - fx, life.z - fz) > 30) shelter[pi] = sh = null;
        } else {
          bx = r.x;
          bz = r.z;
          faceX = r.dx;
          faceZ = r.dz;
          walking = true;
          doing = 'walk';
          indoors = false;
        }
        if (sh && sh.dry > 10 && !r.done && rainNow <= 0.05) {
          // dry again while still on the way: back to the script (the next frame shows him at his scripted place)
          shelter[pi] = null;
        }
      }
      const x = bx + off.x;
      const z = bz + off.z;
      pedPos[pi].x = x;
      pedPos[pi].z = z;
      pedIndoors[pi] = indoors;
      const alive = t >= pedDownUntil[pi];
      const heroDist = Math.hypot(x - fx, z - fz);
      const near = heroDist < 90 && !indoors && !inAirport(x, z, 2) && !outsideMap(x, z, 3);
      p.body.root.visible = alive && near;
      if (!(alive && near)) return;
      const standing = !walking && !(sh && !sh.pts);
      const plan = minds[pi].update(t, heroDist, WALK_SPEED, standing && !(spot && spot.talk));
      let mx = faceX;
      let mz = faceZ;
      let speed = walking ? (sh ? RAIN_PACE : WALK_SPEED) : 0;
      let mood: NpcMood = walking ? (sh ? 'flee' : plan.mood) : doing === 'work' ? 'wait' : doing === 'sit' && spot?.sit ? 'sit' : spot?.talk ? 'wait' : 'calm';
      let sitting = !walking && doing === 'sit' && !!spot?.sit;
      if (plan.away) {
        // run away from the hero along the sidewalk (along the row or the column he stands on)
        const alongX = Math.abs(faceX) >= Math.abs(faceZ) && walking ? true : Math.abs(x - fx) >= Math.abs(z - fz);
        const dir = alongX ? (x >= fx ? 1 : -1) : z >= fz ? 1 : -1;
        const step = plan.speed * dt;
        if (alongX) off.x += dir * step;
        else off.z += dir * step;
        mx = alongX ? dir : 0;
        mz = alongX ? 0 : dir;
        speed = plan.speed;
        mood = plan.mood;
        sitting = false;
      } else if (off.x !== 0 || off.z !== 0) {
        // calm again: hurry back to the scripted place (2 m/s)
        const d = Math.hypot(off.x, off.z);
        const back = Math.min(d, 2 * dt);
        mx = -off.x / d;
        mz = -off.z / d;
        off.x += mx * back;
        off.z += mz * back;
        if (Math.hypot(off.x, off.z) < 0.05) off.x = off.z = 0;
        speed = 2;
        mood = 'happy';
        sitting = false;
      } else if (plan.faceHero) {
        const hd = Math.hypot(fx - x, fz - z) || 1;
        mx = (fx - x) / hd;
        mz = (fz - z) / hd;
        speed = 0;
        mood = plan.mood;
      }
      p.body.setMood(mood);
      if (plan.wave) p.body.play('NPC_Wave');
      p.body.update(dt, x, z, 0, speed, true, false, mx, mz, false);
      p.body.root.position.y = CURB + (sitting ? SIT_DROP : 0); // the sidewalk is a kerb high
    });
  };
  /** A scare (the hero hit a person, a car was carjacked) at (x, z) frightens every pedestrian close by. */
  const scareNear = (x: number, z: number) => {
    peds.forEach((_, j) => {
      if (lastPedT < pedDownUntil[j]) return; // already down
      if (Math.hypot(pedPos[j].x - x, pedPos[j].z - z) < SCARE_RADIUS) minds[j].scare(lastPedT);
    });
  };

  // the player's own car, parked inside the corner Car Garage (the `drive` beat takes over from it): the style and paint chosen in the Lobby
  const ownChoice = getCarChoice();
  const own = createStyledCar(ownChoice.color, ownChoice.style);
  own.group.userData.carStyle = ownChoice.style;
  own.group.userData.carColor = ownChoice.color;
  carParts.push(own);
  own.group.position.set(GARAGE.car[0], 0, GARAGE.car[1]);
  own.group.rotation.y = GARAGE.carYaw;
  group.add(own.group);

  void preloadCarModels().then(() => {
    if (!hasCarModel(ownChoice.style)) return;
    const np = createVehicle(ownChoice.color, ownChoice.style); // the player's car becomes the glTF model of its style too
    carParts.push(np);
    own.group.clear();
    own.group.add(...np.group.children);
    own.group.userData.wheels = np.group.userData.wheels;
  });
  // the helicopter on the helipad (glTF, loaded in the background; hidden until it is there)
  const heli = new THREE.Group();
  heli.position.set(HELI.pad[0], CURB + 0.05, HELI.pad[1]);
  heli.visible = false;
  group.add(heli);
  void loadCityModel('heli').then((m) => {
    if (!m) return;
    const o = m.clone();
    o.rotation.y = Math.PI; // the model's nose is +Z, the car convention is -Z
    o.position.y = 1.145;
    heli.add(o);
    heli.userData.rotors = [o.getObjectByName('MainRotor'), o.getObjectByName('TailRotor')];
    heli.visible = true;
  });
  // the propeller plane on the Airport runway, nose toward +X (glTF, hidden until loaded)
  const plane = new THREE.Group();
  plane.position.set(PLANE.at[0], AIRPORT.y + 0.05, PLANE.at[1]);
  plane.rotation.y = PLANE.heading;
  plane.userData.heading = PLANE.heading;
  plane.visible = false;
  group.add(plane);
  void loadCityModel('plane').then((m) => {
    if (!m) return;
    const o = m.clone();
    o.rotation.y = Math.PI; // the model's nose is +Z, the car convention is -Z
    plane.add(o);
    plane.userData.prop = o.getObjectByName('Propeller');
    plane.visible = true;
  });
  // the Airport on the south edge of the map (glTF, loaded in the background; AirportBuilder.ts): scaled 0.4, 10 cm above the roads it covers
  void loadCityModel('airport').then((m) => {
    if (!m) return;
    const o = m.clone();
    o.name = 'Airport';
    o.scale.setScalar(AIRPORT.scale);
    o.position.set(AIRPORT.center[0], AIRPORT.y, AIRPORT.center[1]);
    group.add(o);
  });
  void Promise.all([loadCityModel('house'), loadCityModel('door')]).then(([m, door]) => {
    doorTemplate = door;
    if (m) {
      // cut the doorway, open the door, show the walls from inside, add the furniture (once; HouseInterior.ts)
      const prepared = prepareHouseTemplate(m, { animatedDoor: !!door });
      geometries.push(...prepared.geometries);
      materials.push(...prepared.materials);
    }
    houseTemplate = m;
    if (m) chunks.forEach((c) => addHouses(c));
  });
  void loadCityModel('garage').then((m) => {
    garageTemplate = m;
    if (m) chunks.forEach(addGarage);
  });

  focus(-17, 6);
  placeCars(0);
  movePeds(0);

  return {
    group,
    colliders,
    bounds: B,
    props: { garageCar: own.group, heli, plane },
    landmarks: [
      { id: 'school', label: 'School', x: (SCHOOL.x0 + SCHOOL.x1) / 2, z: (SCHOOL.z0 + SCHOOL.z1) / 2, icon: '\u{1F3EB}' },
      { id: 'garage', label: 'Car Garage', x: GARAGE.center[0], z: GARAGE.center[1], icon: '\u{1F697}' },
      { id: 'helipad', label: 'Helipad', x: HELI.pad[0], z: HELI.pad[1], icon: '\u{1F681}' },
      { id: 'plane', label: 'Plane', x: PLANE.at[0], z: PLANE.at[1], icon: '\u2708' },
      // Hospital, Police Station, Clothing Store, Safe House: marked at the ring in front of their door
      ...SERVICE_PLACES.map((p) => {
        const [x, z] = placeEntry(p);
        return { id: p.id, label: p.label, x, z, icon: p.icon };
      }),
    ],
    heightAt(x: number, z: number) {
      // inside a walk-in house (and on its door step) the player stands on the house floor
      for (const f of floorRects) if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) return CURB + f.y;
      if (inAirport(x, z)) return AIRPORT.y; // the airport ground lies 10 cm above the roads it covers
      const mx = (((x % S) + S) % S);
      const mz = (((z % S) + S) % S);
      const onBlock = mx >= H && mx <= S - H && mz >= H && mz <= S - H && Math.abs(x) < B && Math.abs(z) < B;
      if (!onBlock) return 0;
      if (Math.floor(x / S) === GARAGE.cell[0] && Math.floor(z / S) === GARAGE.cell[1]) return insideGarage(x, z) ? GARAGE.floorY : 0.02;
      return CURB;
    },
    map: { roads: mapRoads, buildings: mapBuildings },
    movers: () => movers,
    /** The hour of the day (0..24) the citizens' script follows; null = noon. */
    setHour: (hr: number | null) => {
      clockHour = hr ?? 12;
    },
    /** 0..1: how hard it rains. From 0.3 up the citizens hurry home. */
    setRain: (r: number) => {
      rainNow = r;
    },
    setQuietZone: (rect: [number, number, number, number] | null) => {
      quiet = rect;
    },
    lamps: (x: number, z: number, r: number) => {
      const out: [number, number][] = [];
      chunks.forEach((c) => c.lamps.forEach((l) => Math.hypot(l[0] - x, l[1] - z) <= r && out.push(l)));
      return out;
    },
    traffic: () => trafficPos.map((p, i) => ({ x: p.x, z: p.z, h: heads[i], color: slots[i].color, style: slots[i].style, live: nowT >= takenUntil[i] && !inAirport(p.x, p.z, 4) && !outsideMap(p.x, p.z, 4) && !inQuiet(p.x, p.z) })),
    jackCar(i: number) {
      takenUntil[i] = nowT + 40;
      scareNear(trafficPos[i].x, trafficPos[i].z);
    },
    peds: () => pedPos.map((p, i) => ({ x: p.x, z: p.z, live: nowT >= pedDownUntil[i] && !pedIndoors[i] && !inAirport(p.x, p.z, 2) && !outsideMap(p.x, p.z, 3) })),
    hitPed(i: number) {
      pedDownUntil[i] = nowT + 25;
      scareNear(pedPos[i].x, pedPos[i].z);
    },
    focus(x: number, z: number) {
      fx = x;
      fz = z;
      focus(x, z);
      // the Car Garage: while the hero is inside, hide only what is between the camera and him (the walls the camera is outside of, the roof
      // when the camera is above it); the other walls stay. See garageLayout.ts (hiddenShellSides).
      const gc = chunks.get(`${GARAGE.cell[0]},${GARAGE.cell[1]}`);
      if (gc?.shell) {
        const hide = hiddenShellSides(x, z, camSeen ? { x: camPos.x, y: camPos.y, z: camPos.z } : null, gc.roofY ?? GARAGE.floorY + 4 * GARAGE.scale);
        for (const s of gc.shell) s.part.visible = !hide.has(s.side);
      }
    },
    set sfx(fn: ((name: string, volume?: number) => void) | undefined) {
      hooks.sfx = fn;
    },
    update(t: number) {
      const dt = Number.isFinite(doorT) ? Math.min(0.1, Math.max(0, t - doorT)) : 0;
      doorT = t;
      updateDoors(dt);
      places.update(t);
      placeCars(t);
      movePeds(t);
    },
    dispose() {
      chunks.forEach((c) => c.geos.forEach((g) => g.dispose()));
      benchGeos.forEach((g) => g.dispose());
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      carParts.forEach((c) => {
        c.geometries.forEach((g) => g.dispose());
        c.materials.forEach((m) => m.dispose());
      });
      peds.forEach((p) => p.body.dispose());
      places.dispose();
    },
  };
}
