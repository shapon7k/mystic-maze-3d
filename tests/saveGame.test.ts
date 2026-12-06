import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CityDirector } from '../src/story/CityDirector';
import { cityRoamEpisode } from '../src/story/episodeCityFree';
import { clearSave, loadSave, resumeEpisode, SAVE_KEY, validateSave, writeSave, SavedGame } from '../src/game/saveGame';

/** A tiny localStorage (the tests run without a browser). */
function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}

const GAME: SavedGame = { v: 1, savedAt: 1700000000000, x: 0, z: 0, yaw: 1.2, hour: 15.5, cash: 340, stars: 2, car: null };

describe('Game mode: the save', () => {
  let ls: ReturnType<typeof fakeStorage>;
  beforeEach(() => {
    ls = fakeStorage();
    vi.stubGlobal('localStorage', ls);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('there is no save at first; a written save is read back exactly; clear deletes it', () => {
    expect(loadSave()).toBeNull();
    writeSave(GAME);
    expect(ls.data.has(SAVE_KEY)).toBe(true);
    expect(loadSave()).toEqual(GAME);
    clearSave();
    expect(loadSave()).toBeNull();
  });

  it('damaged or foreign data is ignored, never crashes', () => {
    ls.setItem(SAVE_KEY, '{not json');
    expect(loadSave()).toBeNull();
    ls.setItem(SAVE_KEY, JSON.stringify({ ...GAME, v: 2 }));
    expect(loadSave()).toBeNull();
    ls.setItem(SAVE_KEY, JSON.stringify({ ...GAME, x: 'left' }));
    expect(loadSave()).toBeNull();
    ls.setItem(SAVE_KEY, JSON.stringify({ ...GAME, x: 5000 })); // outside the map
    expect(loadSave()).toBeNull();
    ls.setItem(SAVE_KEY, JSON.stringify({ ...GAME, z: Number.NaN }));
    expect(loadSave()).toBeNull();
    expect(validateSave(null)).toBeNull();
    expect(validateSave('x')).toBeNull();
  });

  it('repairs small damage: a bad hour, negative cash or too many stars do not lose the position', () => {
    const s = validateSave({ ...GAME, hour: 99, cash: -50, stars: 9, car: { x: 'a', z: 1, h: 0 } })!;
    expect(s.x).toBe(0);
    expect(s.hour).toBeNull();
    expect(s.cash).toBe(0);
    expect(s.stars).toBe(5);
    expect(s.car).toBeNull();
  });

  it('works without any storage (blocked / private mode): no save, no crash', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(loadSave()).toBeNull();
    expect(() => writeSave(GAME)).not.toThrow();
    expect(() => clearSave()).not.toThrow();
  });

  it('Continue starts a free-roam city episode at the saved spot and the saved time of day', () => {
    const ep = resumeEpisode({ ...GAME, x: -40, z: 123, hour: 21 });
    expect(ep.id).toBe(cityRoamEpisode().id);
    expect(ep.scene).toBe('city');
    expect(ep.startHour).toBe(21);
    expect(ep.actors.find((a) => a.hero)!.pos).toEqual([-40, 123]);
    // no clock saved: the default time of day of the city
    expect(resumeEpisode({ ...GAME, hour: null }).startHour).toBe(cityRoamEpisode().startHour);
  });
});

describe('Game mode: the director keeps and restores the game', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const callbacks = { onObjective: () => {}, onToast: () => {}, onControl: () => {}, onMap: () => {}, onRoam: () => {} };
  const make = (game: SavedGame) => new CityDirector(resumeEpisode(game), { aspect: 1.7, callbacks });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const inner = (d: CityDirector) => d as any;
  /** Runs the cut-scene part until the player is in control of free roam (the world exists then). */
  const untilFreeRoam = (d: CityDirector) => {
    for (let t = 0; t < 60 && !(d.controlling && inner(d).world); t += 0.033) {
      d.update(0.033);
      d.advance();
    }
    return d.controlling && !!inner(d).world;
  };

  it('nothing is saved during a cut-scene', () => {
    const d = make(GAME);
    expect(d.captureSave()).toBeNull();
    d.dispose();
  });

  it('puts back cash, wanted stars, the camera heading and the player\'s own car, and captures them again', () => {
    const saved: SavedGame = { ...GAME, x: 0, z: 0, yaw: 2.2, cash: 777, stars: 3, car: { x: 4, z: -3, h: 0.5 } };
    const d = make(saved);
    d.queueSave(saved);
    expect(untilFreeRoam(d)).toBe(true);
    for (let t = 0; t < 1; t += 0.033) d.update(0.033);
    expect(inner(d).world.cash).toBe(777);
    expect(inner(d).world.stars).toBe(3);
    const own = inner(d).village.props.garageCar;
    expect(own.position.x).toBeCloseTo(4, 3);
    expect(own.position.z).toBeCloseTo(-3, 3);
    expect(inner(d).parkedCars.length).toBe(1);
    const again = d.captureSave()!;
    expect(again).toBeTruthy();
    expect(again.cash).toBe(777);
    expect(again.stars).toBe(3);
    expect(again.car).not.toBeNull();
    expect(again.car!.x).toBeCloseTo(4, 3);
    expect(Math.abs(again.x)).toBeLessThan(5); // the hero stood at (0, 0) (he may be pushed out of a collider)
    expect(Math.abs(again.z)).toBeLessThan(5);
    expect(again.hour === null || (again.hour >= 0 && again.hour <= 24)).toBe(true);
    d.dispose();
  });

  it('a save without a car leaves the garage car where it is', () => {
    const d = make(GAME);
    d.queueSave(GAME);
    expect(untilFreeRoam(d)).toBe(true);
    for (let t = 0; t < 1; t += 0.033) d.update(0.033);
    expect(inner(d).parkedCars.length).toBe(0);
    expect(d.captureSave()!.car).toBeNull();
    d.dispose();
  });
});
