import { describe, it, expect } from 'vitest';
import { StoryDirector, MapUi } from '../src/story/StoryDirector';
import { EPISODES, getEpisode } from '../src/story/episodes';
import { CITY_EXTRA_EPISODES, CITY_MISSIONS, cityRoamEpisode } from '../src/story/episodeCityFree';
import { buildCity, PLANE } from '../src/story/CityBuilder';
import { SCHOOL } from '../src/story/SchoolBuilder';
import { GARAGE } from '../src/story/garageLayout';
import type { CombatUi } from '../src/story/Combat';
import type { Episode } from '../src/story/types';

/**
 * Runs a City episode headless (no renderer): the same director the game uses, driven by a tiny script.
 * The City starts in free roam (`city-free`); every mission is its own episode (city-m1..m3) that ends in free roam.
 */
function setup(ep: Episode = getEpisode('city-m1')!) {
  const log: string[] = [];
  const st = { ctrl: false, map: null as MapUi | null, combat: null as CombatUi | null, roam: null as { inCar: boolean; canEnter: boolean } | null, objective: '' as string | null };
  const sd = new StoryDirector(ep, {
    aspect: 1.7,
    callbacks: {
      onControl: (c) => { st.ctrl = c; },
      onObjective: (t) => { st.objective = t; },
      onToast: (t) => log.push(t),
      onMap: (m) => { st.map = m; },
      onCombat: (c) => { st.combat = c; },
      onRoam: (r) => { st.roam = r; },
    },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = sd as any;
  const hero = () => d.actors.get('hero') as { x: number; z: number; y: number };
  const tick = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds; t += 0.033) {
      sd.update(0.033);
      sd.advance();
      each?.();
    }
  };
  /** Runs until the player is handed control with an objective containing `text`. */
  const untilObjective = (text: string, max = 90) => {
    for (let t = 0; t < max; t += 0.033) {
      sd.update(0.033);
      sd.advance();
      if (st.ctrl && st.objective?.includes(text)) return true;
    }
    return false;
  };
  return { sd, d, st, log, hero, tick, untilObjective, ep };
}

