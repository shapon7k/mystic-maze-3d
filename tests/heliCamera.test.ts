import { describe, it, expect } from 'vitest';
import { CityDirector } from '../src/story/CityDirector';
import { cityRoamEpisode } from '../src/story/episodeCityFree';

describe('City: helicopter camera', () => {
  it('keeps its distance from the helicopter, even with a building right behind', () => {
    const dir = new CityDirector(cityRoamEpisode([143, -20]), { aspect: 1.7 });
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = dir as any;
      const tick = (seconds: number) => {
        for (let t = 0; t < seconds; t += 0.05) dir.update(0.05);
      };
      tick(0.2); // free roam begins
      const heli = d.village.props.heli;
      heli.visible = true; // its glTF does not load in tests
      dir.interact();
      tick(0.2);
      expect(d.driving).toBe(true);
      dir.setLift(1);
      tick(1);
      dir.setLift(0);
      tick(2);
      expect(dir.camera.position.distanceTo(heli.position)).toBeGreaterThan(12);
      const { x, z } = heli.position;
      const sx = Math.sin(d.yaw);
      const sz = Math.cos(d.yaw);
      d.village.colliders.push({ minX: x + sx * 8 - 4, maxX: x + sx * 8 + 4, minZ: z + sz * 8 - 4, maxZ: z + sz * 8 + 4 });
      tick(2);
      expect(dir.camera.position.distanceTo(heli.position)).toBeGreaterThan(12);
      expect(dir.camera.position.y - heli.position.y).toBeGreaterThan(10); // it went up instead of coming closer
    } finally {
      dir.dispose();
    }
  });
});
