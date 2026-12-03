import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { houseDoorCentre, houseDoorCollider, houseColliders } from '../src/story/HouseInterior';

async function loadDoor() {
  const buf = readFileSync('src/assets/city/door/door.glb');
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((res, rej) => new GLTFLoader().parse(ab, '', res as never, rej));
}

describe('animated door', () => {
  it('has Open and Close clips and a Hinge node that swings', async () => {
    const g = await loadDoor();
    const names = g.animations.map((a) => a.name).sort();
    expect(names).toEqual(['Close', 'Open']);
    const hinge = g.scene.getObjectByName('Hinge')!;
    expect(hinge).toBeTruthy();
    const mixer = new THREE.AnimationMixer(g.scene);
    const open = mixer.clipAction(g.animations.find((a) => a.name === 'Open')!);
    open.setLoop(THREE.LoopOnce, 1);
    open.clampWhenFinished = true;
    open.play();
    mixer.update(2);
    expect(hinge.quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(1.6); // about 100 degrees
    open.stop();
    const close = mixer.clipAction(g.animations.find((a) => a.name === 'Close')!);
    close.setLoop(THREE.LoopOnce, 1);
    close.clampWhenFinished = true;
    close.play();
    mixer.update(2);
    expect(hinge.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(0.01);
  });

  it('the closed-door collider fills the doorway of the house colliders', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI]) {
      const cols = houseColliders(10, -5, yaw);
      const door = houseDoorCollider(10, -5, yaw);
      const [cx, cz] = houseDoorCentre(10, -5, yaw);
      expect(cx).toBeGreaterThan(Math.min(door.minX, door.maxX) - 0.01);
      expect(cx).toBeLessThan(door.maxX + 0.01);
      expect(cz).toBeGreaterThan(door.minZ - 0.01);
      expect(cz).toBeLessThan(door.maxZ + 0.01);
      expect(cols.some((c) => c.minX <= door.minX && c.maxX >= door.maxX && c.minZ <= door.minZ && c.maxZ >= door.maxZ)).toBe(false);
    }
  });
});
