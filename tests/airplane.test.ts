/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';

/** The propeller biplane (airplane.glb, designed in Prisma 3D, optimised for the phone). Textures are dropped (no image decoder in Node). */
describe('Airplane model', () => {
  let scene: THREE.Group;

  beforeAll(async () => {
    (globalThis as { ProgressEvent?: unknown }).ProgressEvent ??= class { constructor(public type: string, init: object = {}) { Object.assign(this, init); } };
    const raw = readFileSync(new URL('../src/assets/city/plane/airplane.glb', import.meta.url));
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

  it('is plane sized, on the ground, nose toward +Z (the game turns it round) and light enough for a phone', () => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    expect(size.z).toBeGreaterThan(8.5);
    expect(size.z).toBeLessThan(10.5);
    expect(size.x).toBeGreaterThan(10);
    expect(size.x).toBeLessThan(14);
    expect(size.y).toBeLessThan(5);
    expect(box.min.y).toBeGreaterThan(-0.15);
    expect(box.min.y).toBeLessThan(0.15);
    let tris = 0;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    });
    expect(tris).toBeLessThan(30000);
  });

  it('has a Propeller at the nose that spins about the nose axis without wobbling', () => {
    const prop = scene.getObjectByName('Propeller')!;
    expect(prop).toBeTruthy();
    const box = new THREE.Box3().setFromObject(scene);
    const hub = new THREE.Vector3().setFromMatrixPosition(prop.matrixWorld);
    expect(hub.z).toBeGreaterThan(box.max.z - 1.5); // at the front
    const before = new THREE.Box3().setFromObject(prop).getCenter(new THREE.Vector3());
    expect(before.distanceTo(hub)).toBeLessThan(0.6); // the pivot is (about) the hub
    prop.rotation.x = 1.1;
    scene.updateMatrixWorld(true);
    const after = new THREE.Box3().setFromObject(prop).getCenter(new THREE.Vector3());
    expect(Math.abs(after.z - before.z)).toBeLessThan(0.02); // spinning about the nose axis does not move the blades along it
    expect(after.distanceTo(hub)).toBeLessThan(0.6);
    const spanBefore = new THREE.Box3().setFromObject(prop).getSize(new THREE.Vector3());
    expect(spanBefore.z).toBeLessThan(0.6); // the blades turn in the x / y plane (thin along the nose axis)
    prop.rotation.x = 0;
  });
});
