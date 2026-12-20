import { describe, it, expect } from 'vitest';
import {
  BAIL_PER_STAR,
  CLOTHES_PRICE,
  HOSPITAL_PRICE,
  PLACES,
  PLACE_BY_ID,
  WAKE_HOUR,
  isPlaceCell,
  nearestPlace,
  nextInList,
  placeBuilding,
  placeEntry,
  placeOffer,
  usePlace,
  type PlaceCtx,
} from '../src/story/cityPlaces';
import { buildIsland } from '../src/story/IslandBuilder';
import { CITY_SITES, HELI, CITY } from '../src/story/cityConstants';
import { SCHOOL } from '../src/story/SchoolBuilder';
import { GARAGE } from '../src/story/garageLayout';
import { CityDirector, type CityCallbacks, type PlaceUi } from '../src/story/CityDirector';
import { getEpisode } from '../src/story/episodes';
import { HERO_MAX_HP } from '../src/story/Combat';
import { saveHeroModel } from '../src/story/heroChoice';
import { setCarChoice } from '../src/story/profile';
import type { StoryCallbacks } from '../src/story/StoryDirector';

const ctx = (o: Partial<PlaceCtx> = {}): PlaceCtx => ({ cash: 100, stars: 0, hp: HERO_MAX_HP, maxHp: HERO_MAX_HP, hour: 22, ...o });

describe('City places: the data', () => {
  it('has the Hospital, the Police Station, the Clothing Store, the Safe House and My Apartment (the Lobby)', () => {
    expect(PLACES.map((p) => p.id).sort()).toEqual(['clothes', 'hospital', 'lobby', 'police', 'safehouse']);
    for (const p of PLACES) expect(PLACE_BY_ID[p.id]).toBe(p);
  });

  it('every place has its own block, which is no other site of the City', () => {
    const cells = PLACES.map((p) => p.cell.join(','));
    expect(new Set(cells).size).toBe(cells.length);
    const taken = [...Object.values(CITY_SITES), SCHOOL.cell, GARAGE.cell, HELI.cell].map((c) => c.join(','));
    for (const p of PLACES) {
      expect(taken, p.id).not.toContain(p.cell.join(','));
      expect(isPlaceCell(p.cell[0], p.cell[1])).toBe(true);
      // inside the walkable map and clear of the airport rows on the south edge
      expect(Math.abs(p.cell[0]), p.id).toBeLessThanOrEqual(CITY.grid - 1);
      expect(p.cell[1], p.id).toBeLessThan(5);
      expect(p.cell[1], p.id).toBeGreaterThanOrEqual(-CITY.grid);
    }
    expect(isPlaceCell(5, 5)).toBe(false);
  });

  it('the entry ring lies in front of the building, on the same block, not inside it', () => {
    for (const p of PLACES) {
      const b = placeBuilding(p);
      const [ex, ez] = placeEntry(p);
      const inside = Math.abs(ex - b.x) < p.size.w / 2 && Math.abs(ez - b.z) < p.size.d / 2;
      expect(inside, p.id).toBe(false);
      expect(ez, p.id).toBeGreaterThan(b.z + p.size.d / 2); // in front (south, +z) of the door
      // on the same block (a block is 40 m, the road 10 m wide)
      expect(Math.floor(ex / 40), p.id).toBe(p.cell[0]);
      expect(Math.floor(ez / 40), p.id).toBe(p.cell[1]);
    }
  });

  it('finds the place whose ring the hero stands in, and none elsewhere', () => {
    for (const p of PLACES) {
      const [ex, ez] = placeEntry(p);
      expect(nearestPlace(ex, ez)?.id).toBe(p.id);
      expect(nearestPlace(ex + 2, ez - 1)?.id).toBe(p.id);
      expect(nearestPlace(ex + 30, ez)).toBeNull();
    }
    expect(nearestPlace(-17, 6)).toBeNull();
  });
});

