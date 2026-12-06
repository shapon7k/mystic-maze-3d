import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BOTTOM_COLORS, CAR_COLORS, DEFAULT_CAR, HAIR_COLORS, TOP_COLORS, getCarChoice, getHeroLook, getProfile, setCarChoice, setHeroLook } from '../src/story/profile';
import { CAR_STYLES } from '../src/story/CarModels';

const store = new Map<string, string>();
const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };

describe('Player profile (the Lobby)', () => {
  beforeEach(() => {
    store.clear();
    Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true });
  });
  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });
  });

  it('starts with the blue sedan and no outfit changes', () => {
    expect(getProfile()).toEqual({ looks: {}, car: DEFAULT_CAR });
    expect(DEFAULT_CAR).toEqual({ style: 'sedan', color: 0x2f6fe0 });
    expect(getHeroLook('male')).toEqual({});
  });

  it('keeps the dress of each character separately, and the car', () => {
    setHeroLook('male', { top: 0xe05a5a, bottom: 0x2f3b52 });
    setHeroLook('female', { hair: 0xffd166 });
    setCarChoice({ style: 'pickup', color: 0xe07a2e });
    expect(getHeroLook('male')).toEqual({ top: 0xe05a5a, bottom: 0x2f3b52 });
    expect(getHeroLook('female')).toEqual({ hair: 0xffd166 });
    expect(getHeroLook('bikini')).toEqual({});
    expect(getCarChoice()).toEqual({ style: 'pickup', color: 0xe07a2e });
    // the next game (a fresh read of the store) sees the same
    expect(getProfile().looks.male?.top).toBe(0xe05a5a);
  });

  it('an empty look means the model\'s own clothes (it is removed, not stored)', () => {
    setHeroLook('male', { top: 0xe05a5a });
    setHeroLook('male', {});
    expect(getProfile().looks).toEqual({});
    expect(JSON.parse(store.get('mystic-maze.profile')!).looks).toEqual({});
  });

  it('ignores damaged or invalid values', () => {
    store.set('mystic-maze.profile', '{not json');
    expect(getProfile()).toEqual({ looks: {}, car: DEFAULT_CAR });
    store.set('mystic-maze.profile', JSON.stringify({ looks: { male: { top: 'red', bottom: -1, hair: 1.5 }, alien: { top: 5 } }, car: { style: 'tank', color: 'blue' } }));
    expect(getProfile()).toEqual({ looks: {}, car: DEFAULT_CAR });
    store.set('mystic-maze.profile', JSON.stringify({ looks: { male: { top: 0xff0000, hair: 'x' } }, car: { style: 'suv', color: 99999999 } }));
    expect(getProfile()).toEqual({ looks: { male: { top: 0xff0000 } }, car: { style: 'suv', color: DEFAULT_CAR.color } });
    setCarChoice({ style: 'bike' as never, color: 0x123456 });
    expect(getCarChoice()).toEqual({ style: 'sedan', color: 0x123456 });
  });

  it('works without localStorage (a private window)', () => {
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });
    expect(getProfile()).toEqual({ looks: {}, car: DEFAULT_CAR });
    expect(() => setCarChoice({ style: 'suv', color: 1 })).not.toThrow();
  });

  it('offers real colours: all valid, none repeated, and every car style', () => {
    for (const list of [TOP_COLORS, BOTTOM_COLORS, HAIR_COLORS, CAR_COLORS]) {
      expect(list.length).toBeGreaterThanOrEqual(9);
      expect(new Set(list).size).toBe(list.length);
      for (const c of list) expect(Number.isInteger(c) && c >= 0 && c <= 0xffffff).toBe(true);
    }
    expect(CAR_COLORS).toContain(DEFAULT_CAR.color);
    expect(CAR_STYLES).toEqual(['sedan', 'sports', 'suv', 'pickup']);
  });
});
