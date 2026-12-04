import { describe, it, expect } from 'vitest';
import { CityDirector } from '../src/story/CityDirector';
import { cityRoamEpisode } from '../src/story/episodeCityFree';
import { getHeroModel, saveHeroModel, HERO_MODELS, nextHeroModel } from '../src/story/heroChoice';

describe('Character switch (Jay / Lena)', () => {
  it('swaps the hero body in place and back, keeping position and facing', () => {
    const dir = new CityDirector(cityRoamEpisode([143, -20]), { aspect: 1.7 });
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = dir as any;
      for (let t = 0; t < 0.5; t += 0.05) dir.update(0.05);
      const hero = d.actors.get('hero');
      expect(dir.heroModel()).toBe('male');
      const oldRoot = hero.ch.root;
      const pos = oldRoot.position.clone();
      const yaw = oldRoot.rotation.y;
      dir.setHeroModel('female');
      expect(dir.heroModel()).toBe('female');
      expect(hero.kind).toBe(HERO_MODELS.female.kind);
      expect(hero.name).toBe('Lena');
      expect(hero.ch.root).not.toBe(oldRoot);
      expect(hero.ch.root.parent).toBe(d.scene);
      expect(oldRoot.parent).toBeNull();
      expect(hero.ch.root.position.distanceTo(pos)).toBeLessThan(1e-6);
      expect(hero.ch.root.rotation.y).toBeCloseTo(yaw, 6);
      for (let t = 0; t < 0.5; t += 0.05) dir.update(0.05); // keeps running with the new body
      dir.setHeroModel('bikini'); // Lena in her beach outfit (her file does not load in tests: the stand-in is shown)
      expect(dir.heroModel()).toBe('bikini');
      expect(hero.name).toBe('Lena');
      dir.setHeroModel('bikini'); // no-op
      dir.setHeroModel('male');
      expect(dir.heroModel()).toBe('male');
      expect(hero.name).toBe('Jay');
    } finally {
      dir.dispose();
    }
  });

  it('remembers the choice and starts the next game with it', () => {
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true });
    try {
      expect(getHeroModel()).toBe('male');
      saveHeroModel('female');
      expect(getHeroModel()).toBe('female');
      const dir = new CityDirector(cityRoamEpisode([143, -20]), { aspect: 1.7 });
      expect(dir.heroModel()).toBe('female');
      dir.dispose();
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });
    }
  });
});

describe('CHARACTER button order', () => {
  it('goes Jay, Lena, Lena (beach), and round again', () => {
    expect(nextHeroModel('male')).toBe('female');
    expect(nextHeroModel('female')).toBe('bikini');
    expect(nextHeroModel('bikini')).toBe('male');
  });
});