describe('City places: what they do', () => {
  it('Hospital: fills the health for $30, does nothing when healthy or poor', () => {
    expect(placeOffer('hospital', ctx()).ok).toBe(false); // healthy
    expect(usePlace('hospital', ctx()).message).toMatch(/healthy/i);
    expect(usePlace('hospital', ctx({ hp: 10, cash: 5 })).ok).toBe(false); // poor
    const r = usePlace('hospital', ctx({ hp: 10, cash: 100 }));
    expect(r.ok).toBe(true);
    expect(r.cost).toBe(HOSPITAL_PRICE);
    expect(r.hp).toBe(HERO_MAX_HP);
  });

  it('Police Station: pays the fine ($100 per star) and clears the stars', () => {
    expect(usePlace('police', ctx({ stars: 0 })).ok).toBe(false);
    expect(usePlace('police', ctx({ stars: 2, cash: 150 })).ok).toBe(false); // $200 needed
    const r = usePlace('police', ctx({ stars: 2, cash: 250 }));
    expect(r.ok).toBe(true);
    expect(r.cost).toBe(2 * BAIL_PER_STAR);
    expect(r.clearWanted).toBe(true);
  });

  it('Clothing Store: a new top for $20, not when poor', () => {
    expect(usePlace('clothes', ctx({ cash: 19 })).ok).toBe(false);
    const r = usePlace('clothes', ctx({ cash: 20 }));
    expect(r.ok).toBe(true);
    expect(r.cost).toBe(CLOTHES_PRICE);
    expect(r.nextTop).toBe(true);
  });

  it('Safe House: free, fills the health and sleeps until 8:00 AM', () => {
    const r = usePlace('safehouse', ctx({ cash: 0, hp: 20 }));
    expect(r.ok).toBe(true);
    expect(r.cost).toBe(0);
    expect(r.hp).toBe(HERO_MAX_HP);
    expect(r.sleepTo).toBe(WAKE_HOUR);
  });

  it('My Apartment: free, always open, and it asks for the Lobby', () => {
    const o = placeOffer('lobby', ctx({ cash: 0, hp: 1 }));
    expect(o.ok).toBe(true);
    expect(o.text).toMatch(/lobby/i);
    const r = usePlace('lobby', ctx({ cash: 0, stars: 3 }));
    expect(r.ok).toBe(true);
    expect(r.cost).toBe(0);
    expect(r.openLobby).toBe(true);
    // no other place opens it
    for (const id of ['hospital', 'police', 'clothes', 'safehouse'] as const) expect(usePlace(id, ctx()).openLobby).toBeUndefined();
  });

  it('My Apartment is one block from where the game starts', () => {
    const p = PLACE_BY_ID.lobby;
    const [ex, ez] = placeEntry(p);
    expect(Math.hypot(ex, ez)).toBeLessThan(40);
  });

  it('the next colour of a list wraps around', () => {
    const list = [1, 2, 3];
    expect(nextInList(list, undefined)).toBe(1);
    expect(nextInList(list, 1)).toBe(2);
    expect(nextInList(list, 3)).toBe(1);
    expect(nextInList(list, 99)).toBe(1);
  });
});

describe('City places: in the City', () => {
  it('each place is built solid on its own block, without a random building on it', () => {
    const city = buildIsland();
    for (const p of PLACES) {
      const [ex, ez] = placeEntry(p);
      for (let n = 0; n < 60; n++) city.focus!(ex, ez);
      const b = placeBuilding(p);
      const x0 = b.x - p.size.w / 2;
      const x1 = b.x + p.size.w / 2;
      const z0 = b.z - p.size.d / 2;
      const z1 = b.z + p.size.d / 2;
      const hits = city.colliders.filter((c) => c.maxX > x0 && c.minX < x1 && c.maxZ > z0 && c.minZ < z1);
      expect(hits.length, `${p.id}: only its own building stands on the block`).toBe(1);
      // the entry ring itself is open ground
      const blocked = city.colliders.some((c) => ex > c.minX - 0.5 && ex < c.maxX + 0.5 && ez > c.minZ - 0.5 && ez < c.maxZ + 0.5);
      expect(blocked, `${p.id}: the entry ring is free`).toBe(false);
    }
  });

  it('the places are on the minimap', () => {
    const city = buildIsland();
    for (const p of PLACES.filter((q) => q.id !== 'lobby')) { // My Apartment has no lot on the island yet
      const l = city.landmarks!.find((m) => m.id === p.id);
      expect(l, p.id).toBeTruthy();
      expect(l!.label).toBe(p.label);
    }
  });
});

