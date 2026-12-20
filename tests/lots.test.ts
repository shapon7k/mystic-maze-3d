import { describe, it, expect } from 'vitest';
import {
  BEACH_BAND, LAKE, ROAD_WIDTH, WORLD, buildLots, clearOfRoads, coastField, lotById, lotCentre, lotOfSite,
  lotsInCell, islandCellOf, lakeDistance, riverDistance, zoneAt, NAMED_BLOCKS, LOT_SETBACK,
} from '../src/world';
import { PLACES } from '../src/story/cityPlaces';
import { CITY_SITES, HELI } from '../src/story/cityConstants';
import { SCHOOL } from '../src/story/SchoolBuilder';

const lots = buildLots();
const rect = (l: { x0: number; z0: number; x1: number; z1: number }) => ({ x0: l.x0, z0: l.z0, x1: l.x1, z1: l.z1 });

describe('Lots (S7)', () => {
  it('has a sensible number of lots, unique ids, deterministic and cached', () => {
    expect(lots.length).toBeGreaterThan(150);
    expect(new Set(lots.map((l) => l.id)).size).toBe(lots.length);
    expect(buildLots()).toBe(lots);
    for (const l of lots) expect(lotById(l.id)).toBe(l);
  });

  it('every lot is a proper rectangle with a height range and a valid facing', () => {
    for (const l of lots) {
      expect(l.x1 - l.x0).toBeGreaterThan(5);
      expect(l.z1 - l.z0).toBeGreaterThan(5);
      expect(l.maxH).toBeGreaterThanOrEqual(l.minH);
      expect([0, 90, 180, 270]).toContain(l.facing);
    }
  });

  it('no two lots overlap', () => {
    for (let a = 0; a < lots.length; a++) {
      for (let b = a + 1; b < lots.length; b++) {
        const p = lots[a];
        const q = lots[b];
        const hit = p.x0 < q.x1 && q.x0 < p.x1 && p.z0 < q.z1 && q.z0 < p.z1;
        expect(hit, `${p.id} / ${q.id}`).toBe(false);
      }
    }
  });

  it('every lot is clear of every road, bridges included (half width + setback), except Downtown block lots which use the 40 m grid', () => {
    for (const l of lots) {
      if (l.zone === 'downtown') {
        // Downtown lots sit in the old block (25 m inner square): the avenue (10 m) leaves 7.5 m of pavement.
        expect(clearOfRoads(rect(l), 0), l.id).toBe(true);
      } else {
        expect(clearOfRoads(rect(l), LOT_SETBACK), l.id).toBe(true);
      }
    }
  });

  it('every lot is on land, off the river, lake and the beach band', () => {
    const field = coastField();
    for (const l of lots) {
      const [cx, cz] = lotCentre(l);
      for (const [x, z] of [[l.x0, l.z0], [l.x1, l.z0], [l.x1, l.z1], [l.x0, l.z1], [cx, cz]]) {
        expect(field.at(x, z), l.id).toBeGreaterThan(BEACH_BAND - 1);
        expect(riverDistance(x, z), l.id).toBeGreaterThan(14);
        expect(lakeDistance(x, z), l.id).toBeGreaterThan(LAKE.radius + 3);
      }
    }
  });

  it('every lot is in the district it says', () => {
    for (const l of lots) {
      const [cx, cz] = lotCentre(l);
      const z = zoneAt(cx, cz);
      if (l.zone === 'villas' || l.zone === 'hills') expect(z, l.id).toBe(l.zone);
      else if (l.zone === 'downtown') expect(['downtown', 'beach']).toContain(z);
      else expect(z, l.id).toBe(l.zone);
    }
  });

  it('named sites: school, hospital, police, clothes, lobby, house, park, plaza, tower, shop, helipad, safehouse, airport, military each have one lot', () => {
    for (const s of [...Object.keys(NAMED_BLOCKS), 'safehouse', 'airport', 'military']) {
      expect(lots.filter((l) => l.site === s).length, s).toBe(1);
    }
  });

  it('named block cells match the old city data', () => {
    expect(NAMED_BLOCKS.school).toEqual(SCHOOL.cell);
    expect(NAMED_BLOCKS.helipad).toEqual(HELI.cell);
    for (const k of ['tower', 'shop', 'house', 'park', 'plaza'] as const) expect(NAMED_BLOCKS[k]).toEqual(CITY_SITES[k]);
    for (const p of PLACES) {
      if (p.id === 'safehouse') continue;
      expect(NAMED_BLOCKS[p.id], p.id).toEqual(p.cell);
    }
  });

  it('every old place building (centre) lies inside its lot', () => {
    for (const p of PLACES) {
      const l = lotOfSite(p.id);
      expect(l, p.id).toBeTruthy();
      const cx = 40 * p.cell[0] + 20;
      const cz = 40 * p.cell[1] + 20 - 2;
      expect(cx).toBeGreaterThan(l!.x0);
      expect(cx).toBeLessThan(l!.x1);
      expect(cz).toBeGreaterThan(l!.z0);
      expect(cz).toBeLessThan(l!.z1);
    }
  });

  it('cell lookup: every lot is found in exactly one island cell, the one of its middle', () => {
    let total = 0;
    for (let cz = 0; cz < WORLD.cellsZ; cz++) {
      for (let cx = 0; cx < WORLD.cellsX; cx++) {
        for (const l of lotsInCell(cx, cz)) {
          total++;
          const [mx, mz] = lotCentre(l);
          expect(islandCellOf(mx, mz)).toEqual([cx, cz]);
        }
      }
    }
    expect(total).toBe(lots.length);
    expect(lotsInCell(-1, 0)).toEqual([]);
  });

  it('counts per district are in the expected ranges', () => {
    const n = (z: string) => lots.filter((l) => l.zone === z).length;
    expect(n('downtown')).toBeGreaterThan(80);
    expect(n('industrial')).toBe(20);
    expect(n('port')).toBe(4);
    expect(n('villas')).toBeGreaterThan(30);
    expect(n('hills')).toBeGreaterThan(15);
    expect(n('airport')).toBe(1);
    expect(n('military')).toBe(1);
    expect(n('beach') + n('forest') + n('mountains') + n('lighthouse')).toBe(0);
  });

  it('garden lots of the villas and hills are 16 m squares for low houses', () => {
    for (const l of lots) {
      if (l.zone !== 'villas' && l.zone !== 'hills') continue;
      if (l.site) continue;
      expect(l.maxH).toBeLessThanOrEqual(9);
      expect(l.x1 - l.x0).toBeCloseTo(16, 6);
    }
  });

  it('ROAD_WIDTH is what the lot rules assume', () => {
    expect(ROAD_WIDTH.street).toBe(8);
  });
});
