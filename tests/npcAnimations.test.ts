/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { existsSync, readFileSync } from 'node:fs';
import { createHumanModel, provideHumanTemplate, type HumanBody } from '../src/story/HumanModel';
import { provideNpcClips, NPC_CLIP_NAMES, NPC_SPEED } from '../src/story/npcAnimations';

const PACK = new URL('../src/assets/models/character/npc_animations/npc_animations.glb', import.meta.url);
const hasPack = existsSync(PACK);
/** Lengths (s) of the real clips, for stand-in clips that only have a name and a duration. */
const LENGTH: Record<string, number> = { NPC_HappyWalk: 3.97, NPC_PanicRun: 1.6, NPC_LookBackRun: 3.67, NPC_Waiting: 35.77, NPC_Defensive: 31.97, NPC_Wave: 3.97, NPC_JumpUp: 7.07, NPC_SideKicks: 8.47 };
const standIns = () => NPC_CLIP_NAMES.map((n) => new THREE.AnimationClip(n, LENGTH[n], []));

const tick = () => new Promise((r) => setTimeout(r, 20));
const run = (b: HumanBody, seconds: number, speed = 0) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) b.update(1 / 60, 0, 0, 0, speed, speed > 0, false, 0, speed > 0 ? 1 : 0, false);
  b.root.updateMatrixWorld(true);
};
const at = (b: HumanBody, name: string) => {
  const o = b.root.getObjectByName(name)!;
  o.updateWorldMatrix(true, false);
  return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
};

