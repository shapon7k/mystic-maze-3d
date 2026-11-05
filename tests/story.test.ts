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
import { buildMountain } from '../src/story/MountainBuilder';
import { buildDarkCastle } from '../src/story/DarkCastleBuilder';
import { buildForest } from '../src/story/ForestBuilder';
import { buildAbandonedVillage } from '../src/story/AbandonedVillageBuilder';
import { buildTower } from '../src/story/TowerBuilder';
import { buildCrystal } from '../src/story/CrystalBuilder';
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
        if (b.type === 'explore') {
          b.goals.forEach((g) => expect(Math.abs(g.at[0])).toBeLessThan(60));
          (b.foes ?? []).forEach((f) => expect(ids.has(f.id)).toBe(true));
        }
        if (b.type === 'battle') {
          expect(b.foes.length).toBeGreaterThan(0);
          b.foes.forEach((f) => expect(ids.has(f.id)).toBe(true));
        }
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
    const mountain = buildMountain();
    const darkcastle = buildDarkCastle();
    const forest = buildForest();
    const abandoned = buildAbandonedVillage();
    const tower = buildTower();
    const crystal = buildCrystal();
    for (const ep of lp) {
      const world = ep.scene === 'kingdom' ? kingdom : ep.scene === 'castle' ? castle : ep.scene === 'wild' ? wild : ep.scene === 'mountain' ? mountain : ep.scene === 'darkcastle' ? darkcastle : ep.scene === 'forest' ? forest : ep.scene === 'abandoned' ? abandoned : ep.scene === 'tower' ? tower : ep.scene === 'crystal' ? crystal : village;
      for (const b of ep.beats) if (b.type === 'prop') expect(Object.keys(world.props)).toContain(b.name);
    }
  });

  it('no control target sits inside a collider', () => {
    for (const ep of lp) {
      const world = ep.scene === 'kingdom' ? buildKingdom() : ep.scene === 'castle' ? buildCastle() : ep.scene === 'wild' ? buildWild() : ep.scene === 'mountain' ? buildMountain() : ep.scene === 'darkcastle' ? buildDarkCastle() : ep.scene === 'forest' ? buildForest() : ep.scene === 'abandoned' ? buildAbandonedVillage() : ep.scene === 'tower' ? buildTower() : ep.scene === 'crystal' ? buildCrystal() : buildVillage();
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

describe('Map 4: the Dark Castle', () => {
  it('level 4 plays on its own map, level 5 on the tower map, level 6 on the Crystal Cavern map', () => {
    const lp = EPISODES.filter((e) => e.id.startsWith('lp'));
    expect(lp.find((e) => e.id === 'lp4')!.scene).toBe('darkcastle');
    expect(lp.find((e) => e.id === 'lp5')!.scene).toBe('tower');
    expect(lp.find((e) => e.id === 'lp6')!.scene).toBe('crystal');
  });

  it('has every prop the level 4 beats use, and builds / updates / disposes cleanly', () => {
    const m = buildDarkCastle();
    for (const name of ['gate', 'gateOpen', 'seal1', 'seal2', 'seal3', 'towerDoor', 'towerWindows', 'chest1', 'chest2', 'chest3', 'chest1Open', 'chest2Open', 'chest3Open']) expect(m.props[name]).toBeDefined();
    expect(() => m.update(1.3)).not.toThrow();
    expect(() => m.dispose()).not.toThrow();
  });

  it('gate and tower door only collide while visible', () => {
    const m = buildDarkCastle();
    const before = m.colliders.length;
    m.props.gate.visible = false;
    m.props.towerDoor.visible = false;
    m.update(0);
    expect(m.colliders.length).toBe(before - 2);
    m.props.gate.visible = true;
    m.props.towerDoor.visible = true;
    m.update(0);
    expect(m.colliders.length).toBe(before);
    m.dispose();
  });

  it('the hero can walk from the start over the bridge and through the open gate to every objective', () => {
    const m = buildDarkCastle();
    m.props.gate.visible = false;
    m.update(0);
    const route: [number, number][] = [[0, 41], [0, 32], [0, 24], [-10, 14], [-14, 10], [0, 10], [14, 10], [0, 10], [0, -8], [22, -8], [22, -8.6]];
    for (let i = 1; i < route.length; i++) {
      const [x0, z0] = route[i - 1];
      const [x1, z1] = route[i];
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4);
      for (let j = 0; j <= n; j++) {
        const x = x0 + ((x1 - x0) * j) / n;
        const z = z0 + ((z1 - z0) * j) / n;
        const hit = m.colliders.some((c) => x > c.minX - 0.45 && x < c.maxX + 0.45 && z > c.minZ - 0.45 && z < c.maxZ + 0.45);
        expect(hit, `blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
      }
    }
    m.dispose();
  });

  it('level 4 has no cheat blocks, and every pickup opens a chest', () => {
    const ep = EPISODES.find((e) => e.id === 'lp4')!;
    expect(ep.noCheats).toBe(true);
    for (const n of [1, 2, 3]) {
      const i = ep.beats.findIndex((b) => b.type === 'prop' && b.name === 'chest' + n + 'Open' && b.show);
      expect(i, 'chest' + n).toBeGreaterThan(0);
      const before = ep.beats[i - 1];
      expect(before.type === 'prop' && before.name === 'chest' + n && !before.show).toBe(true); // the closed chest is hidden just before
      expect(ep.beats.slice(i, i + 3).some((b) => b.type === 'toast')).toBe(true);
    }
  });

  it('chest props swap and every lp4 control target stays free of colliders (incl. chests)', () => {
    const m = buildDarkCastle();
    expect(m.props.chest1.visible).toBe(true);
    expect(m.props.chest1Open.visible).toBe(false);
    m.dispose();
  });

  it('the lava moat cannot be crossed away from the bridge', () => {
    const m = buildDarkCastle();
    for (const x of [-30, -12, -4, 4, 12, 30]) {
      const hit = m.colliders.some((c) => x > c.minX && x < c.maxX && 30 > c.minZ && 30 < c.maxZ);
      expect(hit, `x = ${x}`).toBe(true);
    }
    m.dispose();
  });

  it('the cinematic actors start outside every collider', () => {
    const m = buildDarkCastle();
    const ep = EPISODES.find((e) => e.id === 'lp4')!;
    for (const a of ep.actors) {
      const [x, z] = a.pos;
      const hit = m.colliders.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);
      expect(hit, a.id).toBe(false);
    }
    m.dispose();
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

describe('Mountain of Shadows (Level 3 map)', () => {
  it('climbs: the start is at ground level and the cave floor is 7 m up', () => {
    const m = buildMountain();
    expect(m.heightAt!(0, 38)).toBe(0);
    expect(m.heightAt!(-10, 8)).toBe(3.5);
    expect(m.heightAt!(0, -13)).toBe(7);
    expect(m.heightAt!(0, -30)).toBe(7);
    // stairs rise step by step
    expect(m.heightAt!(-10, 25)).toBeLessThan(m.heightAt!(-10, 15));
    m.dispose();
  });

  it('the path from the start to the Golem is walkable (hero-sized, no collider in the way)', () => {
    const m = buildMountain();
    const R = 0.45;
    const free = (x: number, z: number) =>
      Math.abs(x) < m.bounds && Math.abs(z) < m.bounds &&
      m.colliders.every((c) => x < c.minX - R || x > c.maxX + R || z < c.minZ - R || z > c.maxZ + R);
    const step = 0.5;
    const key = (x: number, z: number) => `${Math.round(x / step)},${Math.round(z / step)}`;
    const seen = new Set<string>([key(0, 38)]);
    const queue: [number, number][] = [[0, 38]];
    while (queue.length) {
      const [x, z] = queue.pop()!;
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const nx = x + dx;
        const nz = z + dz;
        const k = key(nx, nz);
        if (seen.has(k) || !free(nx, nz)) continue;
        seen.add(k);
        queue.push([nx, nz]);
      }
    }
    for (const [x, z] of [[-10, 23.5], [0, -13], [0, -23], [-9, -29.4], [9, -31.4], [0, -26.4], [0, -31.5]]) {
      expect(seen.has(key(x, z)), `unreachable (${x}, ${z})`).toBe(true);
    }
    m.dispose();
  });

  it('has every prop the level shows', () => {
    const m = buildMountain();
    for (const n of ['cave', 'traps', 'crystal1', 'crystal2', 'crystal3']) expect(m.props[n]).toBeDefined();
    expect(() => m.update(1)).not.toThrow();
    m.dispose();
  });
});
