import { describe, it, expect } from 'vitest';
import { buildLots } from '../src/world';
import { ISLAND_KIT_KEYS, NOT_KIT_SITES, islandBuildingRects, islandKitPlan, planLot, yawOfFacing } from '../src/story/islandBuildingPlan';
import { KIT_KEYS } from '../src/story/KitCity';
import { PLACES } from '../src/story/cityPlaces';

const plan = islandKitPlan();

describe('Island buildings (S8): the plan', () => {
  it('every model key the plan uses exists in the kit', () => {
    for (const k of ISLAND_KIT_KEYS) expect(KIT_KEYS, k).toContain(k);
    for (const { placements } of plan) for (const p of placements) expect(ISLAND_KIT_KEYS).toContain(p.key);
  });

  it('is deterministic', () => {
    expect(islandKitPlan()).toEqual(plan);
    for (const l of buildLots()) expect(planLot(l)).toEqual(planLot(l));
  });

  it('there are many buildings, in every built-up district', () => {
    const n = (z: string) => plan.filter((p) => p.lot.zone === z).reduce((s, p) => s + p.placements.length, 0);
    expect(n('downtown')).toBeGreaterThan(80);
    expect(n('industrial')).toBe(20);
    expect(n('port')).toBeGreaterThanOrEqual(4);
    expect(n('villas')).toBeGreaterThan(30);
    expect(n('hills')).toBeGreaterThan(15);
  });

  it('reserved lots and the old places get no kit building', () => {
    for (const { lot, placements } of plan) if (lot.site && NOT_KIT_SITES.includes(lot.site)) expect(placements).toEqual([]);
    for (const p of PLACES) expect(plan.find((x) => x.lot.site === p.id)?.placements).toEqual([]);
  });

  it('every kit building lies inside its own lot (the collider box too) and nothing overlaps', () => {
    const boxes: { id: string; x0: number; z0: number; x1: number; z1: number }[] = [];
    for (const { lot, placements } of plan) {
      for (const p of placements) {
        const h = p.big ? 11 : 5.5;
        expect(p.x - h, lot.id).toBeGreaterThanOrEqual(lot.x0 - 0.01);
        expect(p.x + h, lot.id).toBeLessThanOrEqual(lot.x1 + 0.01);
        expect(p.z - h, lot.id).toBeGreaterThanOrEqual(lot.z0 - 0.01);
        expect(p.z + h, lot.id).toBeLessThanOrEqual(lot.z1 + 0.01);
        boxes.push({ id: lot.id, x0: p.x - h, z0: p.z - h, x1: p.x + h, z1: p.z + h });
      }
    }
    for (let a = 0; a < boxes.length; a++) {
      for (let b = a + 1; b < boxes.length; b++) {
        const p = boxes[a];
        const q = boxes[b];
        expect(p.x0 < q.x1 - 0.01 && q.x0 < p.x1 - 0.01 && p.z0 < q.z1 - 0.01 && q.z0 < p.z1 - 0.01, `${p.id} / ${q.id}`).toBe(false);
      }
    }
  });

  it('yaw follows the lot facing like the old kit blocks (north 0, east -90, south 180, west 90 degrees)', () => {
    expect(yawOfFacing(0)).toBeCloseTo(0);
    expect(yawOfFacing(90)).toBeCloseTo(-Math.PI / 2);
    expect(Math.abs(yawOfFacing(180))).toBeCloseTo(Math.PI);
    expect(yawOfFacing(270)).toBeCloseTo(-3 * Math.PI / 2);
  });

  it('minimap rectangles: one per kit building', () => {
    const count = plan.reduce((s, p) => s + p.placements.length, 0);
    expect(islandBuildingRects().length).toBe(count);
    for (const r of islandBuildingRects()) {
      expect(r[2]).toBeGreaterThan(r[0]);
      expect(r[3]).toBeGreaterThan(r[1]);
    }
  });
});
