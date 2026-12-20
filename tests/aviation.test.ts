import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { airTrafficPose, AIR_LAP } from '../src/story/AirTraffic';
import { CityDirector } from '../src/story/CityDirector';
import { getEpisode } from '../src/story/episodes';
import { CITY } from '../src/story/cityConstants';

describe('Airport: AI planes', () => {
  it('roll on the ground, climb high over the city and stay inside the map', () => {
    let top = 0;
    let ground = 0;
    for (let t = 0; t < AIR_LAP; t += 0.25) {
      const p = airTrafficPose(t);
      expect(Math.abs(p.x)).toBeLessThan(CITY.bounds);
      expect(Math.abs(p.z)).toBeLessThan(CITY.bounds);
      expect(p.y).toBeGreaterThanOrEqual(0);
      top = Math.max(top, p.y);
      if (p.y < 0.5) ground++;
    }
    expect(top).toBeGreaterThan(55);
    expect(ground).toBeGreaterThan(8); // some seconds on the runway
  });
});
