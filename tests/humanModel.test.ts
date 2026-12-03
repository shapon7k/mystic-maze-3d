/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';
import { createHumanModel, provideHumanTemplate, type HumanBody } from '../src/story/HumanModel';
import { createMob, isQuadMob } from '../src/story/Mobs';

const CLIPS = ['Idle', 'Walk', 'Run', 'Jump', 'Crouch_Idle', 'Sit', 'Attack_Punch_Combo', 'Attack_Kick', 'Attack_Heavy_Swing', 'Hit_React', 'Death', 'Wave'];

/**
 * The realistic animated human (character_animated.gltf, the same file as the .glb) used by the City Courier hero and NPCs.
 * Node has no image decoder, so the textures are dropped before parsing: the geometry, the rig and the 12 animation clips,
 * which is what the actor drives, are the real ones.
 */
describe('Animated human model (character_animated pack)', () => {
  const scene = new THREE.Scene();
  let body: HumanBody;

  const at = (b: HumanBody, name: string) => {
    const o = b.root.getObjectByName(name)!;
    o.updateWorldMatrix(true, false);
    return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  };
  const run = (b: HumanBody, seconds: number, speed = 0, moving = false, sprint = false) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) b.update(1 / 60, 0, 0, 0, speed, moving, sprint, 0, moving ? 1 : 0, false);
    b.root.updateMatrixWorld(true);
  };

  beforeAll(async () => {
    (globalThis as { ProgressEvent?: unknown }).ProgressEvent ??= class { constructor(public type: string, init: object = {}) { Object.assign(this, init); } };
    const file = new URL('../src/assets/models/character/character_animated_pack/character_animated.gltf', import.meta.url);
    const json = JSON.parse(readFileSync(file, 'utf8'));
    delete json.textures;
    delete json.images;
    for (const m of json.materials) delete m.pbrMetallicRoughness.baseColorTexture;
    const gltf = await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((res, rej) => new GLTFLoader().parse(JSON.stringify(json), '', res as never, rej));
    provideHumanTemplate(gltf.scene, gltf.animations);
    body = createHumanModel();
    await new Promise((r) => setTimeout(r, 20)); // the template promise resolves, the rig attaches
    scene.add(body.root);
    run(body, 0.5);
  });

  it('has the full rig (9 skinned meshes, the bones) and all 12 clips of the pack', () => {
    let skinned = 0;
    body.root.traverse((o) => ((o as THREE.SkinnedMesh).isSkinnedMesh ? skinned++ : 0));
    expect(skinned).toBe(9);
    for (const n of ['hip', 'waist', 'chest', 'head', 'leftThigh', 'rightThigh', 'leftCalf', 'rightCalf', 'leftFoot', 'rightFoot', 'leftUpperArm', 'rightUpperArm', 'leftForearm', 'rightForearm', 'leftHand', 'rightHand']) {
      expect(body.root.getObjectByName(n), n).toBeDefined();
    }
    const probe = createHumanModel();
    return new Promise<void>((done) =>
      setTimeout(() => {
        for (const c of CLIPS) {
          probe.play(c as never);
          expect(probe.clip, c).toBe(c);
        }
        probe.dispose();
        done();
      }, 20)
    );
  });

  it('stands about 1.8 m tall on the ground, facing +z like every other character', () => {
    expect(at(body, 'head').y).toBeGreaterThan(1.55);
    expect(at(body, 'head').y).toBeLessThan(1.9);
    expect(at(body, 'leftFoot').y).toBeLessThan(0.15);
    expect(at(body, 'leftFoot').x).toBeGreaterThan(0); // his left is +x, his right is -x (the blocky characters face +z too)
    expect(at(body, 'rightFoot').x).toBeLessThan(0);
  });

  it('plays Idle when standing, Walk when strolling and Run when fast or sprinting', () => {
    expect(body.clip).toBe('Idle');
    run(body, 0.5, 1.5, true);
    expect(body.clip).toBe('Walk');
    run(body, 0.5, 4.5, true);
    expect(body.clip).toBe('Run');
    run(body, 0.5, 2.4, true);
    expect(body.clip).toBe('Jog'); // the authored speed closest to the real one wins
    run(body, 0.5, 0.7, true);
    expect(body.clip).toBe('Stroll');
    run(body, 0.5, 1.5, true, true);
    expect(body.clip).toBe('Sprint'); // sprinting is always Sprint
    run(body, 0.5);
    expect(body.clip).toBe('Idle');
  });

  it('walking swings the legs in opposite directions, forward and back along +z', () => {
    let lMax = -9;
    let lMin = 9;
    let seen = 0; // bit 1: the left foot was in front, bit 2: the right foot was in front
    run(body, 0.4, 1.5, true);
    for (let i = 0; i < 120; i++) {
      run(body, 1 / 60, 1.5, true);
      const l = at(body, 'leftFoot').z;
      const r = at(body, 'rightFoot').z;
      lMax = Math.max(lMax, l);
      lMin = Math.min(lMin, l);
      if (Math.abs(l - r) > 0.2) seen |= l > r ? 1 : 2;
    }
    expect(lMax - lMin).toBeGreaterThan(0.4);
    expect(seen).toBe(3);
    run(body, 1.5); // and he settles back to standing
    expect(body.clip).toBe('Idle');
    expect(Math.abs(at(body, 'leftFoot').z - at(body, 'rightFoot').z)).toBeLessThan(0.15);
  });

  it('wave raises the right hand above the head, then returns to Idle', () => {
    body.triggerEmote(0);
    run(body, 0.1);
    expect(body.clip).toBe('Wave');
    let best = -9;
    for (let i = 0; i < 90; i++) {
      run(body, 1 / 60);
      best = Math.max(best, at(body, 'rightHand').y - at(body, 'head').y);
    }
    expect(best).toBeGreaterThan(0);
    run(body, 2);
    expect(body.clip).toBe('Idle');
    expect(at(body, 'rightHand').y).toBeLessThan(1.3); // the arm is down again
  });

  it('walking away cancels a wave', () => {
    body.triggerEmote(0);
    run(body, 0.3);
    run(body, 0.3, 1.5, true);
    expect(body.clip).toBe('Walk');
    run(body, 0.5);
  });

  it('attacks: fists alternate punch combo and kick, a weapon in hand uses the heavy swing; then back to Idle', () => {
    body.triggerAttack();
    run(body, 0.1);
    expect(body.clip).toBe('Attack_Punch_Combo');
    run(body, 2);
    expect(body.clip).toBe('Idle');
    body.triggerAttack();
    run(body, 0.1);
    expect(body.clip).toBe('Attack_Kick');
    run(body, 2);
    body.setWeapon({ texture: new THREE.Texture(), size: 1, grip: 0 });
    body.triggerAttack();
    run(body, 0.1);
    expect(body.clip).toBe('Attack_Heavy_Swing');
    let bad = false;
    for (let i = 0; i < 60; i++) {
      run(body, 1 / 60);
      body.root.traverse((o) => {
        if ((o as THREE.Bone).isBone && !Number.isFinite(o.quaternion.x + o.quaternion.w + o.position.y)) bad = true;
      });
    }
    expect(bad).toBe(false);
    run(body, 2);
    expect(body.clip).toBe('Idle');
    body.setWeapon(null);
  });

  it('defending crouches; a jump lifts the actor and plays Jump, a kerb step does not', () => {
    body.setDefending(true);
    run(body, 0.5);
    expect(body.clip).toBe('Crouch_Idle');
    body.setDefending(false);
    run(body, 0.5);
    expect(body.clip).toBe('Idle');

    // kerb: the director sets y = 0.14 and keeps it there
    for (let i = 0; i < 20; i++) {
      body.root.position.y = 0.14;
      run(body, 1 / 60);
    }
    expect(body.clip).toBe('Idle');
    // jump: y rises well above the kerb for a moment
    for (let i = 0; i < 30; i++) {
      body.root.position.y = 0.14 + Math.sin((i / 30) * Math.PI) * 0.9;
      run(body, 1 / 60);
      if (i === 8) expect(body.clip).toBe('Jump');
    }
    body.root.position.y = 0;
    run(body, 1.5);
    expect(body.clip).toBe('Idle');
  });

  it('a house door step (0.40 m) is not a jump when the director reports the height above the ground (userData.air); a real jump still is', () => {
    run(body, 0.5);
    expect(body.clip).toBe('Idle');
    // walking up the door step: root.position.y rises 0.14 -> 0.54, but he is on the ground there (air = 0)
    body.root.userData.air = 0;
    for (let i = 0; i < 20; i++) {
      body.root.position.y = 0.14 + Math.min(0.4, i * 0.05);
      run(body, 1 / 60);
    }
    expect(body.clip).toBe('Idle');
    // a jump from the step: `air` rises well above the ground
    for (let i = 0; i < 30; i++) {
      const air = Math.sin((i / 30) * Math.PI) * 0.9;
      body.root.userData.air = air;
      body.root.position.y = 0.54 + air;
      run(body, 1 / 60);
      if (i === 8) expect(body.clip).toBe('Jump');
    }
    delete body.root.userData.air;
    body.root.position.y = 0;
    run(body, 1.5);
    expect(body.clip).toBe('Idle');
  });

  it('Death lies down and stays; revive gets up', () => {
    body.play('Death');
    run(body, 3);
    expect(body.clip).toBe('Death');
    expect(at(body, 'head').y).toBeLessThan(0.8);
    body.revive();
    run(body, 1);
    expect(body.clip).toBe('Idle');
    expect(at(body, 'head').y).toBeGreaterThan(1.5);
  });

  it('look tints only that actor: own shirt / trousers / hair materials, skin and eyes untouched', () => {
    const red = createHumanModel({ look: { top: 0xff0000, bottom: 0x0000ff, hair: 0x00ff00 }, standIn: false });
    return new Promise<void>((done) =>
      setTimeout(() => {
        const col = (b: HumanBody, mesh: string) => {
          let hex = -1;
          b.root.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh && m.name.replace(/_\d+$/, '') === mesh) hex = (m.material as THREE.MeshStandardMaterial).color.getHex();
          });
          return hex;
        };
        expect(col(red, 'Shirt')).toBe(0xff0000);
        expect(col(red, 'Jacket')).toBe(0xff0000);
        expect(col(red, 'Trousers')).toBe(0x0000ff);
        expect(col(red, 'Hair')).toBe(0x00ff00);
        expect(col(red, 'Body')).toBe(0xffffff); // skin
        expect(col(red, 'Eyes')).toBe(0xffffff);
        expect(col(body, 'Shirt')).toBe(0xffffff); // the hero (and the shared template) keep their own colours
        expect(red.root.children.filter((c) => c.visible).length).toBe(1); // only the glTF human is shown, no blocky stand-in
        expect(() => red.dispose()).not.toThrow();
        done();
      }, 20)
    );
  });

  it("is built by the story through createMob('human_3d'), and disposes cleanly", () => {
    expect(isQuadMob('human_3d')).toBe(true);
    expect(isQuadMob('human')).toBe(false);
    expect(createMob('human_3d').root).toBeDefined();
    expect(() => body.dispose()).not.toThrow();
  });
});
