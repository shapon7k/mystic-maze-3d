import { describe, it, expect } from 'vitest';
import { StoryDirector, MapUi } from '../src/story/StoryDirector';
import { getEpisode } from '../src/story/episodes';
import { cityRoamEpisode } from '../src/story/episodeCityFree';
import { ISLAND_CAR } from '../src/story/islandPlan';
import { SCHOOL } from '../src/story/SchoolBuilder';
import { GARAGE } from '../src/story/garageLayout';
import type { CombatUi } from '../src/story/Combat';
import type { Episode } from '../src/story/types';

/**
 * Runs a City episode headless (no renderer): the same director the game uses, driven by a tiny script.
 * City GAME MODE (`city-free`): no story, free roam from the start.
 */
function setup(ep: Episode = getEpisode('city-free')!) {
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

describe('City game mode', () => {
  it('the City starts in free roam at once: no cut-scene, no mission', () => {
    const { st, untilObjective, tick } = setup(getEpisode('city-free')!);
    expect(untilObjective('Free roam')).toBe(true);
    expect(st.objective ?? '').not.toContain('Mission');
    tick(0.3);
    expect(st.roam).toBeTruthy();
  });

  it('a game that starts at a place (Continue) puts the hero there and goes straight to free roam', () => {
    const { hero, st, untilObjective } = setup(cityRoamEpisode([30, -5]));
    expect(Math.hypot(hero().x - 30, hero().z + 5)).toBeLessThan(0.01);
    expect(untilObjective('Free roam')).toBe(true);
    expect(st.objective ?? '').not.toContain('Mission');
  });

  it('marks the School and the four places (Hospital, Police Station, Clothing Store, Safe House) on the minimap while the player walks', () => {
    const { st, untilObjective } = setup();
    expect(untilObjective('Free roam')).toBe(true);
    const m = st.map!;
    expect(m).toBeTruthy();
    expect(m.inCar).toBe(false);
    const labels = m.landmarks.map((l) => l.label);
    for (const n of ['School', 'Helipad', 'Downtown Circuit', 'Hospital', 'Police Station', 'Clothing Store', 'Safe House']) expect(labels, n).toContain(n);
    const school = m.landmarks.find((l) => l.id === 'school')!;
    expect(school).toBeTruthy();
  });

  it('JUMP leaps about a metre and lands again; it does nothing while a cut-scene plays', () => {
    const { sd, hero, tick, untilObjective } = setup();
    sd.jump(); // cut-scene: ignored
    tick(0.5);
    expect(hero().y).toBe(0);
    expect(untilObjective('Free roam')).toBe(true);
    sd.jump();
    let peak = 0;
    tick(1.2, () => (peak = Math.max(peak, hero().y)));
    expect(peak).toBeGreaterThan(0.9);
    expect(peak).toBeLessThan(1.4);
    expect(hero().y).toBe(0);
  });

  it('climbs onto a school desk by jumping, but cannot walk through it', () => {
    const { sd, d, hero, tick, untilObjective } = setup();
    expect(untilObjective('Free roam')).toBe(true);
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

  it('free roam: the blue car by the start can be entered, driven and left again', () => {
    const { sd, st, hero, tick, untilObjective } = setup(getEpisode('city-free')!);
    expect(untilObjective('Free roam')).toBe(true);
    hero().x = ISLAND_CAR.at[0];
    hero().z = ISLAND_CAR.at[1] + 3;
    tick(0.3);
    sd.interact();
    tick(0.3);
    expect(st.roam?.inCar).toBe(true);
    sd.setMove(0, 1);
    tick(2);
    sd.setMove(0, 0);
    tick(1.5);
    sd.interact();
    tick(0.5);
    expect(st.roam?.inCar).toBe(false);
  });
});
