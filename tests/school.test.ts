import { describe, it, expect } from 'vitest';
import { buildCity } from '../src/story/CityBuilder';
import { buildSchool, SCHOOL, SCHOOL_LABELS } from '../src/story/SchoolBuilder';
import { rng } from '../src/story/VillageBuilder';

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const HERO_RADIUS = 0.45; // as in StoryDirector

const touches = (cols: Box[], x: number, z: number, r = HERO_RADIUS) =>
  cols.some((c) => {
    const nx = Math.max(c.minX, Math.min(x, c.maxX));
    const nz = Math.max(c.minZ, Math.min(z, c.maxZ));
    return (x - nx) ** 2 + (z - nz) ** 2 < r * r;
  });

/** Flood fill over the School's block (0.2 m grid, hero-sized): can the hero walk from a to b? */
function canWalk(cols: Box[], a: [number, number], b: [number, number]): boolean {
  const step = 0.2;
  const x0 = 5;
  const z0 = 5;
  const N = 150;
  const id = (i: number, j: number) => j * (N + 1) + i;
  const cell = (p: [number, number]): [number, number] => [Math.round((p[0] - x0) / step), Math.round((p[1] - z0) / step)];
  const seen = new Uint8Array((N + 1) * (N + 1));
  const [si, sj] = cell(a);
  const [ti, tj] = cell(b);
  const stack: [number, number][] = [[si, sj]];
  seen[id(si, sj)] = 1;
  while (stack.length) {
    const [i, j] = stack.pop()!;
    if (i === ti && j === tj) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni > N || nj > N || seen[id(ni, nj)]) continue;
      if (touches(cols, x0 + ni * step, z0 + nj * step)) continue;
      seen[id(ni, nj)] = 1;
      stack.push([ni, nj]);
    }
  }
  return false;
}

describe('City Courier: the School', () => {
  const city = buildCity();
  for (let n = 0; n < 40; n++) city.focus!(20, 6);

  it('is a block of the city with a minimap footprint and colliders', () => {
    expect(city.map!.buildings.some((b) => b[0] === SCHOOL.x0 && b[1] === SCHOOL.z0 && b[2] === SCHOOL.x1 && b[3] === SCHOOL.z1)).toBe(true);
    expect(touches(city.colliders, 13.55, 22 + 5)).toBe(false); // classroom aisle is free (desks stand either side) ...
    expect(touches(city.colliders, 10.2, 22)).toBe(true); // ... the west wall is solid
    expect(touches(city.colliders, 20, 31.7)).toBe(true); // ... and so is the back wall
  });

  it('writes SCHOOL on the door, the signboard and the roof', () => {
    const school = buildSchool(0.14, rng(1));
    const keys = school.signs.map((s) => s.key);
    expect(keys.filter((k) => k === 'front').length).toBe(2); // over the door + signboard on the lawn
    expect(keys).toEqual(expect.arrayContaining(['roof', 'board', 'class', 'library', 'lab', 'exit']));
    expect(SCHOOL_LABELS.front.text).toBe('SCHOOL');
    expect(SCHOOL_LABELS.roof.text).toBe('SCHOOL');
  });

  it('the front door is open and the hero can walk in from the sidewalk to every room', () => {
    expect(touches(city.colliders, 20, 12.25)).toBe(false); // in the doorway
    const start: [number, number] = [20, 6]; // sidewalk in front of the gate
    for (const [name, p] of [
      ['corridor west', [11.8, 14.4]],
      ['corridor east', [28.5, 14.4]],
      ['class 1', [13.55, 23]],
      ['class 1 blackboard', [13.55, 28.3]],
      ['library', [20, 23.5]],
      ['library back', [20, 29.5]],
      ['computer lab', [26.7, 23]],
      ['computer lab back', [26.7, 30]],
    ] as [string, [number, number]][]) {
      expect(canWalk(city.colliders, start, p), name).toBe(true);
    }
  });

  it('keeps everything inside its block, so no road is blocked', () => {
    const school = buildSchool(0.14, rng(1));
    expect(school.colliders.length).toBeGreaterThan(30);
    for (const c of school.colliders) {
      expect(c.maxX).toBeGreaterThan(c.minX);
      expect(c.maxZ).toBeGreaterThan(c.minZ);
      expect(c.minX).toBeGreaterThanOrEqual(5);
      expect(c.maxX).toBeLessThanOrEqual(35);
      expect(c.minZ).toBeGreaterThanOrEqual(5);
      expect(c.maxZ).toBeLessThanOrEqual(35);
    }
    expect(school.stat.length).toBeGreaterThan(300);
    expect(school.glow.length).toBeGreaterThan(10); // lamps + PC screens
  });
});
