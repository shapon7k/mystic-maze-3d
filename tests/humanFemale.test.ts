/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHumanModel, provideHumanTemplate, type HumanBody } from '../src/story/HumanModel';
import { createMob, isQuadMob } from '../src/story/Mobs';
import { EPISODES } from '../src/story/episodes';
import { CITY_EXTRA_EPISODES } from '../src/story/episodeCityFree';

const CHARACTERS = new URL('../src/assets/models/character/', import.meta.url);
/** The female model: running.gltf / female.gltf / lena.gltf in any folder under src/assets/models/character (same rule as HumanModel.ts). */
function findFemale(): URL | null {
  for (const dir of readdirSync(CHARACTERS, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    for (const f of ['running.gltf', 'female.gltf', 'lena.gltf']) {
      const u = new URL(`${dir.name}/${f}`, CHARACTERS);
      if (existsSync(u)) return u;
    }
  }
  return null;
}
const FEMALE = findFemale();
const CLIPS = ['Idle', 'Walk', 'Run', 'Jump', 'Crouch_Idle', 'Sit', 'Attack_Punch_Combo', 'Attack_Kick', 'Attack_Heavy_Swing', 'Hit_React', 'Death', 'Wave'];

async function parse(file: URL) {
  const json = JSON.parse(readFileSync(file, 'utf8'));
  delete json.textures; // Node has no image decoder: geometry, rig and clips are the real ones
  delete json.images;
  for (const m of json.materials) delete m.pbrMetallicRoughness.baseColorTexture;
  return new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((res, rej) => new GLTFLoader().parse(JSON.stringify(json), '', res as never, rej));
}

describe('The story casts women', () => {
  it('Mia and Teacher Rose are the female body, Jay and the thugs the male one', () => {
    const cast = EPISODES[0].actors;
    const kind = (id: string) => cast.find((a) => a.id === id)!.kind;
    expect(kind('hero')).toBe('human_3d');
    expect(kind('mia')).toBe('human_3d_f');
    expect(kind('teacher')).toBe('human_3d_f2');
    expect(kind('thug1')).toBe('human_3d');
    for (const ep of CITY_EXTRA_EPISODES) expect(ep.actors.find((a) => a.id === 'mia')!.kind, ep.id).toBe('human_3d_f');
  });

  it('createMob builds all the human kinds', () => {
    for (const k of ['human_3d', 'human_3d_f', 'human_3d_f2'] as const) {
      expect(isQuadMob(k), k).toBe(true);
      const b = createMob(k);
      expect(b.root, k).toBeDefined();
      b.dispose();
    }
  });
});

describe.skipIf(!FEMALE)("Female human model (Lena: running.gltf, Jack's clips retargeted)", () => {
  const scene = new THREE.Scene();
  let lena: HumanBody;
  let jackLoaded = false;

  const at = (b: HumanBody, name: string) => {
    const o = b.root.getObjectByName(name)!;
    o.updateWorldMatrix(true, false);
    return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  };
  const run = (b: HumanBody, seconds: number, speed = 0, moving = false, sprint = false) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) b.update(1 / 60, 0, 0, 0, speed, moving, sprint, 0, moving ? 1 : 0, false);
    b.root.updateMatrixWorld(true);
  };
  /** Lowest point of the skinned meshes of an actor. */
  const lowest = (b: HumanBody) => {
    let lo = Infinity;
    const v = new THREE.Vector3();
    b.root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      m.skeleton.update();
      const n = m.geometry.getAttribute('position').count;
      for (let i = 0; i < n; i += 5) {
        m.getVertexPosition(i, v);
        lo = Math.min(lo, v.applyMatrix4(m.matrixWorld).y);
      }
    });
    return lo;
  };

  beforeAll(async () => {
    (globalThis as { ProgressEvent?: unknown }).ProgressEvent ??= class { constructor(public type: string, init: object = {}) { Object.assign(this, init); } };
    const jack = await parse(new URL('../src/assets/models/character/character_animated_pack/character_animated.gltf', import.meta.url));
    provideHumanTemplate(jack.scene, jack.animations, 'male');
    jackLoaded = true;
    const l = await parse(FEMALE!);
    provideHumanTemplate(l.scene, [], 'female');
    lena = createHumanModel({ model: 'female' });
    await new Promise((r) => setTimeout(r, 20));
    scene.add(lena.root);
    run(lena, 0.5);
  });

  it('has her rig (9 skinned meshes, the same bone names as Jack) and all 12 clips', () => {
    expect(jackLoaded).toBe(true);
    let skinned = 0;
    lena.root.traverse((o) => ((o as THREE.SkinnedMesh).isSkinnedMesh ? skinned++ : 0));
    expect(skinned).toBe(9);
    for (const n of ['hip', 'waist', 'chest', 'head', 'leftThigh', 'rightThigh', 'leftCalf', 'rightCalf', 'leftFoot', 'rightFoot', 'leftUpperArm', 'rightUpperArm', 'leftHand', 'rightHand']) {
      expect(lena.root.getObjectByName(n), n).toBeDefined();
    }
    const probe = createHumanModel({ model: 'female' });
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

  it('stands on the ground, about 1.7 m tall, centred on her actor (her file is 10 m off to the side), facing +z', () => {
    expect(lena.clip).toBe('Idle');
    expect(at(lena, 'head').y).toBeGreaterThan(1.5);
    expect(at(lena, 'head').y).toBeLessThan(1.8);
    expect(Math.abs(lowest(lena))).toBeLessThan(0.05); // shoes on the ground, not in it and not floating
    expect(Math.abs(at(lena, 'hip').z)).toBeLessThan(0.3);
    expect(Math.abs(at(lena, 'hip').x)).toBeLessThan(0.3);
    expect(at(lena, 'leftFoot').x).toBeGreaterThan(0);
    expect(at(lena, 'rightFoot').x).toBeLessThan(0);
  });

  it('walks and runs like the male: the legs swing along z and the shoes stay near the ground', () => {
    let zMin = 9;
    let zMax = -9;
    let low = 9;
    for (let i = 0; i < 90; i++) {
      run(lena, 1 / 60, 1.4, true);
      const z = at(lena, 'leftFoot').z;
      zMin = Math.min(zMin, z);
      zMax = Math.max(zMax, z);
      if (i % 10 === 0) low = Math.min(low, lowest(lena));
    }
    expect(lena.clip).toBe('Walk');
    expect(zMax - zMin).toBeGreaterThan(0.3);
    expect(low).toBeGreaterThan(-0.12);
    run(lena, 0.6, 5, true, true);
    expect(lena.clip).toBe('Run');
  });

  it('waves with the right hand above her head, and gets up from the floor', () => {
    run(lena, 0.6);
    lena.play('Wave');
    run(lena, 0.6);
    expect(at(lena, 'rightHand').y).toBeGreaterThan(at(lena, 'head').y);
    lena.play('Death');
    run(lena, 2.2);
    expect(at(lena, 'head').y).toBeLessThan(0.6);
    lena.revive();
    run(lena, 1);
    expect(at(lena, 'head').y).toBeGreaterThan(1.5);
  });

  it('the look tints her clothes: Rose gets a plum blouse', () => {
    const rose = createMob('human_3d_f2');
    return new Promise<void>((done) =>
      setTimeout(() => {
        let tinted = 0;
        rose.root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const mat = m.material as THREE.MeshStandardMaterial;
          if (/^Tshirt/.test(m.name) && mat.color.getHex() === 0xb04a6a) tinted++;
        });
        expect(tinted).toBe(1);
        rose.dispose();
        done();
      }, 20)
    );
  });

  it('a second woman shares the model and disposing one does not break the other', () => {
    const b = createHumanModel({ model: 'female' });
    return new Promise<void>((done) =>
      setTimeout(() => {
        b.dispose();
        run(lena, 0.3);
        expect(lena.clip).toBe('Idle');
        done();
      }, 20)
    );
  });
});