describe('City Missions', () => {
  it('the City starts in free roam: no mission is forced, missions are optional', () => {
    const { st, untilObjective, tick } = setup(getEpisode('city-free')!);
    expect(untilObjective('Free roam')).toBe(true);
    expect(st.objective ?? '').not.toContain('Mission');
    tick(0.3);
    expect(st.roam).toBeTruthy();
  });

  it('the propeller plane: taxi, it only climbs above take-off speed, stalls when too slow, LAND glides it down, the engine stops before getting out', () => {
    const { sd, d, st, log, hero, tick, untilObjective } = setup(getEpisode('city-free')!);
    expect(untilObjective('Free roam')).toBe(true);
    const plane = d.village.props.plane;
    plane.visible = true; // (its glTF does not load in tests)
    hero().x = plane.position.x + 3;
    hero().z = plane.position.z + 6;
    tick(0.3);
    sd.interact();
    tick(0.2);
    expect(st.roam?.inCar).toBe(true);
    expect(st.map?.air).toBe(true);
    // too slow: UP does nothing
    sd.setLift(1);
    tick(1);
    expect(plane.position.y).toBe(0);
    expect(log.some((t) => t.includes('Too slow to take off'))).toBe(true);
    sd.setLift(0);
    // full throttle along the runway (nose +X): it builds up speed on the ground, then UP lifts it off
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    // a small pilot: stay on the runway line and keep the nose along +X
    const fly = (sec: number) => tick(sec, () => {
      const want = -Math.PI / 2 + clamp((plane.position.z - PLANE.at[1]) * 0.15, -0.5, 0.5);
      sd.setMove(clamp((plane.rotation.y - want) * 2, -1, 1), 1);
    });
    fly(2.4);
    expect(Math.abs(plane.position.z - PLANE.at[1])).toBeLessThan(1.5);
    expect(plane.position.x).toBeGreaterThan(PLANE.at[0] + 25);
    expect(plane.position.y).toBe(0);
    sd.setLift(1);
    fly(1.5);
    expect(plane.position.y).toBeGreaterThan(8);
    sd.setLift(0);
    const level = plane.position.y;
    fly(1);
    expect(plane.position.y).toBeCloseTo(level, 1); // it holds its height while it is fast enough
    // it cannot hover: the speed never drops below the stall speed in the air
    sd.setMove(0, -1);
    tick(4);
    expect(plane.position.y).toBeCloseTo(level, 0);
    sd.interact(); // too high to get out
    tick(0.2);
    expect(st.roam?.inCar).toBe(true);
    // LAND: it glides down, rolls out and stops
    sd.setMove(0, 0);
    sd.landHelicopter();
    tick(14);
    expect(plane.position.y).toBeLessThan(0.05);
    tick(6);
    sd.interact();
    tick(0.5);
    expect(st.roam?.inCar).toBe(false);
  });

  it('missions are separate episodes found by getEpisode, not listed in the menu', () => {
    for (const m of CITY_MISSIONS) {
      expect(getEpisode(m.id), m.id).toBeTruthy();
      expect(EPISODES.some((e) => e.id === m.id)).toBe(false);
    }
    expect(getEpisode('city-roam')).toBeTruthy();
    expect(CITY_EXTRA_EPISODES.length).toBe(CITY_MISSIONS.length + 1);
  });

  it('"Close mission" free-roam episode starts where the hero stood and goes straight to free roam', () => {
    const { hero, st, untilObjective } = setup(cityRoamEpisode([30, -5]));
    expect(Math.hypot(hero().x - 30, hero().z + 5)).toBeLessThan(0.01);
    expect(untilObjective('Free roam')).toBe(true);
    expect(st.objective ?? '').not.toContain('Mission');
  });

  it('marks the School and the Car Garage on the minimap while the player walks', () => {
    const { st, untilObjective } = setup();
    expect(untilObjective('Mission 1: walk to the blue car')).toBe(true);
    const m = st.map!;
    expect(m).toBeTruthy();
    expect(m.inCar).toBe(false);
    expect(m.landmarks.map((l) => l.label)).toEqual(['School', 'Car Garage', 'Helipad', 'Plane']);
    const school = m.landmarks.find((l) => l.id === 'school')!;
    expect(school.x).toBeGreaterThan(SCHOOL.x0);
    expect(school.x).toBeLessThan(SCHOOL.x1);
    expect(school.z).toBeGreaterThan(SCHOOL.z0);
    expect(school.z).toBeLessThan(SCHOOL.z1);
    expect(m.goals.some((g) => g.current)).toBe(true); // the walk-to-the-car target is marked too
  });

  it('JUMP leaps about a metre and lands again; it does nothing while a cut-scene plays', () => {
    const { sd, hero, tick, untilObjective } = setup();
    sd.jump(); // cut-scene: ignored
    tick(0.5);
    expect(hero().y).toBe(0);
    expect(untilObjective('Mission 1')).toBe(true);
    sd.jump();
    let peak = 0;
    tick(1.2, () => (peak = Math.max(peak, hero().y)));
    expect(peak).toBeGreaterThan(0.9);
    expect(peak).toBeLessThan(1.4);
    expect(hero().y).toBe(0);
  });

  it('climbs onto a school desk by jumping, but cannot walk through it', () => {
    const { sd, d, hero, tick, untilObjective } = setup();
    expect(untilObjective('Mission 1')).toBe(true);
    // stand in the aisle of Class 1 (x 13.55) between the desk rows; the desk on the west side spans x 11.4..13.0, z 25.35..26.7
    // (the city is streamed around the hero, so let the chunk with the School build first)
    const h = hero();
    h.x = 13.55;
    h.z = 26;
    tick(0.5);
    d.yaw = 0; // forward = -z, right = +x
    sd.setMove(-1, 0); // west, into the desk
    tick(1.5);
    expect(h.x).toBeGreaterThan(13.0); // blocked: walking does not get through a desk
    expect(h.y).toBe(0);
    sd.jump();
    sd.setMove(-1, 0);
    tick(0.3); // over the desk (the hero is high enough to pass over it) ...
    sd.setMove(0, 0);
    tick(1.2); // ... and lands on its top
    expect(h.x).toBeLessThan(13.0);
    expect(h.x).toBeGreaterThan(11.4); // above the desk, not beyond it
    expect(h.y).toBeGreaterThan(0.55); // standing on the 0.78 m desk (the floor is 0.14 m up)
    expect(h.y).toBeLessThan(0.8);
  });

  it('Mission 1 (city-m1): walk to the car, drive to the school gate, then free roam with the car and the helicopter', () => {
    const { sd, d, st, log, hero, tick, untilObjective } = setup(getEpisode('city-m1')!);
    // walk to the car, then drive to the school gate (a tiny auto-pilot follows the roads from the corner garage)
    expect(untilObjective('Mission 1: walk to the blue car')).toBe(true);
    hero().x = GARAGE.atCar[0];
    hero().z = GARAGE.atCar[1];
    expect(untilObjective('Mission 1: drive to the School', 5)).toBe(true);
    tick(0.3);
    const route: [number, number][] = [[-260, -240], [0, -240], [0, 0]];
    for (let t = 0; t < 240 && !log.includes('Mission 1 complete! Free roam'); t += 0.033) {
      sd.update(0.033);
      const m = st.map;
      const cur = m?.goals.find((g) => g.current && !g.done);
      if (m && cur && m.inCar) {
        if (route.length && Math.hypot(route[0][0] - m.x, route[0][1] - m.z) < 4) route.shift();
        const [tx, tz] = route[0] ?? [cur.x, cur.z];
        const want = Math.atan2(-(tx - m.x), -(tz - m.z));
        const diff = Math.atan2(Math.sin(want - m.heading), Math.cos(want - m.heading));
        sd.setMove(Math.max(-1, Math.min(1, -diff * 2)), m.speed < 7 ? 1 : 0);
      }
    }
    sd.setMove(0, 0);
    expect(log).toContain('Mission 1 complete! Free roam');

    // the mission ends in free roam, and the car parked at the school gate can be entered again
    expect(untilObjective('Free roam')).toBe(true);
    tick(0.3);
    expect(st.roam).toBeTruthy();

    // the helicopter (its glTF does not load in tests, so show the stand-in).
    // The height is NOT tied to the joystick: the UP button climbs, with no button it hovers, LAND settles it on the ground.
    const heli = d.village.props.heli;
    heli.visible = true;
    hero().x = heli.position.x + 3;
    hero().z = heli.position.z;
    tick(0.3);
    sd.interact();
    tick(0.2);
    expect(st.roam?.inCar).toBe(true);
    sd.setLift(1); // UP (9 m/s)
    tick(2);
    sd.setLift(0); // hover
    tick(0.3);
    expect(heli.position.y).toBeGreaterThan(8);
    const hover = heli.position.y;
    tick(1);
    expect(heli.position.y).toBeCloseTo(hover, 1); // with no button it keeps its height
    sd.interact(); // too high to get out
    tick(0.2);
    expect(st.roam?.inCar).toBe(true);
    sd.landHelicopter(); // LAND (7 m/s): it settles on the ground by itself
    tick(8);
    expect(heli.position.y).toBeLessThan(1.5);
    sd.interact();
    tick(0.5);
    expect(st.roam?.inCar).toBe(false);
  });

  it('Mission 2 (city-m2): Class 1, the talk, then the Library and the Computer Lab, then free roam', () => {
    const { st, log, hero, tick, untilObjective } = setup(getEpisode('city-m2')!);
    expect(untilObjective('Mission 2: walk into the School')).toBe(true);
    hero().x = 13.55;
    hero().z = 23;
    expect(untilObjective('Mission 2: tour the School')).toBe(true);
    hero().x = 20;
    hero().z = 23.5;
    tick(0.5);
    hero().x = 26.7;
    hero().z = 23;
    tick(1);
    expect(log).toContain('Mission 2 complete! Free roam');
    expect(untilObjective('Free roam')).toBe(true);
    tick(0.3);
    expect(st.roam).toBeTruthy();
  });

  it('Mission 3 (city-m3): sword, the gate, two zombies (ATTACK and DODGE live in the fight), then free roam', () => {
    const { sd, d, st, log, hero, tick, untilObjective } = setup(getEpisode('city-m3')!);
    expect(untilObjective('Mission 3: run to the School gate')).toBe(true);
    expect(log).toContain('Diamond Sword');
    hero().x = 20;
    hero().z = 10;
    for (let t = 0; t < 30 && !st.combat; t += 0.033) {
      sd.update(0.033);
      sd.advance();
    }
    expect(st.combat).toBeTruthy();
    for (let t = 0; t < 90 && !log.includes('Mission 3 complete: the street is safe! Free roam'); t += 0.033) {
      sd.update(0.033);
      sd.advance();
      const near = ['thug1', 'thug2'].map((id) => d.actors.get(id)).filter((a: { fall: number }) => a.fall < 1).sort((a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - hero().x, a.z - hero().z) - Math.hypot(b.x - hero().x, b.z - hero().z))[0];
      if (near) {
        d.yaw = Math.atan2(-(near.x - hero().x), -(near.z - hero().z));
        sd.setMove(0, Math.hypot(near.x - hero().x, near.z - hero().z) > 1.4 ? 1 : 0);
        sd.attack();
      }
    }
    sd.setMove(0, 0);
    expect(log).toContain('Mission 3 complete: the street is safe! Free roam');
    expect(untilObjective('Free roam')).toBe(true);
    tick(0.3);
    expect(st.roam).toBeTruthy();
  });

  it('every mission target is on the map and on open ground', () => {
    const city = buildCity();
    const spots: [number, number][] = [];
    for (const ep of CITY_EXTRA_EPISODES) {
      for (const b of ep.beats) {
        if (b.type === 'control') spots.push(b.target);
        if (b.type === 'drive' || b.type === 'explore') b.goals.forEach((g) => spots.push(g.at));
      }
    }
    expect(spots.length).toBeGreaterThanOrEqual(6);
    for (const [x, z] of spots) {
      expect(Math.abs(x)).toBeLessThan(city.bounds);
      expect(Math.abs(z)).toBeLessThan(city.bounds);
      for (let n = 0; n < 60; n++) city.focus!(x, z);
      const blocked = city.colliders.some((c) => x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4 && c.top === undefined);
      expect(blocked, `${x},${z}`).toBe(false);
    }
  });
});
