/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { GARAGE, hiddenShellSides, shellSideOf } from '../src/story/garageLayout';

const [CX, CZ] = GARAGE.center;
const K = GARAGE.scale;
const ROOF = 5.6;
const sides = (hx: number, hz: number, cam: { x: number; y: number; z: number } | null) => [...hiddenShellSides(hx, hz, cam, ROOF)].sort();

describe('Car Garage shell: walls stay unless they block the camera', () => {
  it('shows the whole building while the hero is outside', () => {
    expect(sides(CX + 10, CZ + 11, { x: CX + 10, y: 3, z: CZ + 18 })).toEqual([]);
  });

  it('keeps every wall and the roof when the hero and the camera are both inside', () => {
    expect(sides(CX, CZ, { x: CX, y: 2.5, z: CZ + 2.5 })).toEqual([]);
  });

  it('hides only the front (door) side when the camera stands in front of the garage', () => {
    expect(sides(CX, CZ, { x: CX, y: 3, z: CZ + 4 * K + 4 })).toEqual(['front']);
  });

  it('hides only the walls the camera is outside of (a back corner: back + left)', () => {
    expect(sides(CX, CZ, { x: CX - 5 * K - 2, y: 3, z: CZ - 4 * K - 2 })).toEqual(['back', 'left']);
  });

  it('hides the roof when the camera is above it', () => {
    expect(sides(CX, CZ, { x: CX, y: 9, z: CZ + 1 })).toEqual(['top']);
  });

  it('hides every side when the camera is not known yet (the old behaviour)', () => {
    expect(sides(CX, CZ, null)).toEqual(['back', 'front', 'left', 'right', 'top']);
  });

  it('puts each model part on the right side', () => {
    expect(shellSideOf('Roof', 0, 0)).toBe('top');
    expect(shellSideOf('Ceiling_Lights', 1, 1)).toBe('top');
    expect(shellSideOf('Wall_Left', -5 * K, 0)).toBe('left');
    expect(shellSideOf('Wall_Right', 5 * K, 0)).toBe('right');
    expect(shellSideOf('Wall_Back', 0, -4 * K)).toBe('back');
    expect(shellSideOf('Garage_Door', 0, 4 * K)).toBe('front');
    expect(shellSideOf('Window_Glass', -5 * K, 1)).toBe('left');
  });
});
