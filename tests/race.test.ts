import { describe, expect, it } from 'vitest';
import { DOWNTOWN_CIRCUIT, Race, RaceEvent, RacePath } from '../src/story/race';
import { CITY } from '../src/story/cityConstants';
import { AIRPORT } from '../src/story/AirportBuilder';

const S = CITY.spacing;
const onAvenue = (x: number, z: number) => Math.abs(x - S * Math.round(x / S)) < 1e-6 || Math.abs(z - S * Math.round(z / S)) < 1e-6;

/** A bot that drives the circuit at a constant speed (m/s) on the right-hand lane; returns the events and the final race. */
function drive(speed: number, opts: { maxT?: number; inCar?: (t: number) => boolean; teleport?: (t: number) => [number, number] | null; race?: Race } = {}) {
  const race = opts.race ?? new Race(DOWNTOWN_CIRCUIT);
  const events: { t: number; e: RaceEvent }[] = [];
  const dt = 0.05;
  let s = 0;
  let t = 0;
  let racing = false;
  for (; t < (opts.maxT ?? 400); t += dt) {
    const pose = race.path.pose(s, 2.5);
    const tp = opts.teleport?.(t);
    const hero = tp ? { x: tp[0], z: tp[1] } : { x: pose.x, z: pose.z };
    for (const e of race.update(dt, hero, opts.inCar ? opts.inCar(t) : true)) events.push({ t, e });
    if (race.phase === 'racing') racing = true;
    if (racing) s += speed * dt;
    if (race.phase === 'over' && t > 0) break;
  }
  return { race, events, t };
}

describe('race: the track', () => {
  const path = new RacePath(DOWNTOWN_CIRCUIT.corners);

  it('is a closed 880 m loop that lies on the avenues', () => {
    expect(path.length).toBeCloseTo(880, 6);
    for (let s = 0; s < path.length; s += 2.5) {
      const p = path.point(s);
      expect(onAvenue(p[0], p[1]), `s=${s} at ${p}`).toBe(true);
    }
  });

  it('stays clear of the airport, the walls and the other landmarks', () => {
    for (const [x, z] of DOWNTOWN_CIRCUIT.corners) {
      expect(Math.abs(x)).toBeLessThan(CITY.bounds - 40);
      expect(Math.abs(z)).toBeLessThan(CITY.bounds - 40);
      expect(z).toBeLessThan(AIRPORT.rect[1] - 40);
      expect(Math.hypot(x + 160, z)).toBeGreaterThan(30); // the Courier Depot
    }
  });

  it('has 11 gates 80 m apart; the last one is the start line', () => {
    const r = new Race(DOWNTOWN_CIRCUIT);
    expect(r.gates).toHaveLength(11);
    expect(r.spacing).toBeCloseTo(80, 6);
    const last = r.gates[10];
    expect(last.x).toBeCloseTo(r.start.x, 6);
    expect(last.z).toBeCloseTo(r.start.z, 6);
    for (const g of r.gates) expect(onAvenue(g.x, g.z)).toBe(true);
  });

  it('poses go round the corners in a curve and keep to the right-hand lane', () => {
    for (let s = 0; s < path.length; s += 1) {
      const p = path.pose(s, 2.5);
      expect(path.distanceTo(p.x, p.z)).toBeLessThan(5);
    }
    // the heading changes by less than 25 degrees per metre
    let prev = path.pose(0, 0).h;
    for (let s = 1; s < path.length; s += 1) {
      const h = path.pose(s, 0).h;
      expect(Math.abs(Math.atan2(Math.sin(h - prev), Math.cos(h - prev)))).toBeLessThan((25 * Math.PI) / 180);
      prev = h;
    }
  });
});

