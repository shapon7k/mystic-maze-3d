import { describe, it, expect } from 'vitest';
import { buildGarage, GARAGE, GARAGE_CARS, GARAGE_COLORS } from '../src/story/GarageBuilder';
import { EPISODES } from '../src/story/episodes';

describe('Garage scene', () => {
  const inside = (g: ReturnType<typeof buildGarage>, x: number, z: number) => g.colliders.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);

  it('shows four different cars on turntables', () => {
    const g = buildGarage();
    expect(g.garage!.spots.length).toBe(4);
    expect(new Set(g.garage!.spots.map((s) => s.style)).size).toBe(4);
    g.update(1);
    g.dispose();
  });

  it('repainting rebuilds only that car', () => {
    const g = buildGarage();
    const api = g.garage!;
    const before = api.colorOf(1);
    api.paint(1, GARAGE_COLORS[4]);
    expect(api.colorOf(1)).toBe(GARAGE_COLORS[4]);
    expect(api.colorOf(1)).not.toBe(before);
    expect(api.colorOf(0)).toBe(GARAGE_CARS[0].color);
    api.paint(9, 0); // out of range is ignored
    g.dispose();
  });

  it('the hero start is free and the cars are inside the room', () => {
    const g = buildGarage();
    const ep = EPISODES.find((e) => e.id === 'garage')!;
    const hero = ep.actors.find((a) => a.hero)!;
    expect(inside(g, hero.pos[0], hero.pos[1])).toBe(false);
    for (const s of GARAGE_CARS) {
      expect(Math.abs(s.x)).toBeLessThan(GARAGE.hx - 2);
      expect(Math.abs(s.z)).toBeLessThan(GARAGE.hz - 2);
    }
    expect(ep.beats.some((b) => b.type === 'garage')).toBe(true);
    g.dispose();
  });
});

describe('City free-roam game', () => {
  it('is a standalone episode with a roam beat and a car near the start', () => {
    const ep = EPISODES.find((e) => e.id === 'city-free')!;
    expect(ep.standalone).toBe(true);
    expect(ep.scene).toBe('city');
    const roam = ep.beats.find((b) => b.type === 'roam');
    expect(roam).toBeTruthy();
    const hero = ep.actors.find((a) => a.hero)!;
    if (roam && roam.type === 'roam') expect(Math.hypot(hero.pos[0] - roam.car.at[0], hero.pos[1] - roam.car.at[1])).toBeLessThan(9);
  });
});
