import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOUNDS, CITY_SOUNDS, CITY_SOUND_FILES, type CitySoundName } from '../src/game/Sounds';
import { CITY_EXTRA_EPISODES, CITY_SFX } from '../src/story/episodeCityFree';
import { EPISODES } from '../src/story/episodes';
import { AudioManager } from '../src/game/AudioManager';
import type { Beat, Episode } from '../src/story/types';

/** The City sound registry (src/game/Sounds.ts) against the folder src/assets/sounds/city/ and the City episodes that play the sounds. */
const cityDir = fileURLToPath(new URL('../src/assets/sounds/city/', import.meta.url));
const names = Object.keys(CITY_SOUNDS) as CitySoundName[];
const allEpisodes: Episode[] = [...EPISODES, ...CITY_EXTRA_EPISODES];
const sfxNames = (ep: Episode) => ep.beats.filter((b): b is Extract<Beat, { type: 'sfx' }> => b.type === 'sfx').map((b) => b.name);

describe('City sounds: the registry', () => {
  it('registers every file of the city folder', () => {
    const files = readdirSync(cityDir).filter((f) => /\.(mp3|wav|ogg)$/i.test(f));
    expect(files.length).toBeGreaterThan(0);
    const registered = new Set(Object.values(CITY_SOUND_FILES));
    for (const f of files) expect(registered.has(f), `${f} is in the city folder but not registered in Sounds.ts`).toBe(true);
  });

  it('every registered City sound has its file in the city folder', () => {
    const files = new Set(readdirSync(cityDir));
    for (const n of names) expect(files.has(CITY_SOUND_FILES[n]), `${n}: ${CITY_SOUND_FILES[n]} is missing`).toBe(true);
  });

  it('every City sound has a name, a file name and a URL, and is part of SOUNDS (so playSfx can play it)', () => {
    expect(names.length).toBe(Object.keys(CITY_SOUND_FILES).length);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) {
      expect(typeof CITY_SOUNDS[n], n).toBe('string');
      expect(CITY_SOUNDS[n].length, n).toBeGreaterThan(0);
      expect(n in SOUNDS, n).toBe(true);
      expect(SOUNDS[n], n).toBe(CITY_SOUNDS[n]);
    }
  });

  it('has the sounds the City needs: car door, engine, fight, mission complete', () => {
    for (const n of ['car-door', 'car-engine-start', 'car-engine-speeding', 'fight', 'mission-complete'] as const) expect(n in CITY_SOUNDS, n).toBe(true);
  });

  it('every registered sound is a real file url (no leftover imports of removed sounds)', () => {
    for (const [name, url] of Object.entries(SOUNDS)) {
      expect(typeof url, name).toBe('string');
      expect((url as string).length, name).toBeGreaterThan(0);
    }
  });
});

describe('City sounds: the episodes', () => {
  it('every sound or music a City episode plays is registered', () => {
    for (const ep of allEpisodes) {
      for (const n of sfxNames(ep)) expect(n in SOUNDS, `${ep.id}: sfx "${n}"`).toBe(true);
      for (const b of ep.beats) if (b.type === 'music' && b.name) expect(b.name in SOUNDS, `${ep.id}: music "${b.name}"`).toBe(true);
    }
  });

  it('CITY_SFX names are City sounds', () => {
    for (const n of Object.values(CITY_SFX)) expect(n in CITY_SOUNDS, n).toBe(true);
  });

  it('Mission 1: the car door and the engine play before the drive, the door again after it, and mission-complete ends it', () => {
    const ep = CITY_EXTRA_EPISODES.find((e) => e.id === 'city-m1')!;
    const at = (pred: (b: Beat) => boolean) => ep.beats.findIndex(pred);
    const drive = at((b) => b.type === 'drive');
    const sfxAt = (name: string, from = 0) => ep.beats.findIndex((b, i) => i >= from && b.type === 'sfx' && b.name === name);
    const door = sfxAt(CITY_SFX.carDoor);
    const engine = sfxAt(CITY_SFX.engine);
    expect(door).toBeGreaterThanOrEqual(0);
    expect(engine).toBeGreaterThan(door);
    expect(engine).toBeLessThan(drive);
    expect(sfxAt(CITY_SFX.carDoor, drive)).toBeGreaterThan(drive); // stepping out at the school gate
    expect(sfxAt(CITY_SFX.missionComplete, drive)).toBeGreaterThan(drive);
  });

  it('Mission 3: the street fight sound plays right before the battle', () => {
    const ep = CITY_EXTRA_EPISODES.find((e) => e.id === 'city-m3')!;
    const battle = ep.beats.findIndex((b) => b.type === 'battle');
    expect(battle).toBeGreaterThan(0);
    const b = ep.beats[battle - 1];
    expect(b.type === 'sfx' && b.name).toBe(CITY_SFX.fight);
  });

  it('every mission ends with the mission-complete sound before free roam', () => {
    for (const id of ['city-m1', 'city-m2', 'city-m3']) {
      const ep = CITY_EXTRA_EPISODES.find((e) => e.id === id)!;
      const roam = ep.beats.findIndex((b) => b.type === 'roam');
      const done = ep.beats.findIndex((b) => b.type === 'sfx' && b.name === CITY_SFX.missionComplete);
      expect(done, id).toBeGreaterThanOrEqual(0);
      expect(done, id).toBeLessThan(roam);
    }
  });

  it('the old Unlocked_achievement sound is no longer the mission-complete sound', () => {
    for (const id of ['city-m1', 'city-m2', 'city-m3']) expect(sfxNames(CITY_EXTRA_EPISODES.find((e) => e.id === id)!)).not.toContain('Unlocked_achievement');
  });
});

/** The code that asks for sounds: every name must be registered (a name that is not registered is silent, which is how the car doors went quiet). */
describe('City sounds: the code', () => {
  const srcDir = fileURLToPath(new URL('../src/', import.meta.url));
  const read = (rel: string) => readFileSync(srcDir + rel, 'utf8');
  // old Minecraft sounds that are gone from the repo; the code still asks for them and they stay silent (the cheat blocks, the bow)
  const KNOWN_SILENT = new Set(['bell', 'fire-ball']);
  const files = ['story/StoryDirector.ts', 'story/OpenWorld.ts', 'story/CityBuilder.ts', 'story/PlaneMission.ts', 'story/CityDirector.ts'];

  it('every sound the code plays is registered (or is one of the known silent Minecraft leftovers)', () => {
    for (const f of files) {
      const src = read(f);
      for (const m of src.matchAll(/(?:onSfx\??\.|sfx\??\.?)\(\s*'([^']+)'/g)) {
        expect(m[1] in SOUNDS || KNOWN_SILENT.has(m[1]), `${f}: "${m[1]}" is not registered in Sounds.ts`).toBe(true);
      }
    }
  });

  it('getting into and out of the car no longer asks for the removed door-open / door-close sounds', () => {
    const src = read('story/StoryDirector.ts');
    expect(src).not.toMatch(/'door-close'|'door-open'/);
    expect(src).toContain("door: 'car-door'");
    expect(src).toContain("start: 'car-engine-start'");
    expect(src).toContain('onEngine');
  });

  it('the engine loop uses the car-engine-speeding sound and the app wires it', () => {
    expect(read('game/AudioManager.ts')).toContain("'car-engine-speeding'");
    expect(read('App.tsx')).toContain('setEngine');
  });

  it('the engine can be switched on and off without an audio device', () => {
    const a = new AudioManager();
    expect(() => {
      a.setEngine(0);
      a.setEngine(0.7);
      a.setEngine(null);
      a.dispose();
    }).not.toThrow();
  });
});
