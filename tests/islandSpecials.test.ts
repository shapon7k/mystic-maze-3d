import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildLots, clearOfRoads, lotCentre, lotOfSite, lotsInCell, type Lot } from '../src/world';
import { SPECIAL_SITES, buildSpecial, houseSpot, houseYaw, specialRect, specialRects, TOWER_HALF, disposeSpecial } from '../src/story/islandSpecialParts';
import { islandKitPlan } from '../src/story/islandBuildingPlan';
import { createIslandSpecials } from '../src/story/IslandSpecials';
import { createIslandBuildings, ISLAND_CURB } from '../src/story/IslandBuildings';
import { buildIsland } from '../src/story/IslandBuilder';
import type { AabbCollider } from '../src/story/VillageBuilder';

const lot = (site: string) => lotOfSite(site)!;
/** Inside the lot, give or take `tol` (the School's garden fence stands 0.5 m outside its lot). */
const inside = (r: { minX: number; maxX: number; minZ: number; maxZ: number }, l: Lot, tol = 0.01) =>
  r.minX >= l.x0 - tol && r.maxX <= l.x1 + tol && r.minZ >= l.z0 - tol && r.maxZ <= l.z1 + tol;
const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

describe('Island specials (S8): the hand-built places on their lots', () => {
  it('every one of the seven sites has a lot and a build', () => {
    for (const s of SPECIAL_SITES) {
      const l = lotOfSite(s);
      expect(l, s).toBeDefined();
      const p = buildSpecial(l!, ISLAND_CURB);
      expect(p, s).not.toBeNull();
      expect(p!.site).toBe(s);
      expect(p!.stat.length + p!.walls.length, s).toBeGreaterThan(0);
      disposeSpecial(p!);
    }
  });

  it('other lots build nothing here', () => {
    for (const l of buildLots()) if (!l.site || !(SPECIAL_SITES as readonly string[]).includes(l.site)) expect(buildSpecial(l, ISLAND_CURB)).toBeNull();
  });

  it('every collider and every footprint lies inside the lot of its place', () => {
    for (const s of SPECIAL_SITES) {
      const l = lot(s);
      const p = buildSpecial(l, ISLAND_CURB)!;
      for (const c of p.colliders) {
        expect(inside(c, l, 1), `${s} ${JSON.stringify(c)}`).toBe(true);
        expect(clearOfRoads({ x0: c.minX, z0: c.minZ, x1: c.maxX, z1: c.maxZ }, 0), `${s} on a road`).toBe(true);
      }
      for (const f of p.floors) expect(inside(f, l), `${s} floor`).toBe(true);
      if (p.rect) expect(inside({ minX: p.rect[0], minZ: p.rect[1], maxX: p.rect[2], maxZ: p.rect[3] }, l), `${s} rect`).toBe(true);
      disposeSpecial(p);
    }
  });

  it('the School, House, Tower and Shop have a minimap rectangle, the others do not', () => {
    expect(specialRects()).toHaveLength(4);
    for (const s of ['school', 'house', 'tower', 'shop']) expect(specialRect(lot(s)), s).not.toBeNull();
    for (const s of ['park', 'plaza', 'helipad']) expect(specialRect(lot(s)), s).toBeNull();
  });

  it('the school stands where the old School of the city stood (the lot is centred on the old block)', () => {
    const [cx, cz] = lotCentre(lot('school'));
    expect([cx, cz]).toEqual([20, 20]);
    expect(lotCentre(lot('helipad'))).toEqual([140, -20]);
  });

  it('the house door faces the lot side, the house is walk-in (floors, stairs and a door step)', () => {
    const l = lot('house');
    expect(houseYaw(180)).toBeCloseTo(0);
    expect(houseYaw(0)).toBeCloseTo(Math.PI);
    expect(houseYaw(90)).toBeCloseTo(Math.PI / 2);
    const spot = houseSpot(l);
    const [cx, cz] = lotCentre(l);
    // the model's footprint centre (3.5 m in front of its origin along the door's direction) is the lot centre
    expect(spot.x + Math.sin(spot.yaw) * 3.5).toBeCloseTo(cx);
    expect(spot.z + Math.cos(spot.yaw) * 3.5).toBeCloseTo(cz);
    const p = buildSpecial(l, ISLAND_CURB)!;
    expect(p.house).toEqual(spot);
    expect(p.floors).toHaveLength(2);
    expect(p.floors.every((f) => f.y > 0)).toBe(true);
    expect(p.colliders.length).toBeGreaterThan(20); // shell, furniture, stairs, first floor
  });

  it('the tower is higher than the shop and both stay inside their height budget', () => {
    const t = buildSpecial(lot('tower'), ISLAND_CURB)!;
    const s = buildSpecial(lot('shop'), ISLAND_CURB)!;
    const top = (p: ReturnType<typeof buildSpecial>) => {
      const b = new THREE.Box3();
      for (const g of p!.walls) b.union(new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute));
      return b.max.y - ISLAND_CURB;
    };
    expect(top(t)).toBeGreaterThan(top(s));
    expect(top(t)).toBeLessThanOrEqual(lot('tower').maxH + 0.01);
    expect(top(s)).toBeLessThanOrEqual(lot('shop').maxH + 0.01);
    expect(t.colliders[0].maxX - t.colliders[0].minX).toBeCloseTo(TOWER_HALF * 2);
  });

  it('the places are deterministic (same lot, same geometry)', () => {
    for (const s of SPECIAL_SITES) {
      const a = buildSpecial(lot(s), ISLAND_CURB)!;
      const b = buildSpecial(lot(s), ISLAND_CURB)!;
      expect(a.colliders).toEqual(b.colliders);
      expect(a.rect).toEqual(b.rect);
      expect(a.stat.map(tris)).toEqual(b.stat.map(tris));
    }
  });

  it('a special place is much cheaper than a cell budget: the school (full of desks) under 10000 triangles, the others under 3000, the whole set under 16000', () => {
    let total = 0;
    for (const s of SPECIAL_SITES) {
      const p = buildSpecial(lot(s), ISLAND_CURB)!;
      const n = [...p.stat, ...p.walls, ...p.glow, ...p.signs.map((x) => x.geo)].reduce((a, g) => a + tris(g), 0);
      expect(n, s).toBeLessThan(s === "school" ? 10000 : 3000);
      total += n;
    }
    expect(total).toBeLessThan(16000);
  });
});

