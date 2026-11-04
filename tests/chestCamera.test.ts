import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CameraDirector } from '../src/story/CameraDirector';
import { chestShot } from '../src/story/lostPrincess';
import { EPISODES } from '../src/story/episodes';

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

  it('chestShot turns the hero to the chest, then cuts to the side view', () => {
    const beats = chestShot([4, 5], 'left');
    expect(beats[0]).toEqual({ type: 'face', who: 'hero', toward: [4, 5] });
    expect(beats[1]).toEqual({ type: 'cam', shot: { kind: 'side', a: 'hero', at: [4, 5], side: 'left' } });
  });

  it('every chest in every episode is opened from the side view', () => {
    let seen = 0;
    for (const ep of EPISODES) {
      ep.beats.forEach((b, i) => {
        if (b.type !== 'prop' || !/^chest\dOpen$/.test(b.name) || !b.show) return;
        seen++;
        // walk back to the control that brought the hero here: a side cam must sit between it and the opening
        let k = i - 1;
        while (k >= 0 && ep.beats[k].type !== 'control') k--;
        const between = ep.beats.slice(k + 1, i);
        expect(between.some((x) => x.type === 'cam' && x.shot.kind === 'side'), ep.id + ' ' + b.name).toBe(true);
      });
    }
    expect(seen).toBeGreaterThan(10);
  });
});
