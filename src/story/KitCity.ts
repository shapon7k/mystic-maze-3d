/**
 * The Low Poly City Kit (CC0, collected-assets/low-poly-city-kit) in the City: every block that used to be empty pavement gets kit buildings.
 * A block is either FOUR small (1x1 lot) buildings, one in each corner, or ONE big (2x2 lot) building; which one, and which buildings, is a pure
 * function of the block's coordinates (`kitBlockPlan`), so the city is always the same and tests can check it. Downtown blocks get offices, hotels,
 * the mall and public buildings, the outskirts houses and workshops.
 *
 * The models are flat-coloured with one material per colour; to keep the draw calls down every model is baked into ONE geometry with vertex colours
 * (`bakeKitModel`) and all kit buildings of a chunk are merged into one mesh (`kitChunkGeometry`).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { KIT_FOOTPRINTS } from './kitFootprints';

const FILES = import.meta.glob('../assets/city/kit/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const urlOf = (key: string): string | undefined => FILES[`../assets/city/kit/${key}.glb`];

/** One lot of the kit is 2 x 2 model units; this scale makes a 1x1 building 11 m wide and a 2x2 building 22 m (a block is 25 x 25 m inside the sidewalk). */
export const KIT_SCALE = 5.5;
/** Half the width (m) of the footprint used for the colliders: small and big buildings. */
export const KIT_HALF = { small: 5.5, big: 11 } as const;

const SMALL_HOMES = ['casa_simples', 'casa_sobrado', 'casas_geminadas', 'predio_apartamentos'];
const SMALL_SHOPS = ['loja_esquina', 'mercado', 'restaurante', 'banco', 'hotel'];
const SMALL_TOWN = ['predio_alto', 'escritorio', 'banco', 'hotel', 'centro_tecnologia', 'biblioteca'];
const SMALL_PUBLIC = ['policia', 'bombeiros', 'posto_saude', 'biblioteca'];
const SMALL_WORK = ['galpao', 'oficina', 'mercado'];
const BIG_TOWN = ['shopping', 'hospital', 'prefeitura', 'centro_pesquisa'];
const BIG_OUT = ['fabrica', 'cooperativa_reciclagem', 'monumento', 'hospital'];

export interface KitPlacement {
  key: string;
  x: number;
  z: number;
  yaw: number;
  big: boolean;
}

const hash = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const pick = <T,>(list: T[], h: number): T => list[Math.floor(h * list.length) % list.length];

/**
 * What stands on the free block (i, j) whose middle is (cx, cz). `downtown` (0..1, 1 = the middle of the city) chooses the kind of buildings.
 * Pure: the same block always gets the same buildings.
 */
export function kitBlockPlan(i: number, j: number, cx: number, cz: number, downtown: number): KitPlacement[] {
  const layout = hash(i, j, 1);
  if (layout < 0.3) {
    const key = pick(downtown > 0.3 ? BIG_TOWN : BIG_OUT, hash(i, j, 2));
    return [{ key, x: cx, z: cz, yaw: Math.floor(hash(i, j, 3) * 4) * (Math.PI / 2), big: true }];
  }
  // four small buildings, each facing the road next to it: north-west -> north, north-east -> east, south-east -> south, south-west -> west
  const corners: [number, number, number][] = [
    [-1, -1, 0],
    [1, -1, -Math.PI / 2],
    [1, 1, Math.PI],
    [-1, 1, Math.PI / 2],
  ];
  return corners.map(([sx, sz, yaw], n) => {
    const h = hash(i, j, 10 + n);
    const list = downtown > 0.55 ? SMALL_TOWN : downtown > 0.3 ? (h < 0.5 ? SMALL_SHOPS : SMALL_PUBLIC) : h < 0.55 ? SMALL_HOMES : h < 0.8 ? SMALL_WORK : SMALL_PUBLIC;
    return { key: pick(list, hash(i, j, 20 + n)), x: cx + sx * 6.25, z: cz + sz * 6.25, yaw, big: false };
  });
}

/**
 * Colliders (world AABBs) of a plan. Each building is solid where its model really is (`KIT_FOOTPRINTS`, made by tools/kit-footprints.mjs from
 * the walls, counters and pillars between 0.9 m and 2 m above the ground), NOT the whole lot: the hero can walk into an open shed or market, across
 * a plaza and under a roof, and there is no invisible wall around the free ground of a lot. A model without a footprint is the whole lot (the
 * old behaviour). The footprint is turned by the building's yaw (a multiple of 90 degrees), scaled by KIT_SCALE and moved to the building.
 */
