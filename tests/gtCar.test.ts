/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';
import { CAR_STYLES, createCar } from '../src/story/CarModels';
import { CAR_STATS } from '../src/story/OpenWorld';

/** The GT sports car (gt_sportscar.glb, designed in Prisma 3D, optimised for the phone). Textures are dropped (no image decoder in Node). */
describe('GT sports car model', () => {
  let scene: THREE.Group;

  beforeAll(async () => {
    (globalThis as { ProgressEvent?: unknown }).ProgressEvent ??= class { constructor(public type: string, init: object = {}) { Object.assign(this, init); } };
    const raw = readFileSync(new URL('../src/assets/city/cars/gt_sportscar.glb', import.meta.url));
    const jl = raw.readUInt32LE(12);
    const json = JSON.parse(raw.subarray(20, 20 + jl).toString());
    const bl = raw.readUInt32LE(20 + jl);
    const bin = raw.subarray(28 + jl, 28 + jl + bl);
    json.buffers[0] = { byteLength: bin.length, uri: 'data:application/octet-stream;base64,' + bin.toString('base64') };
    delete json.textures;
    delete json.images;
    for (const m of json.materials) delete m.pbrMetallicRoughness?.baseColorTexture;
    const g = await new Promise<{ scene: THREE.Group }>((res, rej) => new GLTFLoader().parse(JSON.stringify(json), '', res as never, rej));
    scene = g.scene;
    scene.updateMatrixWorld(true);
  });

  it('is a registered car style with stats and a blocky fallback', () => {
    expect(CAR_STYLES).toContain('gt');
    expect(CAR_STATS.gt.max).toBeGreaterThan(CAR_STATS.sedan.max);
    expect(createCar(0xff0000, 'gt').group.children.length).toBeGreaterThan(0);
  });

  it('is car sized, on the ground, front toward +Z (the game turns it round), and light enough for a phone', () => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    expect(size.z).toBeGreaterThan(4.2);
    expect(size.z).toBeLessThan(5.2);
    expect(size.x).toBeGreaterThan(1.7);
    expect(size.x).toBeLessThan(2.4);
    expect(size.y).toBeLessThan(1.7);
    expect(box.min.y).toBeGreaterThan(-0.02);
    expect(box.min.y).toBeLessThan(0.02);
    let tris = 0;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    });
    expect(tris).toBeLessThan(40000);
  });

  it('has four Wheel_ pivots at the axle centres that spin about X without moving the wheel', () => {
    const wheels: THREE.Object3D[] = [];
    scene.traverse((o) => o.name.startsWith('Wheel_') && wheels.push(o));
    expect(wheels.map((w) => w.name).sort()).toEqual(['Wheel_BL', 'Wheel_BR', 'Wheel_FL', 'Wheel_FR']);
    for (const w of wheels) {
      const before = new THREE.Box3().setFromObject(w).getCenter(new THREE.Vector3());
      const pivot = new THREE.Vector3().setFromMatrixPosition(w.matrixWorld);
      expect(pivot.distanceTo(before)).toBeLessThan(0.03); // the pivot is the wheel's centre
      expect(pivot.y).toBeGreaterThan(0.3);
      expect(pivot.y).toBeLessThan(0.5);
      w.rotation.x = 1.3;
      scene.updateMatrixWorld(true);
      const after = new THREE.Box3().setFromObject(w).getCenter(new THREE.Vector3());
      expect(after.distanceTo(before)).toBeLessThan(0.03);
      w.rotation.x = 0;
    }
    scene.updateMatrixWorld(true);
    const fr = wheels.find((w) => w.name === 'Wheel_FR')!;
    const br = wheels.find((w) => w.name === 'Wheel_BR')!;
    const fl = wheels.find((w) => w.name === 'Wheel_FL')!;
    const p = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    expect(p(fr).z).toBeGreaterThan(p(br).z + 2.5); // the front axle is toward +Z
    expect(p(fl).x).toBeGreaterThan(p(fr).x + 1.6); // left is +X, right is -X
  });
});