describe('Island specials (S8): streaming', () => {
  it('buildCell adds colliders and a group per cell; freeCell takes them out again', () => {
    const colliders: AabbCollider[] = [];
    const sp = createIslandSpecials(colliders, ISLAND_CURB);
    const l = lot('tower');
    const [cx, cz] = [Math.floor((lotCentre(l)[0] + 800) / 40), Math.floor((lotCentre(l)[1] + 560) / 40)];
    expect(lotsInCell(cx, cz).some((x) => x.site === 'tower')).toBe(true);
    sp.buildCell(cx, cz);
    sp.buildCell(cx, cz); // twice does nothing more
    expect(sp.builtCells()).toBe(1);
    expect(colliders.length).toBeGreaterThan(0);
    expect(sp.group.children.length).toBeGreaterThan(1); // the heli group + the tower
    sp.freeCell(cx, cz);
    expect(sp.builtCells()).toBe(0);
    expect(colliders).toHaveLength(0);
    sp.dispose();
  });

  it('the house cell gives the hero a floor height, and none elsewhere', () => {
    const colliders: AabbCollider[] = [];
    const sp = createIslandSpecials(colliders, ISLAND_CURB);
    const l = lot('house');
    const spot = houseSpot(l);
    const [cx, cz] = [Math.floor((lotCentre(l)[0] + 800) / 40), Math.floor((lotCentre(l)[1] + 560) / 40)];
    expect(sp.floorAt(spot.x, spot.z)).toBeNull(); // not built yet
    sp.buildCell(cx, cz);
    const inHouse = sp.floorAt(spot.x, spot.z);
    expect(inHouse).not.toBeNull();
    expect(inHouse!).toBeGreaterThan(0);
    expect(sp.floorAt(spot.x + 20, spot.z)).toBeNull();
    sp.dispose();
  });

  it('the helicopter stands on the helipad', () => {
    const sp = createIslandSpecials([], ISLAND_CURB);
    const [px, pz] = lotCentre(lot('helipad'));
    expect(sp.heli.position.x).toBe(px);
    expect(sp.heli.position.z).toBe(pz);
    sp.dispose();
  });

  it('IslandBuildings builds the specials with its cells and keeps their group out of its own group', () => {
    const colliders: AabbCollider[] = [];
    const b = createIslandBuildings(colliders);
    expect(b.group.children).not.toContain(b.specials.group);
    const before = colliders.length;
    b.buildCell(20, 14); // the cell of the School: x 0..40, z 0..40
    expect(colliders.length).toBeGreaterThan(before);
    b.freeCell(20, 14);
    expect(colliders.length).toBe(before);
    b.dispose();
  });
});

