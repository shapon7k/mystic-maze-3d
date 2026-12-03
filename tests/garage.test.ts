import { describe, it, expect } from 'vitest';
import { buildCity } from '../src/story/CityBuilder';
import { GARAGE, insideGarage } from '../src/story/garageLayout';

describe('Corner Car Garage', () => {
  it('stands in a corner of the map with the blue car inside it', () => {
    const city = buildCity();
    const car = city.props.garageCar.position;
    expect(insideGarage(car.x, car.z)).toBe(true);
    expect(car.x).toBeLessThan(-200);
    expect(car.z).toBeLessThan(-200);
    const mark = city.landmarks!.find((l) => l.id === 'garage')!;
    expect([mark.x, mark.z]).toEqual(GARAGE.center);
  });

  it('the car can drive straight out of the door', () => {
    const city = buildCity();
    const [x, z] = GARAGE.car;
    for (let n = 0; n < 60; n++) city.focus!(x, z);
    for (let d = 0; d <= 20; d += 0.25) {
      const hit = city.colliders.some((c) => {
        const nx = Math.max(c.minX, Math.min(x, c.maxX));
        const nz = Math.max(c.minZ, Math.min(z + d, c.maxZ));
        return Math.hypot(x - nx, z + d - nz) < 1.35;
      });
      expect(hit, `blocked ${d} m in front of the car`).toBe(false);
    }
  });
});
