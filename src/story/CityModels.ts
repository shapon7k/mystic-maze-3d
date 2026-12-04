/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import houseUrl from '../assets/city/house/uk_house.glb?url';
import doorUrl from '../assets/city/door/door.glb?url';
import heliUrl from '../assets/city/helicopter/helicopter.glb?url';
import planeUrl from '../assets/city/plane/airplane.glb?url';
import airportUrl from '../assets/city/airport/GLB/airport_full.glb?url';
import bmwUrl from '../assets/city/cars/bmw_style_sedan.glb?url';
import lamboUrl from '../assets/city/cars/lambo_style_supercar.glb?url';
import garageUrl from '../assets/models/house/car_garage_3d_model/car_garage.glb?url';
import { createCar, CarParts, CarStyle } from './CarModels';

/** The City's own glTF models (assets/city): a UK style house, a helicopter, cars, the Car Garage and the Airport. Metres, Y up, front faces +Z. */
export type CityModelKey = 'house' | 'heli' | 'plane' | 'bmw' | 'lambo' | 'garage' | 'door' | 'airport';

const URLS: Record<CityModelKey, string> = { house: houseUrl, heli: heliUrl, plane: planeUrl, bmw: bmwUrl, lambo: lamboUrl, garage: garageUrl, door: doorUrl, airport: airportUrl };
const cache = new Map<CityModelKey, Promise<THREE.Object3D | null>>();
/** Animation clips of the loaded models (Object3D.clone does not carry them): e.g. the door's Open and Close. */
export const modelClips: Partial<Record<CityModelKey, THREE.AnimationClip[]>> = {};

/** Tests: use this model instead of loading the file (there is no browser in tests). */
export function setCityModelForTests(key: CityModelKey, model: THREE.Object3D | null, clips: THREE.AnimationClip[] = []) {
  cache.set(key, Promise.resolve(model));
  modelClips[key] = clips;
}

/** Loads (once) and returns the model template; resolves null when it cannot load (tests, no browser, offline). Clone it per use. */
export function loadCityModel(key: CityModelKey): Promise<THREE.Object3D | null> {
  let p = cache.get(key);
  if (!p) {
    if (typeof window === 'undefined') p = Promise.resolve(null);
    else {
      p = new GLTFLoader()
        .loadAsync(URLS[key])
        .then((g) => {
          modelClips[key] = g.animations;
          g.scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            m.castShadow = false;
            m.receiveShadow = false;
            const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
            for (const mat of mats) {
              if ('metalness' in mat) mat.metalness = 0;
              if ('roughness' in mat) mat.roughness = Math.max(0.8, mat.roughness);
            }
          });
          return g.scene as THREE.Object3D;
        })
        .catch((e) => {
          console.warn('City model ' + key + ' could not be loaded', e);
          cache.delete(key);
          return null;
        });
    }
    cache.set(key, p);
  }
  return p;
}

/** The glTF cars (assets/city/cars): the sedan style is the BMW-style car, the sports style the Lamborghini-style one. */
const CAR_MODEL: Partial<Record<CarStyle, CityModelKey>> = { sedan: 'bmw', sports: 'lambo' };

/** Starts loading the car models (call once; they are used as soon as they have arrived). */
export function preloadCarModels(): Promise<unknown> {
  return Promise.all([loadCityModel('bmw'), loadCityModel('lambo')]);
}

const loaded: Partial<Record<CityModelKey, THREE.Object3D>> = {};
void preloadCarModels().then(() => undefined);
for (const k of ['bmw', 'lambo'] as const) void loadCityModel(k).then((m) => m && (loaded[k] = m));

/** True when `createVehicle` would give the glTF model for this style (the models have arrived). */
export function hasCarModel(style: CarStyle): boolean {
  const k = CAR_MODEL[style];
  return !!k && !!loaded[k];
}

/**
 * A car in `style` and paint `color`: the glTF model when it has loaded (shared geometry, own paint material, front toward -Z,
 * wheels in `group.userData.wheels` for spinning), otherwise the blocky procedural car. Dispose like any CarParts.
 */
export function createVehicle(color: number, style: CarStyle = 'sedan'): CarParts {
  const key = CAR_MODEL[style];
  const tpl = key ? loaded[key] : undefined;
  if (!tpl) return createCar(color, style);
  const model = tpl.clone(true);
  const paints: THREE.Material[] = [];
  const wheels: THREE.Object3D[] = [];
  model.traverse((o) => {
    if (o.name.startsWith('Wheel_')) wheels.push(o);
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.name === 'paint') {
      const p = mat.clone();
      p.color.setHex(color);
      m.material = p;
      paints.push(p);
    }
  });
  model.rotation.y = Math.PI; // the models face +Z, the game's cars face -Z
  const group = new THREE.Group();
  group.add(model);
  group.userData.wheels = wheels;
  return { group, geometries: [], materials: paints };
}
