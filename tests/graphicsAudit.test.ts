/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { auditZFight } from '../src/story/GraphicsAudit';
import { buildTrial } from '../src/story/TrialBuilder';

describe('auditZFight', () => {
  it('flags two different materials sharing a face plane, ignores separated or same-material faces', () => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial());
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 2), new THREE.MeshBasicMaterial()); // same z faces as a
    g.add(a, b);
    const hits = auditZFight(g);
    expect(hits.some((h) => h.axis === 'z')).toBe(true);
    const g2 = new THREE.Group();
    const m = new THREE.MeshBasicMaterial();
    g2.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), m), new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 2), m));
    expect(auditZFight(g2).length).toBe(0);
    const g3 = new THREE.Group();
    const c = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 2.2), new THREE.MeshBasicMaterial());
    g3.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial()), c);
    expect(auditZFight(g3).filter((h) => h.axis === 'z').length).toBe(0);
  });

  it('Trial Chambers has no blinking wall bands', () => {
    const t = buildTrial();
    expect(auditZFight(t.group).filter((h) => h.area > 0.05)).toEqual([]);
  });
});

describe('scene audit report', () => {
  it('lists blinking faces per scene (information only)', async () => {
    const { buildVillage } = await import('../src/story/VillageBuilder');
    const { buildMansion } = await import('../src/story/MansionBuilder');
    const { buildTemple } = await import('../src/story/TempleBuilder');
    const { buildCrystal } = await import('../src/story/CrystalBuilder');
    const { buildTower } = await import('../src/story/TowerBuilder');
    const { buildDarkCastle } = await import('../src/story/DarkCastleBuilder');
    const { buildForest } = await import('../src/story/ForestBuilder');
    const { buildAbandonedVillage } = await import('../src/story/AbandonedVillageBuilder');
    const { buildCastle } = await import('../src/story/CastleBuilder');
    const { buildKingdom } = await import('../src/story/KingdomBuilder');
    const { buildMountain } = await import('../src/story/MountainBuilder');
    const { buildWild } = await import('../src/story/WildBuilder');
    const scenes: Record<string, () => { group: THREE.Group }> = { village: buildVillage, mansion: buildMansion, temple: buildTemple, crystal: buildCrystal, tower: buildTower, darkcastle: buildDarkCastle, forest: buildForest, abandoned: buildAbandonedVillage, castle: buildCastle, kingdom: buildKingdom, mountain: buildMountain, wild: buildWild, trial: buildTrial };
    for (const [name, build] of Object.entries(scenes)) {
      const hits = auditZFight(build().group).filter((h) => h.area > 0.05);
      console.log(`AUDIT ${name}: ${hits.length}`, hits.slice(0, 6).map((h) => `${h.axis}${h.sign > 0 ? '+' : '-'}@${h.plane.toFixed(2)} (${h.center.map((x) => x.toFixed(1))}) ${h.area.toFixed(2)}m2`).join(' | '));
    }
    expect(true).toBe(true);
  });
});
