/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';
import { createHumanModel, provideHumanTemplate } from '../src/story/HumanModel';
import { createMob, isQuadMob } from '../src/story/Mobs';

/**
 * The realistic human (Docs/humans.gltf) used by the City Courier hero. Node has no image decoder, so the textures are
 * dropped before parsing: the geometry and the rig, which is what the animation drives, are the real ones.
 */
describe('Realistic human model (Docs/humans.gltf)', () => {
  const scene = new THREE.Scene();
  let body: ReturnType<typeof createHumanModel>;

  const at = (name: string) => {
    const o = body.root.getObjectByName(name)!;
    o.updateWorldMatrix(true, false);
    return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  };
  const run = (frames: number, speed = 0, moving = false) => {
    for (let i = 0; i < frames; i++) body.update(1 / 60, 0, 0, 0, speed, moving, false, 0, moving ? 1 : 0, false);
    body.root.updateMatrixWorld(true);
  };

  beforeAll(async () => {
    (globalThis as { ProgressEvent?: unknown }).ProgressEvent ??= class { constructor(public type: string, init: object = {}) { Object.assign(this, init); } };
    const json = JSON.parse(readFileSync(new URL('../Docs/humans.gltf', import.meta.url), 'utf8'));
    delete json.textures;
    delete json.images;
    for (const m of json.materials) delete m.pbrMetallicRoughness.baseColorTexture;
    const gltf = await new Promise<{ scene: THREE.Group }>((res, rej) => new GLTFLoader().parse(JSON.stringify(json), '', res as never, rej));
    provideHumanTemplate(gltf.scene);
    body = createHumanModel();
    await new Promise((r) => setTimeout(r, 20)); // the template promise resolves, the rig attaches
    scene.add(body.root);
    run(30);
  });

  it('has the full rig: 9 skinned meshes and the bones the animation drives', () => {
    let skinned = 0;
    body.root.traverse((o) => ((o as THREE.SkinnedMesh).isSkinnedMesh ? skinned++ : 0));
    expect(skinned).toBe(9);
    for (const n of ['hip', 'waist', 'chest', 'head', 'leftThigh', 'rightThigh', 'leftCalf', 'rightCalf', 'leftFoot', 'rightFoot', 'leftUpperArm', 'rightUpperArm', 'leftForearm', 'rightForearm', 'leftHand', 'rightHand']) {
      expect(body.root.getObjectByName(n), n).toBeDefined();
    }
  });

  it('stands about 1.8 m tall on the ground, facing +z like every other character', () => {
    expect(at('head').y).toBeGreaterThan(1.55);
    expect(at('head').y).toBeLessThan(1.75);
    expect(at('leftFoot').y).toBeLessThan(0.12);
    expect(at('leftFoot').x).toBeGreaterThan(0); // his left is +x, his right is -x (the blocky characters face +z too)
    expect(at('rightFoot').x).toBeLessThan(0);
  });

  it('idle: the arms hang at his sides (the file is an A-pose, they are lowered further)', () => {
    for (const n of ['leftHand', 'rightHand']) {
      expect(at(n).y).toBeGreaterThan(0.8);
      expect(at(n).y).toBeLessThan(1.2);
      expect(Math.abs(at(n).x)).toBeGreaterThan(0.2);
      expect(Math.abs(at(n).x)).toBeLessThan(0.5);
    }
  });

  it('walking swings the legs in opposite directions, both forward and back along +z', () => {
    let lMax = -9;
    let lMin = 9;
    let seen = 0; // bit 1: the left foot was in front, bit 2: the right foot was in front
    for (let i = 0; i < 120; i++) {
      run(1, 3.6, true);
      const l = at('leftFoot').z;
      const r = at('rightFoot').z;
      lMax = Math.max(lMax, l);
      lMin = Math.min(lMin, l);
      if (Math.abs(l - r) > 0.2) seen |= l > r ? 1 : 2;
    }
    expect(lMax - lMin).toBeGreaterThan(0.6);
    expect(lMax).toBeGreaterThan(0.2);
    expect(seen).toBe(3);
    run(60); // and he settles back to standing
    expect(Math.abs(at('leftFoot').z - at('rightFoot').z)).toBeLessThan(0.05);
  });

  it('wave raises the right hand above the head; cheer raises both', () => {
    body.triggerEmote(0);
    run(40);
    expect(at('rightHand').y).toBeGreaterThan(at('head').y);
    expect(at('leftHand').y).toBeLessThan(1.2);
    run(200);
    body.triggerEmote(1);
    run(40);
    expect(at('rightHand').y).toBeGreaterThan(at('head').y);
    expect(at('leftHand').y).toBeGreaterThan(at('head').y);
    run(200);
    expect(at('rightHand').y).toBeLessThan(1.2); // arms come back down
  });

  it('attack lifts the right arm up and forward, never producing NaN bones', () => {
    body.triggerAttack();
    run(12);
    expect(at('rightHand').y).toBeGreaterThan(1.4);
    expect(at('rightHand').z).toBeGreaterThan(0.2);
    run(60);
    let bad = false;
    body.root.traverse((o) => {
      if ((o as THREE.Bone).isBone && !Number.isFinite(o.quaternion.x + o.quaternion.w + o.position.y)) bad = true;
    });
    expect(bad).toBe(false);
  });

  it("is built by the story through createMob('human_3d'), and disposes cleanly", () => {
    expect(isQuadMob('human_3d')).toBe(true);
    expect(isQuadMob('human')).toBe(false);
    expect(createMob('human_3d').root).toBeDefined();
    expect(() => body.dispose()).not.toThrow();
  });
});
