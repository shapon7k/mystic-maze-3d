import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { airTrafficPose, AIR_LAP } from '../src/story/AirTraffic';
import { PlaneMission, PLANE_RINGS, PLANE_MISSION_DONE } from '../src/story/PlaneMission';
import { CityDirector } from '../src/story/CityDirector';
import { CITY_MISSIONS } from '../src/story/episodeCityFree';
import { getEpisode } from '../src/story/episodes';
import { CITY } from '../src/story/CityBuilder';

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

describe('Mission 4: First Flight', () => {
  it('counts the rings in order, then the landing near the Airport', () => {
    const toasts: string[] = [];
    const m = new PlaneMission(new THREE.Scene(), { toast: (t) => toasts.push(t), sfx: () => {} });
    m.update(0.05, null);
    expect(m.objective()).toBeNull();
    const at = ([x, y, z]: [number, number, number]) => m.update(0.05, { x, y, z });
    at(PLANE_RINGS[1]); // out of order: nothing
    expect(m.next).toBe(0);
    PLANE_RINGS.forEach(at);
    expect(m.next).toBe(PLANE_RINGS.length);
    expect(m.done).toBe(false);
    m.update(0.05, { x: 0, y: 0, z: 262 });
    m.update(0.05, { x: 0, y: 0, z: 262 });
    expect(m.done).toBe(true);
    expect(toasts).toContain(PLANE_MISSION_DONE);
  });

  it('is offered as a mission; boarding the plane starts the first ring', () => {
    expect(CITY_MISSIONS.some((m) => m.id === 'city-m4')).toBe(true);
    let objective = '';
    const dir = new CityDirector(getEpisode('city-m4')!, { aspect: 1.7, callbacks: { onObjective: (t) => (objective = t ?? '') } });
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = dir as any;
      const until = (text: string) => {
        for (let t = 0; t < 40; t += 0.05) {
          dir.update(0.05);
          dir.advance();
          if (dir.controlling && objective.includes(text)) return true;
        }
        return false;
      };
      expect(until('walk to the plane')).toBe(true);
      const hero = d.actors.get('hero');
      hero.x = -8;
      hero.z = 267;
      expect(until('get in the plane')).toBe(true);
      d.village.props.plane.visible = true; // its glTF does not load in tests
      dir.update(0.05);
      dir.interact();
      expect(until('ring 1/')).toBe(true);
    } finally {
      dir.dispose();
    }
  });
});
