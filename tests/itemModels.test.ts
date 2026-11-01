/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ITEM_MODEL_NAMES, createItemModel, disposeItemModel } from '../src/game/ItemModels';

describe('3D item models', () => {
  it('has a model for every item and block image', () => {
    for (const n of ['key', 'carrot', 'diamond', 'ender_pearl', 'elytra', 'diamond_sword', 'cobblestone', 'stone_bricks']) {
      expect(ITEM_MODEL_NAMES).toContain(n);
    }
  });

  it('every model builds with geometry, fits its size, and disposes cleanly', () => {
    for (const name of ITEM_MODEL_NAMES) {
      const m = createItemModel(name, { size: 0.6 });
      const box = new THREE.Box3().setFromObject(m);
      const dim = box.getSize(new THREE.Vector3());
      expect(Math.max(dim.x, dim.y, dim.z), name).toBeGreaterThan(0.05);
      expect(Math.max(dim.x, dim.y, dim.z), name).toBeLessThanOrEqual(0.6 + 1e-6);
      expect(() => disposeItemModel(m)).not.toThrow();
    }
  });

  it('rejects an unknown model name', () => {
    expect(() => createItemModel('nope')).toThrow();
  });
});