export function kitColliders(plan: KitPlacement[]) {
  const out: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  for (const p of plan) {
    const h = p.big ? KIT_HALF.big : KIT_HALF.small;
    const fp = KIT_FOOTPRINTS[p.key];
    if (!fp || !fp.length) {
      out.push({ minX: p.x - h, maxX: p.x + h, minZ: p.z - h, maxZ: p.z + h });
      continue;
    }
    const c = Math.round(Math.cos(p.yaw));
    const sn = Math.round(Math.sin(p.yaw));
    for (const [x0, x1, z0, z1] of fp) {
      // three.js: a rotation of `yaw` about +Y maps (x, z) to (x cos + z sin, -x sin + z cos)
      const xs = [x0 * c + z0 * sn, x1 * c + z1 * sn, x0 * c + z1 * sn, x1 * c + z0 * sn];
      const zs = [-x0 * sn + z0 * c, -x1 * sn + z1 * c, -x0 * sn + z1 * c, -x1 * sn + z0 * c];
      out.push({
        minX: p.x + Math.max(-h / KIT_SCALE, Math.min(...xs)) * KIT_SCALE,
        maxX: p.x + Math.min(h / KIT_SCALE, Math.max(...xs)) * KIT_SCALE,
        minZ: p.z + Math.max(-h / KIT_SCALE, Math.min(...zs)) * KIT_SCALE,
        maxZ: p.z + Math.min(h / KIT_SCALE, Math.max(...zs)) * KIT_SCALE,
      });
    }
  }
  return out.filter((c) => c.maxX - c.minX > 0.05 && c.maxZ - c.minZ > 0.05);
}

// ---------------------------------------------------------------- models

/** A model baked into one non-indexed geometry (position, normal, colour), still in model units (Y up, front -Z). */
export type KitModel = THREE.BufferGeometry;

/** Bakes a loaded glTF scene: the world matrices are applied, the material colour becomes the vertex colour, the rest is dropped. */
export function bakeKitModel(scene: THREE.Object3D): KitModel | null {
  scene.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    const c = mat?.color ?? new THREE.Color(0xcccccc);
    for (let k = 0; k < n; k++) {
      col[k * 3] = c.r;
      col[k * 3 + 1] = c.g;
      col[k * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  });
  if (!parts.length) return null;
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  return merged;
}

const models = new Map<string, Promise<KitModel | null>>();
const ready = new Map<string, KitModel>();

/** The baked model if it has loaded (null before). */
export const kitModel = (key: string): KitModel | null => ready.get(key) ?? null;

/** Starts loading the kit models of the given keys (once each); resolves when all are there (or failed: a missing one is just not drawn). */
export function loadKitModels(keys: string[]): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve(); // tests / no browser
  const loader = new GLTFLoader();
  return Promise.all(
    keys.map((key) => {
      let p = models.get(key);
      if (!p) {
        const url = urlOf(key);
        p = url
          ? loader
              .loadAsync(url)
              .then((g) => {
                const m = bakeKitModel(g.scene);
                if (m) ready.set(key, m);
                return m;
              })
              .catch(() => null)
          : Promise.resolve(null);
        models.set(key, p);
      }
      return p;
    }),
  ).then(() => undefined);
}

/** Every key the plans can use. */
export const KIT_KEYS = Array.from(new Set([...SMALL_HOMES, ...SMALL_SHOPS, ...SMALL_TOWN, ...SMALL_PUBLIC, ...SMALL_WORK, ...BIG_TOWN, ...BIG_OUT]));

/** Tests: use this baked model instead of loading the file. */
export function setKitModelForTests(key: string, scene: THREE.Object3D) {
  const m = bakeKitModel(scene);
  if (m) ready.set(key, m);
  models.set(key, Promise.resolve(m));
}

/** All the kit buildings of a chunk as ONE geometry (world space, standing on `baseY`); null if none of the models has loaded. */
export function kitChunkGeometry(plan: KitPlacement[], baseY: number): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  for (const p of plan) {
    const src = ready.get(p.key);
    if (!src) continue;
    const g = src.clone();
    m.compose(new THREE.Vector3(p.x, baseY, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw), new THREE.Vector3(KIT_SCALE, KIT_SCALE, KIT_SCALE));
    g.applyMatrix4(m);
    parts.push(g);
  }
  if (!parts.length) return null;
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  return merged;
}
