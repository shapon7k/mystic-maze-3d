/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { EPISODES } from '../src/story/episodes';
import { CameraDirector, ActorPose } from '../src/story/CameraDirector';
import { buildVillage } from '../src/story/VillageBuilder';
import { Shot } from '../src/story/types';
import { buildWild } from '../src/story/WildBuilder';
import { buildCastle } from '../src/story/CastleBuilder';
import { buildKingdom } from '../src/story/KingdomBuilder';
import { SOUNDS } from '../src/game/Sounds';
import { skyAtHour, clockLabel } from '../src/story/Atmosphere';

describe('Story episodes', () => {
  it('every episode references only known actors, has one hero, and ends with an end beat', () => {
    expect(EPISODES.length).toBeGreaterThan(0);
    for (const ep of EPISODES) {
      const ids = new Set(ep.actors.map((a) => a.id));
      expect(ep.actors.filter((a) => a.hero).length).toBe(1);
      const shotIds = (s: Shot): string[] => {
        switch (s.kind) {
          case 'close': case 'medium': case 'follow': case 'orbit': return [s.on];
          case 'two': return [s.a, s.b];
          case 'fixed': return typeof s.look === 'string' ? [s.look] : [];
          default: return [];
        }
      };
      for (const b of ep.beats) {
        if ('who' in b) expect(ids.has(b.who)).toBe(true);
        if (b.type === 'shoot' && typeof b.at === 'string') expect(ids.has(b.at)).toBe(true);
        if (b.type === 'face' && typeof b.toward === 'string') expect(ids.has(b.toward)).toBe(true);
        if (b.type === 'cam') shotIds(b.shot).forEach((i) => expect(ids.has(i)).toBe(true));
        if ((b.type === 'say' || b.type === 'walk') && b.shot) shotIds(b.shot).forEach((i) => expect(ids.has(i)).toBe(true));
        if (b.type === 'control') {
          expect(Math.abs(b.target[0])).toBeLessThan(40);
          expect(Math.abs(b.target[1])).toBeLessThan(40);
          expect(b.radius).toBeGreaterThan(0);
        }
      }
      expect(ep.beats[ep.beats.length - 1].type).toBe('end');
    }
  });
});

describe('CameraDirector', () => {
  const poses = (id: string): ActorPose | undefined =>
    id === 'a' ? { x: 0, z: 0, yaw: 0 } : id === 'b' ? { x: 2, z: 0, yaw: Math.PI } : undefined;
  const dir = new CameraDirector();
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();

  it('close shot sits in front of the actor at head height, looking at the face', () => {
    expect(dir.compute({ kind: 'close', on: 'a' }, 0, poses, pos, look)).toBe(true);
    expect(pos.z).toBeGreaterThan(1.5); // actor faces +Z
    expect(pos.y).toBeGreaterThan(1.3);
    expect(look.y).toBeGreaterThan(1.4);
  });

  it('two shot frames the midpoint of both actors', () => {
    dir.compute({ kind: 'two', a: 'a', b: 'b' }, 0, poses, pos, look);
    expect(look.x).toBeCloseTo(1, 5);
  });

  it('returns false for unknown actors and cuts instantly on setShot', () => {
    expect(dir.compute({ kind: 'close', on: 'zzz' }, 0, poses, pos, look)).toBe(false);
    const d = new CameraDirector();
    d.setShot({ kind: 'medium', on: 'a' });
    d.update(0.016, poses);
    d.compute({ kind: 'medium', on: 'a' }, 0, poses, pos, look);
    expect(d.position.distanceTo(pos)).toBeLessThan(1e-6);
  });

  it('crane rises from the start height to the end height', () => {
    const s: Shot = { kind: 'crane', at: [0, 0], from: 3, to: 15, seconds: 4 };
    dir.compute(s, 0, poses, pos, look);
    expect(pos.y).toBeCloseTo(3, 5);
    dir.compute(s, 10, poses, pos, look);
    expect(pos.y).toBeCloseTo(15, 5);
  });
});

describe('Village', () => {
  it('builds with solid colliders away from the central path and disposes cleanly', () => {
    const v = buildVillage();
    expect(v.colliders.length).toBeGreaterThan(5);
    // the dirt path (|x| < 2) must stay open between the entrance and the gate, apart from the campfire and lamps
    const blocking = v.colliders.filter((c) => c.minX < -1.6 && c.maxX > 1.6);
    expect(blocking.length).toBe(0);
    expect(() => v.dispose()).not.toThrow();
  });
});