describe('NPC animations: moods of the human model (HumanModel.setMood)', () => {
  let jack: { scene: THREE.Group; animations: THREE.AnimationClip[] };
  /** Disposing the last human frees the shared template, so every group of tests hands it over again. */
  const provideJack = () => provideHumanTemplate(jack.scene, jack.animations);
  beforeAll(async () => {
    (globalThis as { ProgressEvent?: unknown }).ProgressEvent ??= class { constructor(public type: string, init: object = {}) { Object.assign(this, init); } };
    const file = new URL('../src/assets/models/character/character_animated_pack/character_animated.gltf', import.meta.url);
    const json = JSON.parse(readFileSync(file, 'utf8'));
    delete json.textures;
    delete json.images;
    for (const m of json.materials) delete m.pbrMetallicRoughness.baseColorTexture;
    jack = await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((res, rej) => new GLTFLoader().parse(JSON.stringify(json), '', res as never, rej));
    provideJack();
  });

  it('without the NPC clips every mood falls back to the normal Idle / Walk / Run (nobody freezes)', async () => {
    provideJack();
    provideNpcClips([]);
    const b = createHumanModel({ standIn: false });
    await tick();
    for (const mood of ['happy', 'panic', 'flee', 'wait', 'defend'] as const) {
      b.setMood(mood);
      run(b, 0.5, 1.3);
      expect(b.clip, `${mood} walking`).toMatch(/^(Walk|Run)/);
      run(b, 0.5);
      expect(b.clip, `${mood} standing`).toBe('Idle');
    }
    b.dispose();
  });

  describe('with the NPC clips', () => {
    let b: HumanBody;
    beforeAll(async () => {
      provideJack();
      provideNpcClips(standIns());
      b = createHumanModel({ standIn: false });
      await tick();
      run(b, 0.2);
    });

    it('calm (the default) plays the normal clips', () => {
      run(b, 0.5);
      expect(b.clip).toBe('Idle');
      run(b, 0.5, 1.3);
      expect(b.clip).toMatch(/^(Walk|Run)/);
      run(b, 0.5);
    });

    it('happy strolls with the happy walk and stands normally', () => {
      b.setMood('happy');
      run(b, 0.5, 1.3);
      expect(b.clip).toBe('NPC_HappyWalk');
      run(b, 0.5);
      expect(b.clip).toBe('Idle');
    });

    it('panic runs in fear when it can and crouches defensively when it cannot', () => {
      b.setMood('panic');
      run(b, 0.5, 4);
      expect(b.clip).toBe('NPC_PanicRun');
      run(b, 0.5);
      expect(b.clip).toBe('NPC_Defensive');
    });

    it('flee runs away looking back', () => {
      b.setMood('flee');
      run(b, 0.5, 4.6);
      expect(b.clip).toBe('NPC_LookBackRun');
    });

    it('wait stands waiting, and walking on ends the waiting', () => {
      b.setMood('wait');
      run(b, 0.5);
      expect(b.clip).toBe('NPC_Waiting');
      run(b, 0.5, 1.3);
      expect(b.clip).toMatch(/^(Walk|Run)/);
    });

    it('defend crouches in the defensive pose', () => {
      b.setMood('defend');
      run(b, 0.5);
      expect(b.clip).toBe('NPC_Defensive');
      b.setMood('calm');
      run(b, 0.5);
      expect(b.clip).toBe('Idle');
    });

    it('the wave plays once and returns to the mood; walking away cancels it', () => {
      b.setMood('happy');
      b.play('NPC_Wave');
      run(b, 0.2);
      expect(b.clip).toBe('NPC_Wave');
      run(b, LENGTH.NPC_Wave + 0.5);
      expect(b.clip).toBe('Idle');
      b.play('NPC_Wave');
      run(b, 0.3);
      run(b, 0.3, 1.3);
      expect(b.clip).toBe('NPC_HappyWalk');
      run(b, 0.3);
    });

    it('a long clip can be cut short (play with seconds)', () => {
      b.setMood('calm');
      b.play('NPC_SideKicks', 1);
      run(b, 0.5);
      expect(b.clip).toBe('NPC_SideKicks');
      run(b, 1);
      expect(b.clip).toBe('Idle');
    });

    it('speeds the clips are matched to are the authored ground speeds', () => {
      expect(NPC_SPEED.NPC_HappyWalk).toBeLessThan(1.5);
      expect(NPC_SPEED.NPC_PanicRun).toBeGreaterThan(3.5);
      expect(NPC_SPEED.NPC_LookBackRun).toBeGreaterThan(NPC_SPEED.NPC_PanicRun);
    });

    it('disposes cleanly', () => {
      expect(() => b.dispose()).not.toThrow();
    });
  });

  // the real packed clips (only when npc_animations.glb has been added by the "Pack NPC animations" workflow)
  it.skipIf(!hasPack)('the packed file has all 8 clips, in place, and they pose the human sensibly', async () => {
    const buf = readFileSync(PACK);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const pack = await new Promise<{ animations: THREE.AnimationClip[] }>((res, rej) => new GLTFLoader().parse(ab, '', res as never, rej));
    expect(pack.animations.map((c) => c.name).sort()).toEqual([...NPC_CLIP_NAMES].sort());
    provideJack();
    provideNpcClips(pack.animations);
    const h = createHumanModel({ standIn: false });
    await tick();
    for (const name of NPC_CLIP_NAMES) {
      h.setMood('calm');
      h.play(name, 1.5);
      let head = 0;
      for (let i = 0; i < 90; i++) {
        run(h, 1 / 60);
        const p = at(h, 'head');
        expect(Number.isFinite(p.x + p.y + p.z), name).toBe(true);
        expect(Math.abs(p.x) + Math.abs(p.z), `${name} stays over the actor`).toBeLessThan(1.2);
        head = Math.max(head, p.y);
      }
      expect(head, `${name} head height`).toBeGreaterThan(1.3);
      run(h, 1);
    }
    h.play('NPC_Wave');
    let best = -9;
    for (let i = 0; i < 200; i++) {
      run(h, 1 / 60);
      best = Math.max(best, at(h, 'rightHand').y - at(h, 'head').y);
    }
    expect(best).toBeGreaterThan(0.1); // the hand goes above the head
    h.dispose();
  });
});