describe('race: a whole race', () => {
  it('a fast driver wins: countdown 3-2-1-GO, 22 gates, one lap message, first place pays $500', () => {
    const { events } = drive(21);
    const types = events.map((x) => x.e.type);
    expect(types.filter((x) => x === 'start')).toHaveLength(1);
    expect(events.filter((x) => x.e.type === 'count').map((x) => (x.e as { n: number }).n)).toEqual([3, 2, 1]);
    expect(types.indexOf('go')).toBeGreaterThan(types.indexOf('start'));
    expect(types.filter((x) => x === 'gate')).toHaveLength(22);
    expect(types.filter((x) => x === 'lap')).toHaveLength(1);
    const fin = events.find((x) => x.e.type === 'finish')!.e as Extract<RaceEvent, { type: 'finish' }>;
    expect(fin.place).toBe(1);
    expect(fin.prize).toBe(500);
    expect(fin.time).toBeLessThan(DOWNTOWN_CIRCUIT.timeLimit);
  });

  it('an average driver (15 m/s) finishes in the places and gets a prize or not by the place', () => {
    const { events } = drive(15);
    const fin = events.find((x) => x.e.type === 'finish')!.e as Extract<RaceEvent, { type: 'finish' }>;
    expect(fin.place).toBeGreaterThanOrEqual(1);
    expect(fin.place).toBeLessThanOrEqual(4);
    expect(fin.prize).toBe(DOWNTOWN_CIRCUIT.prizes[fin.place - 1] ?? 0);
  });

  it('a slow driver (9 m/s) is last, gets nothing and may start again', () => {
    const { events, race } = drive(9);
    const fin = events.find((x) => x.e.type === 'finish')!.e as Extract<RaceEvent, { type: 'finish' }>;
    expect(fin.place).toBe(4);
    expect(fin.prize).toBe(0);
    expect(fin.text).toMatch(/Try again/);
    expect(race.phase).toBe('over');
  });

  it('a driver who is too slow runs out of time', () => {
    const { events } = drive(5);
    const f = events.find((x) => x.e.type === 'fail')!.e as Extract<RaceEvent, { type: 'fail' }>;
    expect(f.reason).toBe('time');
  });

  it('standing still on the line never finishes: out of time after the limit', () => {
    const race = new Race(DOWNTOWN_CIRCUIT);
    const hero = { x: race.start.x, z: race.start.z + 2 };
    let fail: RaceEvent | undefined;
    for (let t = 0; t < 300 && !fail; t += 0.1) fail = race.update(0.1, hero, true).find((e) => e.type === 'fail');
    expect(fail).toMatchObject({ type: 'fail', reason: 'time' });
  });

  it('leaving the track for 10 s calls the race off', () => {
    const { events } = drive(16, { teleport: (t) => (t > 10 ? [-250, 250] : null) });
    const f = events.find((x) => x.e.type === 'fail')!;
    expect((f.e as { reason: string }).reason).toBe('left');
    expect(f.t).toBeGreaterThan(19.5);
    expect(f.t).toBeLessThan(25);
  });

  it('getting out of the car for 8 s calls the race off', () => {
    const { events } = drive(16, { inCar: (t) => t < 8 });
    expect((events.find((x) => x.e.type === 'fail')!.e as { reason: string }).reason).toBe('dropped');
  });

  it('being busted calls the race off', () => {
    const race = new Race(DOWNTOWN_CIRCUIT);
    for (let t = 0; t < 6; t += 0.1) race.update(0.1, { x: race.start.x, z: race.start.z + 2 }, true);
    expect(race.phase).toBe('racing');
    expect(race.abort('busted')).toMatchObject([{ type: 'fail', reason: 'busted' }]);
    expect(race.phase).toBe('over');
    expect(race.abort('busted')).toEqual([]);
  });

  it('on foot in the ring only gives the hint, the race does not start', () => {
    const race = new Race(DOWNTOWN_CIRCUIT);
    const ev = race.update(0.1, { x: race.start.x, z: race.start.z }, false);
    expect(ev).toEqual([{ type: 'needcar' }]);
    expect(race.phase).toBe('idle');
    expect(race.update(0.1, { x: race.start.x, z: race.start.z }, false)).toEqual([]); // not again at once
  });

  it('can be started again after it ended, but not at once (6 s)', () => {
    const race = new Race(DOWNTOWN_CIRCUIT);
    const hero = { x: race.start.x, z: race.start.z + 2 };
    for (let t = 0; t < 6; t += 0.1) race.update(0.1, hero, true);
    race.abort('left');
    let restartAfter = -1;
    for (let t = 0; t < 12 && restartAfter < 0; t += 0.1) {
      race.update(0.1, hero, true);
      if (race.phase === 'countdown') restartAfter = t;
    }
    expect(restartAfter).toBeGreaterThan(5);
    expect(restartAfter).toBeLessThan(7);
  });
});

describe('race: the rival cars', () => {
  it('drive the whole race alone in a sensible time (a lap of 55 to 100 s), the faster car first, and stay on the avenues', () => {
    const race = new Race(DOWNTOWN_CIRCUIT);
    const hero = { x: race.start.x, z: race.start.z + 2 };
    let lap1: number[] = [];
    for (let t = 0; t < 400 && race.phase !== 'over'; t += 0.05) {
      race.update(0.05, hero, true);
      if (race.phase === 'racing') {
        if (lap1.length === 0) lap1 = race.rivals.map(() => 0);
        race.rivals.forEach((r, i) => {
          if (!lap1[i] && r.s >= race.path.length) lap1[i] = race.time;
        });
        for (const p of race.rivalPoses()) expect(race.path.distanceTo(p.x, p.z)).toBeLessThan(4);
        if (race.rivals.every((r) => r.finished !== null)) break;
      }
    }
    for (const l of lap1) {
      expect(l).toBeGreaterThan(55);
      expect(l).toBeLessThan(100);
    }
    expect(lap1[0]).toBeLessThan(lap1[2]);
    for (const r of race.rivals) expect(r.finished).not.toBeNull();
  });

  it('the live place counts the rivals that are ahead', () => {
    const race = new Race(DOWNTOWN_CIRCUIT);
    const hero = { x: race.start.x, z: race.start.z + 2 };
    for (let t = 0; t < 9; t += 0.05) race.update(0.05, hero, true);
    expect(race.phase).toBe('racing');
    expect(race.place()).toBe(4); // standing still: the three rivals are ahead
  });
});