describe('Day 1 episode and wilderness', () => {
  it('uses only props that exist and control targets that are open ground', () => {
    const ep = EPISODES.find((e) => e.id === 'day1')!;
    const wild = buildWild();
    for (const b of ep.beats) {
      if (b.type === 'prop') expect(wild.props[b.name]).toBeDefined();
      if (b.type === 'control') {
        const inside = wild.colliders.some((c) => b.target[0] > c.minX && b.target[0] < c.maxX && b.target[1] > c.minZ && b.target[1] < c.maxZ);
        expect(inside).toBe(false);
      }
    }
    wild.dispose();
  });

  it('door and house colliders follow their props', () => {
    const wild = buildWild();
    const before = wild.colliders.length;
    wild.props.house.visible = true;
    wild.update(0);
    expect(wild.colliders.length).toBeGreaterThan(before);
    wild.props.oak.visible = false;
    wild.update(0);
    wild.props.door.visible = true;
    wild.update(0);
    const door = wild.colliders.filter((c) => c.minX > 1 && c.maxX < 3 && c.minZ > 4.9 && c.maxZ < 5.7);
    expect(door.length).toBe(1);
    wild.dispose();
  });

  it('sky gets darker from noon to night and the clock reads naturally', () => {
    expect(skyAtHour(22).sun).toBeLessThan(skyAtHour(12).sun);
    expect(skyAtHour(20).hemi).toBeLessThan(skyAtHour(16).hemi);
    expect(clockLabel(8)).toBe('8:00 AM');
    expect(clockLabel(14.5)).toBe('2:30 PM');
    expect(clockLabel(0)).toBe('12:00 AM');
  });
});

describe('Sounds', () => {
  it('every sfx and music name used by an episode is bundled', () => {
    for (const ep of EPISODES) {
      for (const b of ep.beats) {
        if (b.type === 'sfx') expect(b.name in SOUNDS).toBe(true);
        if (b.type === 'music' && b.name) expect(b.name in SOUNDS).toBe(true);
        if (b.type === 'anim' && b.sfx) expect(b.sfx in SOUNDS).toBe(true);
      }
    }
  });
});

describe('The Lost Princess', () => {
  const lp = EPISODES.filter((e) => e.id.startsWith('lp'));

  it('has the prologue and six levels in order', () => {
    expect(lp.map((e) => e.id)).toEqual(['lp0', 'lp1', 'lp2', 'lp3', 'lp4', 'lp5', 'lp6']);
  });

  it('every prop beat names a prop that exists in the episode scene', () => {
    const castle = buildCastle();
    const wild = buildWild();
    const village = buildVillage();
    const kingdom = buildKingdom();
    for (const ep of lp) {
      const world = ep.scene === 'kingdom' ? kingdom : ep.scene === 'castle' ? castle : ep.scene === 'wild' ? wild : village;
      for (const b of ep.beats) if (b.type === 'prop') expect(Object.keys(world.props)).toContain(b.name);
    }
  });

  it('no control target sits inside a collider', () => {
    for (const ep of lp) {
      const world = ep.scene === 'kingdom' ? buildKingdom() : ep.scene === 'castle' ? buildCastle() : ep.scene === 'wild' ? buildWild() : buildVillage();
      for (const b of ep.beats) {
        if (b.type !== 'control') continue;
        // props shown by earlier beats can add colliders; static ones must still leave the target free
        for (const c of world.colliders) {
          const inside = b.target[0] > c.minX && b.target[0] < c.maxX && b.target[1] > c.minZ && b.target[1] < c.maxZ;
          expect(inside, `${ep.id}: ${b.objective}`).toBe(false);
        }
      }
    }
  });

  it('castle gate and doors only collide while visible', () => {
    const castle = buildCastle();
    const before = castle.colliders.length;
    castle.props.gate.visible = false;
    castle.update(0);
    expect(castle.colliders.length).toBeLessThan(before);
    castle.props.gate.visible = true;
    castle.update(0);
    expect(castle.colliders.length).toBe(before);
  });
});

describe('Kingdom of Eldoria', () => {
  it('builds, keeps its fire / cloud / portal props and disposes cleanly', () => {
    const k = buildKingdom();
    for (const name of ['fires', 'darkClouds', 'portal']) expect(k.props[name]).toBeDefined();
    expect(() => k.update(1)).not.toThrow();
    expect(() => k.dispose()).not.toThrow();
  });

  it("Aron's road in the prologue is not blocked by trees or buildings", () => {
    const k = buildKingdom();
    const route: [number, number][] = [[-20, 14], [-20, -1.2], [-20, 8], [2, 8]];
    for (let i = 1; i < route.length; i++) {
      const [x0, z0] = route[i - 1];
      const [x1, z1] = route[i];
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5);
      for (let j = 0; j <= n; j++) {
        const x = x0 + ((x1 - x0) * j) / n;
        const z = z0 + ((z1 - z0) * j) / n;
        const hit = k.colliders.some((c) => x > c.minX - 0.35 && x < c.maxX + 0.35 && z > c.minZ - 0.35 && z < c.maxZ + 0.35);
        expect(hit, `blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
      }
    }
    k.dispose();
  });
});