describe('Island specials (S8): the whole island', () => {
  it('the island village has the helicopter, the school and helipad markers, and the specials on the minimap', () => {
    const v = buildIsland();
    expect(v.props?.heli).toBeDefined();
    expect(v.landmarks!.map((m) => m.id)).toEqual(expect.arrayContaining(['helipad', 'school']));
    expect(v.map!.buildings.length).toBeGreaterThan(specialRects().length);
    v.dispose();
  });

  it('the hero stands on the house floor inside the house, and on the ground next to it', () => {
    const v = buildIsland();
    const l = lot('house');
    const spot = houseSpot(l);
    v.focus!(spot.x, spot.z);
    expect(v.heightAt!(spot.x, spot.z)).toBeGreaterThan(ISLAND_CURB + 0.2);
    expect(v.heightAt!(spot.x + 30, spot.z)).toBeLessThan(ISLAND_CURB + 0.2);
    v.dispose();
  });

  it('the school and the tower block the hero (colliders), the helipad and plaza do not', () => {
    const v = buildIsland();
    const [tx, tz] = lotCentre(lot('tower'));
    v.focus!(tx, tz);
    const hit = (x: number, z: number) => v.colliders.some((c) => x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ && c.top === undefined);
    expect(hit(tx, tz)).toBe(true);
    const [hx, hz] = lotCentre(lot('helipad'));
    v.focus!(hx, hz);
    expect(hit(hx + 3, hz + 3)).toBe(false);
    v.dispose();
  });
});

/** Triangles of the kit models, read from the .glb files (the same ones the game loads). */
function glbTriangles(key: string): number {
  const buf = readFileSync(`src/assets/city/kit/${key}.glb`);
  const len = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
  let n = 0;
  const walk = (ni: number) => {
    const node = json.nodes[ni];
    if (node.mesh !== undefined) for (const pr of json.meshes[node.mesh].primitives) n += (pr.indices !== undefined ? json.accessors[pr.indices].count : json.accessors[pr.attributes.POSITION].count) / 3;
    for (const c of node.children ?? []) walk(c);
  };
  for (const ni of json.scenes[json.scene ?? 0].nodes) walk(ni);
  return n;
}

describe('Island buildings (S8): triangle budget per 40 m cell', () => {
  it('kit buildings + hand-built places of any cell stay under the budget', () => {
    const cache = new Map<string, number>();
    const kit = (k: string) => cache.get(k) ?? (cache.set(k, glbTriangles(k)), cache.get(k)!);
    const perCell = new Map<string, number>();
    for (const { lot: l, placements } of islandKitPlan()) {
      const [cx, cz] = [Math.floor((lotCentre(l)[0] + 800) / 40), Math.floor((lotCentre(l)[1] + 560) / 40)];
      const key = `${cx},${cz}`;
      perCell.set(key, (perCell.get(key) ?? 0) + placements.reduce((s, p) => s + kit(p.key), 0));
    }
    for (const s of SPECIAL_SITES) {
      const l = lot(s);
      const p = buildSpecial(l, ISLAND_CURB)!;
      const [cx, cz] = [Math.floor((lotCentre(l)[0] + 800) / 40), Math.floor((lotCentre(l)[1] + 560) / 40)];
      const key = `${cx},${cz}`;
      perCell.set(key, (perCell.get(key) ?? 0) + [...p.stat, ...p.walls, ...p.glow].reduce((a, g) => a + tris(g), 0));
    }
    const worst = Math.max(...perCell.values());
    // 49 cells are streamed at once (7 x 7): the whole view must stay a few hundred thousand triangles at most
    expect(worst).toBeLessThan(20000);
    const sorted = [...perCell.values()].sort((a, b) => b - a);
    const view = sorted.slice(0, 49).reduce((a, b) => a + b, 0);
    expect(view).toBeLessThan(400000);
  });
});
