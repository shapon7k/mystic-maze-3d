import { describe, expect, it } from 'vitest';
import { CITIZENS, MAX_CELL, PLACES, HOMES, lifeAt, route, routeLength, walkHours, homePlace, SECONDS_PER_HOUR, WALK_SPEED } from '../src/story/npcLife';

describe('NPC life script', () => {
  it('has 12 citizens with a plan that grows through the day and ends at home', () => {
    expect(CITIZENS.length).toBe(12);
    for (const c of CITIZENS) {
      expect(c.plan.length).toBeGreaterThanOrEqual(2);
      for (let i = 1; i < c.plan.length; i++) expect(c.plan[i].at, c.id).toBeGreaterThan(c.plan[i - 1].at);
      expect(homePlace(c).kind, c.id).toBe('home');
      expect(c.plan[0].at).toBeGreaterThanOrEqual(0);
      expect(c.plan[0].at).toBeLessThan(24);
      expect(c.plan[c.plan.length - 1].at - c.plan[0].at, c.id).toBeLessThan(24);
    }
  });

  it('every place is a street corner inside the wall', () => {
    for (const p of [...Object.values(PLACES), ...Object.values(HOMES)]) {
      expect(Math.abs(p.cell[0]), p.id).toBeLessThanOrEqual(MAX_CELL);
      expect(Math.abs(p.cell[1]), p.id).toBeLessThanOrEqual(MAX_CELL);
      expect(Math.abs(p.x), p.id).toBeLessThan(288);
      expect(Math.abs(p.z), p.id).toBeLessThan(288);
    }
  });

  it('every walk is finished before the next one starts (nobody jumps)', () => {
    for (const c of CITIZENS) {
      const n = c.plan.length;
      for (let i = 0; i < n; i++) {
        const from = c.plan[(i + n - 1) % n].to;
        const len = routeLength(route(from, c.plan[i].to));
        const nextAt = i + 1 === n ? c.plan[0].at + 24 : c.plan[i + 1].at;
        expect(c.plan[i].at + walkHours(len), `${c.id} leg ${i} (${len.toFixed(0)} m)`).toBeLessThanOrEqual(nextAt);
      }
    }
  });

  it('is a pure function of the hour: same hour, same place, and the hour wraps', () => {
    for (const c of CITIZENS) {
      for (const hr of [0, 3.3, 7.6, 12, 18.2, 23.9]) {
        expect(lifeAt(c, hr)).toEqual(lifeAt(c, hr));
        expect(lifeAt(c, hr + 24)).toEqual(lifeAt(c, hr));
      }
    }
  });

  it('walks at a normal pace along the sidewalks and never teleports', () => {
    for (const c of CITIZENS) {
      let prev = lifeAt(c, 0);
      const dtH = 0.02; // 0.75 s
      for (let hr = dtH; hr <= 24; hr += dtH) {
        const l = lifeAt(c, hr);
        const d = Math.hypot(l.x - prev.x, l.z - prev.z);
        expect(d, `${c.id} at ${hr.toFixed(2)}`).toBeLessThanOrEqual(WALK_SPEED * SECONDS_PER_HOUR * dtH * 1.05 + 1e-6);
        // always on a sidewalk line (x or z is 40k +- 6.6)
        const on = (v: number) => Math.abs(Math.abs(((v % 40) + 40) % 40 - 20) - 13.4) < 1e-6 || Math.abs(Math.abs(((v % 40) + 40) % 40 - 20) - 13.4) < 1e-6;
        expect(on(l.x) || on(l.z), `${c.id} at ${hr.toFixed(2)} (${l.x}, ${l.z})`).toBe(true);
        prev = l;
      }
    }
  });

  it('the script reads like a day: indoors at 03:00 except the night guard and the Dogs, at work at noon', () => {
    const at = (id: string, hr: number) => lifeAt(CITIZENS.find((c) => c.id === id)!, hr);
    expect(at('mia', 3).doing).toBe('home');
    expect(at('mia', 12).place.id).toBe('depot');
    expect(at('mia', 12).visible).toBe(true);
    expect(at('rose', 12).place.id).toBe('school');
    expect(at('malik', 12).place.id).toBe('garage');
    expect(at('kite', 12).place.id).toBe('airport');
    expect(at('guard', 23).place.id).toBe('helipad');
    expect(at('guard', 12).doing).toBe('home');
    expect(at('fang', 23).place.id).toBe('corner');
    expect(at('oldman', 12).place.id).toBe('bench');
  });

  it('nobody stands at a workplace or bench at the same instant as they are shown at home', () => {
    for (const c of CITIZENS) {
      for (let hr = 0; hr < 24; hr += 0.5) {
        const l = lifeAt(c, hr);
        expect(l.visible).toBe(l.doing !== 'home');
      }
    }
  });
});

import { buildCity } from '../src/story/CityBuilder';
import { PLACES as P } from '../src/story/npcLife';

describe('the pedestrians of the City follow the script', () => {
  it('at 12:00 Mia stands at the Courier Depot, at 03:00 she is indoors; the same hour always gives the same place', () => {
    const v = buildCity();
    const mia = CITIZENS.findIndex((c) => c.id === 'mia');
    const at = (hour: number) => {
      v.setHour?.(hour);
      v.focus?.(P.depot.x, P.depot.z);
      v.update(100);
      return v.peds!()[mia];
    };
    const noon = at(12);
    expect(noon.live).toBe(true);
    expect(Math.hypot(noon.x - P.depot.x, noon.z - P.depot.z)).toBeLessThan(0.01);
    const again = at(12);
    expect([again.x, again.z]).toEqual([noon.x, noon.z]);
    // (the pedestrian list only marks "live" by alive and on the map: indoors is the life script's `visible`, so look at where she is placed)
    const night = at(3);
    expect(Math.hypot(night.x - HOMES_MIA.x, night.z - HOMES_MIA.z)).toBeLessThan(0.01);
  });

  it('a citizen who is indoors cannot be hit, hailed or counted: he is not live', () => {
    const v = buildCity();
    v.setHour?.(3);
    v.focus?.(0, 0);
    v.update(50);
    const live = v.peds!().filter((p) => p.live).length;
    // at 03:00 only the night guard and the two Dogs are out
    expect(live).toBeLessThanOrEqual(3);
  });
});
const HOMES_MIA = HOMES.mia;