describe('City places: the director', () => {
  /** A City director in free roam, with the hero put at a place. */
  function setup() {
    const placeLog: (PlaceUi | null)[] = [];
    const toasts: string[] = [];
    const lobbyCalls = { n: 0 };
    const callbacks: StoryCallbacks & CityCallbacks = {
      onToast: (t) => toasts.push(t),
      onPlace: (p) => placeLog.push(p),
      onOpenLobby: () => lobbyCalls.n++,
    };
    const dir = new CityDirector(getEpisode('city-free')!, { aspect: 1.7, callbacks });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = dir as any;
    const tick = (s: number) => {
      for (let t = 0; t < s; t += 0.033) {
        dir.update(0.033);
        dir.advance();
      }
    };
    for (let t = 0; t < 30 && !d.world; t += 0.033) {
      dir.update(0.033);
      dir.advance();
    }
    const goTo = (id: 'hospital' | 'police' | 'clothes' | 'safehouse' | 'lobby') => {
      const [x, z] = placeEntry(PLACE_BY_ID[id]);
      const hero = d.actors.get('hero');
      hero.x = x;
      hero.z = z;
      tick(0.3);
    };
    return { dir, d, tick, goTo, placeLog, toasts, lobbyCalls };
  }

  it('the USE button state is sent when the hero walks into a ring, and cleared when he leaves it', () => {
    const { d, tick, goTo, placeLog } = setup();
    expect(d.world).toBeTruthy();
    goTo('hospital');
    const last = placeLog[placeLog.length - 1];
    expect(last?.id).toBe('hospital');
    expect(last?.ok).toBe(false); // healthy
    d.actors.get('hero').x -= 40;
    tick(0.3);
    expect(placeLog[placeLog.length - 1]).toBeNull();
  });

  it('Hospital: pays $30 and fills the health', () => {
    const { dir, d, goTo, toasts } = setup();
    d.heroHp = 20;
    d.world.cash = 100;
    goTo('hospital');
    dir.usePlace();
    expect(d.heroHp).toBe(HERO_MAX_HP);
    expect(d.world.cash).toBe(100 - HOSPITAL_PRICE);
    expect(toasts.some((t) => t.includes('Treated'))).toBe(true);
  });

  it('Police Station: pays the fine and clears the wanted stars', () => {
    const { dir, d, goTo } = setup();
    d.world.cash = 500;
    d.world.crime(2);
    expect(d.world.stars).toBe(2);
    goTo('police');
    dir.usePlace();
    expect(d.world.stars).toBe(0);
    expect(d.world.cash).toBe(500 - 2 * BAIL_PER_STAR);
  });

  it('Clothing Store: $20 for a new top; with no cash nothing happens', () => {
    const { dir, d, goTo, toasts } = setup();
    d.world.cash = 10;
    goTo('clothes');
    dir.usePlace();
    expect(d.world.cash).toBe(10);
    expect(toasts.some((t) => t.includes('Not enough cash'))).toBe(true);
    d.world.cash = 50;
    dir.usePlace();
    expect(d.world.cash).toBe(50 - CLOTHES_PRICE);
    expect(toasts.some((t) => t.includes('New top'))).toBe(true);
  });

  it('Safe House: sleeps until 8:00 AM and fills the health', () => {
    const { dir, d, goTo } = setup();
    d.hour = 23;
    d.heroHp = 5;
    goTo('safehouse');
    dir.usePlace();
    expect(Math.round(d.hour)).toBe(WAKE_HOUR);
    expect(d.heroHp).toBe(HERO_MAX_HP);
  });

  it('My Apartment: the USE button asks App.tsx to open the Lobby (once), at no cost', () => {
    const { dir, d, goTo, lobbyCalls, placeLog } = setup();
    d.world.cash = 40;
    goTo('lobby');
    expect(placeLog[placeLog.length - 1]?.id).toBe('lobby');
    dir.usePlace();
    expect(lobbyCalls.n).toBe(1);
    expect(d.world.cash).toBe(40);
  });

  it('while the Lobby is open: onPause stops the stick; refreshProfile puts the new look, body and car on the running game', () => {
    const { dir, d, tick } = setup();
    dir.setMove(1, 1);
    dir.setSprint(true);
    dir.onPause();
    expect(d.moveX).toBe(0);
    expect(d.moveY).toBe(0);
    expect(d.sprinting).toBe(false);
    const own = d.village.props.garageCar as import('three').Object3D;
    const before = own.userData.carStyle;
    const next = before === 'pickup' ? 'suv' : 'pickup';
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }, configurable: true });
    saveHeroModel('female');
    setCarChoice({ style: next, color: 0xd93025 });
    dir.refreshProfile();
    tick(0.1);
    expect(dir.heroModel()).toBe('female');
    expect(own.userData.carStyle).toBe(next);
    expect(own.userData.carColor).toBe(0xd93025);
    expect(own.children.length).toBeGreaterThan(0);
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });
  });

  it('a hero who was busted wakes up in front of the Police Station', () => {
    const { d } = setup();
    const hero = d.actors.get('hero');
    hero.x = 0;
    hero.z = 0;
    d.world.pendingFine = 60; // (the police caught him)
    d.afterBusted(hero, d.world);
    const [ex, ez] = placeEntry(PLACE_BY_ID.police);
    expect(Math.hypot(hero.x - ex, hero.z - ez)).toBeLessThan(5);
    expect(d.world.peekBusted()).toBe(false);
  });
});
