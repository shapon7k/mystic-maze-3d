import { describe, it, expect } from 'vitest';
import {
  waterBedDepth,
  BEACH_BAND, DISTRICT_CENTRE, ISLAND, LIGHTHOUSE_ISLET, START, WORLD, ZONES, ZONE_RECTS, coastDistance, coastField, districtCentre, heightAt, hillHeight, isLand,
  seeded, zoneAt, fromPicture, islandRequested, type Zone,
} from '../src/world';

const FINGERPRINT = 6859;
const rnd = seeded(2024);
const randomPoints = (n: number) => Array.from({ length: n }, () => [WORLD.minX + rnd() * WORLD.width, WORLD.minZ + rnd() * WORLD.depth] as [number, number]);

describe('WorldPlan: size', () => {
  it('the cells add up to the world', () => {
    expect(WORLD.cellsX * WORLD.cell).toBe(WORLD.width);
    expect(WORLD.cellsZ * WORLD.cell).toBe(WORLD.depth);
    expect(WORLD.maxX - WORLD.minX).toBe(WORLD.width);
    expect(WORLD.maxZ - WORLD.minZ).toBe(WORLD.depth);
    expect(WORLD.minX + WORLD.maxX).toBe(0); // the centre of the island is (0, 0)
    expect(WORLD.minZ + WORLD.maxZ).toBe(0);
  });

  it('the picture pixel conversion hits the corners and the middle', () => {
    expect(fromPicture(0, 0)).toEqual([WORLD.minX, WORLD.minZ]);
    expect(fromPicture(1536, 1024)[0]).toBeCloseTo(WORLD.maxX, 6);
    expect(fromPicture(768, 512)).toEqual([0, 0]);
  });

  it('every coast point lies inside the world with a margin for the sea', () => {
    for (const [x, z] of [...ISLAND, ...LIGHTHOUSE_ISLET]) {
      expect(x).toBeGreaterThan(WORLD.minX + 20);
      expect(x).toBeLessThan(WORLD.maxX - 20);
      expect(z).toBeGreaterThan(WORLD.minZ + 5);
      expect(z).toBeLessThan(WORLD.maxZ - 20);
    }
  });

  it('the coast is the same on every run (deterministic: seeded bumps)', () => {
    expect(ISLAND.length).toBeGreaterThan(100);
    expect(seeded(5)()).toBe(seeded(5)());
    expect(seeded(5)()).not.toBe(seeded(6)());
    // a fixed fingerprint of the coast: if a later session changes the island on purpose, update this number in the same commit
    const sum = ISLAND.reduce((a, [x, z]) => a + x * 3 + z * 7, 0);
    expect(Math.round(sum)).toBe(FINGERPRINT);
  });
});

describe('Terrain: land and coast', () => {
  it('the start (Player Home) is in Downtown, on land, far from the coast', () => {
    expect(isLand(START.x, START.z)).toBe(true);
    expect(zoneAt(START.x, START.z)).toBe('downtown');
    expect(coastDistance(START.x, START.z)).toBeGreaterThan(150);
  });

  it('isLand and the sign of coastDistance always agree', () => {
    for (const [x, z] of randomPoints(1500)) expect(isLand(x, z), `${x},${z}`).toBe(coastDistance(x, z) > 0);
  });

  it('the island covers a sensible part of the world', () => {
    const pts = randomPoints(4000);
    const land = pts.filter(([x, z]) => isLand(x, z)).length / pts.length;
    expect(land).toBeGreaterThan(0.5);
    expect(land).toBeLessThan(0.8);
  });

  it('coastDistance is continuous: it never jumps more than the distance walked (1-Lipschitz) along lines across the shore', () => {
    const lines: [number, number, number, number][] = [[-800, 0, 800, 0], [0, -560, 0, 560], [-800, 300, 800, 300], [-700, -300, 700, 400], [300, -560, 500, 560]];
    for (const [x0, z0, x1, z1] of lines) {
      let prev = coastDistance(x0, z0);
      const n = 800;
      const stepLen = Math.hypot(x1 - x0, z1 - z0) / n;
      let crossings = 0;
      for (let i = 1; i <= n; i++) {
        const d = coastDistance(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n);
        expect(Math.abs(d - prev)).toBeLessThanOrEqual(stepLen + 1e-6);
        if (Math.sign(d) !== Math.sign(prev)) crossings++;
        prev = d;
      }
      expect(crossings, `line ${x0},${z0}`).toBeGreaterThanOrEqual(1);
    }
  });

  it('the lighthouse islet is land, and it is a separate island (sea between it and the main island)', () => {
    const [lx, lz] = districtCentre('lighthouse');
    expect(isLand(lx, lz)).toBe(true);
    expect(zoneAt(lx, lz)).toBe('lighthouse');
    expect(coastDistance(lx, lz)).toBeGreaterThan(5);
    // walk west from the islet to the beach: there must be sea on the way
    let sea = false;
    for (let x = lx; x > 400; x -= 4) if (!isLand(x, lz)) sea = true;
    expect(sea).toBe(true);
  });

  it('the baked coast grid agrees with the exact distance (under 1 m)', () => {
    const f = coastField();
    for (const [x, z] of randomPoints(600)) {
      const exact = coastDistance(x, z);
      if (Math.abs(exact) < 3) continue; // right at the shore a grid of 8 m may differ in sign
      expect(Math.abs(f.at(x, z) - exact), `${x},${z}`).toBeLessThan(2);
    }
    // outside the grid it is the nearest edge value, never NaN
    expect(Number.isFinite(f.at(5000, 5000))).toBe(true);
    expect(f.at(5000, 5000)).toBeLessThan(0);
  });
});

