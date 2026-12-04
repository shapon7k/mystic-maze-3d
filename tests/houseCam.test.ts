import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { findHouseAt, houseCams, houseIndoors, houseFloors, HOUSE_CAM_HEIGHT, pickRoomCam } from '../src/story/HouseInterior';

const YAWS = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
/** model space -> world, like Object3D.rotation.y */
const world = (hx: number, hz: number, yaw: number, lx: number, lz: number): [number, number] => [hx + lx * Math.cos(yaw) + lz * Math.sin(yaw), hz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

describe('house camera (like the Car Garage)', () => {
  it('is indoors on the ground floor and outdoors on the path, in the garden and in the doorway step', () => {
    for (const yaw of YAWS) {
      const [hx, hz] = [50, -30];
      const at = (lx: number, lz: number) => world(hx, hz, yaw, lx, lz);
      expect(houseIndoors(...at(0, 0), hx, hz, yaw), `centre yaw ${yaw}`).toBe(true);
      expect(houseIndoors(...at(-2.5, -3), hx, hz, yaw)).toBe(true);
      expect(houseIndoors(...at(1.9, 3.5), hx, hz, yaw)).toBe(true); // just inside the door
      expect(houseIndoors(...at(1.9, 4.6), hx, hz, yaw)).toBe(false); // the porch
      expect(houseIndoors(...at(1.9, 7), hx, hz, yaw)).toBe(false); // the path
      expect(houseIndoors(...at(-6, 3), hx, hz, yaw)).toBe(false); // the garden
      expect(houseIndoors(...at(5, 0), hx, hz, yaw)).toBe(false); // beside the house
    }
  });

  it('has three camera points high in the corners (not in the staircase corner), inside the walls, all looking at the room', () => {
    for (const yaw of YAWS) {
      const [hx, hz] = [10, 20];
      const cams = houseCams(hx, hz, yaw);
      expect(cams.length).toBe(3);
      const spread = new Set(cams.map((c) => `${c.x.toFixed(2)},${c.z.toFixed(2)}`));
      expect(spread.size).toBe(3);
      for (const c of cams) {
        expect(c.y).toBe(HOUSE_CAM_HEIGHT);
        expect(c.y).toBeLessThan(2.7); // under the 2.7 m ceiling (measured from the floor)
        // every point is inside the room: back into model space it is within the floor outline
        const dx = c.x - hx;
        const dz = c.z - hz;
        const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        expect(Math.abs(lx)).toBeLessThan(3.3);
        expect(lz).toBeGreaterThan(-3.8);
        expect(lz).toBeLessThan(3.95);
        expect(houseIndoors(c.x, c.z, hx, hz, yaw)).toBe(true);
      }
    }
  });

  it('picks the corner about 5.5 m from the hero and keeps it until another is clearly better', () => {
    const cams = houseCams(0, 0, 0);
    const hero: [number, number] = [0, 0];
    const first = pickRoomCam(cams, hero[0], hero[1], -1);
    const d = (i: number) => Math.hypot(hero[0] - cams[i].x, hero[1] - cams[i].z);
    for (let i = 0; i < cams.length; i++) expect(Math.abs(d(first) - 5.5)).toBeLessThanOrEqual(Math.abs(d(i) - 5.5) + 1e-9);
    // a small step does not change the point (no flicker) ...
    expect(pickRoomCam(cams, 0.3, 0.2, first)).toBe(first);
    // ... walking to the other side of the room does
    const moved = pickRoomCam(cams, 2.5, 3.2, first);
    expect(Math.hypot(2.5 - cams[moved].x, 3.2 - cams[moved].z)).toBeGreaterThan(0);
    expect(moved).toBeGreaterThanOrEqual(0);
    expect(moved).toBeLessThan(cams.length);
  });

  it('finds the house in the scene by the userData of its clone, and nothing outdoors', () => {
    const city = new THREE.Group();
    const chunk = new THREE.Group();
    city.add(chunk);
    const house = new THREE.Group();
    house.userData.housePrepared = true;
    house.position.set(-40, 0.14, 25);
    house.rotation.y = Math.PI / 2;
    chunk.add(house, new THREE.Group()); // another object in the chunk that is not a house
    const [ix, iz] = world(-40, 25, Math.PI / 2, 0.5, 0.5);
    expect(findHouseAt(city, ix, iz)).toEqual({ x: -40, z: 25, yaw: Math.PI / 2 });
    expect(findHouseAt(city, -40, 25 + 12)).toBeNull();
    expect(findHouseAt(undefined, ix, iz)).toBeNull();
    // the floor outline used for the camera stays inside the floor area the city uses for the walking height
    const floor = houseFloors(0, 0, 0)[1];
    expect(floor.minX).toBeLessThanOrEqual(-3.3);
    expect(floor.maxX).toBeGreaterThanOrEqual(3.3);
  });
});
