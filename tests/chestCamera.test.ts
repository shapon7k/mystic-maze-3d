import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CameraDirector } from '../src/story/CameraDirector';

describe('chest camera: a side view of how the player opens a chest', () => {
  it('the side shot puts the camera beside the hero-chest line, not in front of the hero', () => {
    const d = new CameraDirector();
    const pos = new THREE.Vector3();
    const look = new THREE.Vector3();
    const poses = (id: string) => (id === 'hero' ? { x: 0, z: 0, y: 0, yaw: 0 } : undefined);
    for (const side of ['left', 'right'] as const) {
      expect(d.compute({ kind: 'side', a: 'hero', at: [2, 0], side }, 0, poses, pos, look)).toBe(true);
      expect(Math.abs(pos.z)).toBeGreaterThan(3); // perpendicular to the x-axis line
      expect(Math.sign(pos.z)).toBe(side === 'right' ? 1 : -1);
      expect(pos.y).toBeCloseTo(1.7);
      expect(look.x).toBeCloseTo(1);
      expect(look.z).toBeCloseTo(0);
    }
  });

  it('the left and right shots are mirror images', () => {
    const d = new CameraDirector();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const l = new THREE.Vector3();
    const poses = (id: string) => (id === 'hero' ? { x: 3, z: -4, y: 0, yaw: 1 } : undefined);
    d.compute({ kind: 'side', a: 'hero', at: [5, -7], side: 'left' }, 0, poses, a, l);
    d.compute({ kind: 'side', a: 'hero', at: [5, -7], side: 'right' }, 0, poses, b, l);
    expect(a.x + b.x).toBeCloseTo(2 * (4 - 0.9 * (2 / Math.hypot(2, 3))), 5);
  });
});