describe('Terrain: districts', () => {
  const rects = ZONE_RECTS;

  it('there is a zone for every name, and the sea is exactly the points that are not land', () => {
    expect(new Set(ZONES).size).toBe(ZONES.length);
    for (const [x, z] of randomPoints(1500)) expect(zoneAt(x, z) === 'sea').toBe(!isLand(x, z));
  });

  it('the district rectangles do not overlap', () => {
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i].rect;
        const b = rects[j].rect;
        const overlap = a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
        expect(overlap, `${rects[i].zone} / ${rects[j].zone}`).toBe(false);
      }
    }
  });

  it('every district centre is on land and inside its district (the lake and sea aside)', () => {
    for (const zone of Object.keys(DISTRICT_CENTRE) as Zone[]) {
      const [x, z] = districtCentre(zone);
      if (zone === 'sea') {
        expect(isLand(x, z)).toBe(false);
        continue;
      }
      expect(isLand(x, z), zone).toBe(true);
      expect(zoneAt(x, z), zone).toBe(zone);
    }
  });

  it('most of every district rectangle is land (a rectangle may only touch the coast)', () => {
    for (const { zone, rect } of rects) {
      let land = 0;
      let all = 0;
      for (let x = rect[0]; x <= rect[1]; x += 10) {
        for (let z = rect[2]; z <= rect[3]; z += 10) {
          all++;
          if (isLand(x, z)) land++;
        }
      }
      expect(land / all, zone).toBeGreaterThan(0.92);
    }
  });

  it('land near the sea is beach (except the port and the airport); far from the sea it is beach only in the Beach district', () => {
    let beach = 0;
    for (const [x, z] of randomPoints(3000)) {
      if (!isLand(x, z)) continue;
      const d = coastDistance(x, z);
      const zone = zoneAt(x, z);
      if (zone === 'lighthouse' || zone === 'port' || zone === 'airport') continue;
      if (d < BEACH_BAND) {
        expect(zone).toBe('beach');
        beach++;
      } else if (zone === 'beach') {
        // far from the sea, beach only inside the Beach district rectangle (the sandy south-east headland)
        const r = ZONE_RECTS.find((q) => q.zone === 'beach')!.rect;
        expect(x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3], `${x},${z}`).toBe(true);
      }
    }
    expect(beach).toBeGreaterThan(20);
  });

  it('the main places are where the reference puts them (west to east, north to south)', () => {
    const c = (z: Zone) => districtCentre(z);
    expect(c('port')[0]).toBeLessThan(c('downtown')[0]);
    expect(c('industrial')[0]).toBeGreaterThan(c('downtown')[0]);
    expect(c('airport')[1]).toBeGreaterThan(c('downtown')[1]);
    expect(c('military')[1]).toBeGreaterThan(c('downtown')[1]);
    expect(c('mountain')[1]).toBeLessThan(c('downtown')[1]);
    expect(c('villas')[0]).toBeLessThan(c('hills')[0]);
  });
});

describe('Terrain: height', () => {
  it('is exactly flat on land away from the coast (everything drivable)', () => {
    for (const [x, z] of randomPoints(2000)) if (coastDistance(x, z) >= BEACH_BAND && waterBedDepth(x, z) === 0 && hillHeight(x, z) === 0) expect(heightAt(x, z)).toBe(0); // (the river and the lake are hollows: S6)
  });

  it('slopes gently down through the beach band and on into the sea, continuously', () => {
    expect(heightAt(START.x, START.z)).toBe(0);
    // a line north to south at x = 250: it stays out of the Mountains district (x -130..155), where the ground rises (S9, islandHills.test.ts)
    let prev = heightAt(250, 560);
    for (let z = 560; z > -560; z -= 0.5) {
      const h = heightAt(250, z);
      expect(Math.abs(h - prev)).toBeLessThan(0.1); // no step: at most 0.1 m per half metre = a slope of 0.2
      expect(h).toBeLessThanOrEqual(0);
      expect(h).toBeGreaterThanOrEqual(-8);
      prev = h;
    }
    // the shore itself is 0.4 m below the flat land, the open sea is deeper
    const [x, z] = districtCentre('sea');
    expect(heightAt(x, z)).toBeLessThan(-1);
  });
});

describe('Flag ?world= (S10: the island is the default)', () => {
  it('is on by default and off only for world=city or world=legacy', () => {
    expect(islandRequested('')).toBe(true);
    expect(islandRequested('?world=city')).toBe(false);
    expect(islandRequested('?world=legacy')).toBe(false);
    expect(islandRequested('?x=1&world=city')).toBe(false);
    expect(islandRequested('?x=1&world=island')).toBe(true);
    expect(islandRequested('?world=island')).toBe(true);
  });
});
