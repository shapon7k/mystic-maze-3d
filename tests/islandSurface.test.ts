import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildIsland, COAST_MARGIN, ISLAND_VIEW } from '../src/story/IslandBuilder';
import { OpenWorld } from '../src/story/OpenWorld';
import { getEpisode } from '../src/story/episodes';
import { episodeCityFree, islandEpisode, ISLAND_EPISODE_ID } from '../src/story/episodeCityFree';
import { buildGroundCell, cellOf, heightFromCoast, SKIP_DEPTH } from '../src/story/islandGround';
import { waterBedDepth, nearWater, WORLD, START, coastDistance, coastField, heightAt, hillHeight, isLand, seeded, islandRequested } from '../src/world';
import { hillBlocked } from '../src/world/hillAccess';

/** The same rule the director's `terrainMove` follows: a step is made only when the new spot is not blocked. */
function walk(v: ReturnType<typeof buildIsland>, x: number, z: number, dx: number, dz: number, metres: number) {
  const steps = Math.ceil(metres);
  for (let i = 0; i < steps; i++) {
    if (v.blockedAt!(x + dx, z + dz, 0)) break;
    x += dx;
    z += dz;
  }
  return [x, z] as const;
}

describe('island episode and flag', () => {
  it('the City game has no world field (old city, ?world=city); the island has its own episode', () => {
    expect(episodeCityFree.world).toBeUndefined();
    expect(getEpisode('city-free')?.world).toBeUndefined();
    const ep = getEpisode(ISLAND_EPISODE_ID)!;
    expect(ep.world).toBe('island');
    expect(ep).toEqual(islandEpisode());
    const hero = ep.actors.find((a) => a.hero)!;
    expect(hero.pos).toEqual([START.x, START.z]);
    expect(ep.beats.some((b) => b.type === 'roam')).toBe(true);
  });

  it('the island is the default; only ?world=city or ?world=legacy bring the old city back', () => {
    expect(islandRequested('')).toBe(true);
    expect(islandRequested('?world=island')).toBe(true);
    expect(islandRequested('?world=city')).toBe(false);
  });
});

describe('island surface', () => {
  const v = buildIsland();

  it('is a Village without the old city layout, 1600 m wide, with the land outline for the map', () => {
    expect(v.cityLayout).toBe(false);
    expect(v.bounds).toBe(WORLD.maxX);
    expect(v.map!.land!.length).toBe(2);
    expect(v.colliders.length).toBeGreaterThanOrEqual(10); // the rails of the 5 bridges (S6), then the places and the buildings near the start (S8)
    expect(v.props.garageCar).toBeTruthy();
  });

  it('builds the ground around the start at once and only the cells near the hero', () => {
    const ground = v.group.children[0];
    const [hx, hz] = cellOf(START.x, START.z);
    const names = new Set(ground.children.map((c) => c.name));
    for (let dz = -ISLAND_VIEW; dz <= ISLAND_VIEW; dz++) for (let dx = -ISLAND_VIEW; dx <= ISLAND_VIEW; dx++) expect(names.has(`ground ${hx + dx},${hz + dz}`)).toBe(true);
    expect(ground.children.length).toBe((2 * ISLAND_VIEW + 1) ** 2);
  });

  it('streams: after a jump far away the new cells come within a few frames and the old ones are freed', () => {
    const w = buildIsland();
    const ground = w.group.children[0];
    w.focus!(-500, 200);
    for (let i = 0; i < 40; i++) w.focus!(-500, 200); // at most 2 new cells a frame
    const [cx, cz] = cellOf(-500, 200);
    const names = new Set(ground.children.map((c) => c.name));
    expect(names.has(`ground ${cx},${cz}`)).toBe(true);
    expect(names.has(`ground ${cellOf(START.x, START.z)[0]},${cellOf(START.x, START.z)[1]}`)).toBe(false);
    expect(ground.children.length).toBeLessThanOrEqual((2 * ISLAND_VIEW + 3) ** 2);
    w.dispose();
  });

  it('open deep sea has no ground cell at all', () => {
    const mat = new THREE.MeshLambertMaterial();
    const [cx, cz] = cellOf(-780, -540); // the corner of the world: far from the island
    expect(coastDistance(-780, -540)).toBeLessThan(-SKIP_DEPTH);
    expect(buildGroundCell(cx, cz, mat)).toBeNull();
    const [lx, lz] = cellOf(START.x, START.z);
    expect(buildGroundCell(lx, lz, mat)).not.toBeNull();
  });

  it('ground heights follow terrain.heightAt (flat inland, the beach slopes to -0.4 at the shore, the hills of the Mountains district on top: S9)', () => {
    const f = coastField();
    const rnd = seeded(11);
    for (let i = 0; i < 300; i++) {
      const x = WORLD.minX + rnd() * WORLD.width;
      const z = WORLD.minZ + rnd() * WORLD.depth;
      if (waterBedDepth(x, z) > 0) continue; // the river and the lake are hollows (S6)
      expect(Math.abs(heightFromCoast(f.at(x, z)) + hillHeight(x, z) - heightAt(x, z))).toBeLessThan(0.45);
    }
    expect(v.heightAt!(START.x, START.z)).toBe(0);
  });

  it('blockedAt agrees with isLand on 1000 random points (except a thin band at the shore); on land only the high Mountain slopes are blocked (S11)', () => {
    const rnd = seeded(5);
    let land = 0;
    let sea = 0;
    for (let i = 0; i < 1000; i++) {
      const x = WORLD.minX - 30 + rnd() * (WORLD.width + 60);
      const z = WORLD.minZ - 30 + rnd() * (WORLD.depth + 60);
      const d = coastDistance(x, z);
      if (Math.abs(d) < 3.5 || nearWater(x, z)) continue; // the baked grid and the margin differ here; the river and the lake block too (S6)
      const blocked = v.blockedAt!(x, z, 0);
      expect(blocked).toBe(!isLand(x, z) || hillBlocked(x, z));
      if (blocked) sea++;
      else land++;
    }
    expect(land).toBeGreaterThan(100);
    expect(sea).toBeGreaterThan(100);
  });

  it('a hero walking 2000 m from the start in 16 directions stops on land at the coast (or at the high mountain) and never reaches the sea', () => {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const [x, z] = walk(v, START.x, START.z, Math.cos(a), Math.sin(a), 2000);
      expect(isLand(x, z)).toBe(true);
      expect(coastDistance(x, z)).toBeGreaterThan(COAST_MARGIN - 2.5);
      expect(Math.hypot(x - START.x, z - START.z)).toBeGreaterThan(150); // it did walk a long way
    }
  });

  it('the world edge is blocked even where the grid has no sea', () => {
    expect(v.blockedAt!(WORLD.maxX + 5, 0, 0)).toBe(true);
    expect(v.blockedAt!(0, WORLD.minZ - 5, 0)).toBe(true);
  });
});

describe('OpenWorld on the island', () => {
  it('has no corner cash or depot (the old city layout), but the Downtown Circuit street race is on the Downtown avenues (S5)', () => {
    const scene = new THREE.Scene();
    const v = buildIsland();
    scene.add(v.group);
    const w = new OpenWorld(scene, v, { toast: () => {}, sfx: () => {}, ui: () => {} });
    expect(w.landmarks.map((l) => l.id)).toEqual(['race']);
    for (let t = 0; t < 2; t += 0.05) {
      v.update(t);
      w.update(0.05, { x: START.x, z: START.z }, null);
    }
    expect(w.goals().length).toBe(0);
    v.dispose();
  });
});
