/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { PedMind, PANIC_TIME, FLEE_TIME, GREET_COOLDOWN, GREET_TIME, GREET_RANGE, PED_PANIC_SPEED, PED_FLEE_SPEED, type PedPlan } from '../src/story/npcMind';

/** Runs a mind for `seconds` (steps of 0.1 s) with the hero `dist` metres away; returns the plans in order. */
const run = (m: PedMind, from: number, seconds: number, dist: number, walk = 1.3): PedPlan[] => {
  const out: PedPlan[] = [];
  for (let t = from; t < from + seconds; t += 0.1) out.push(m.update(t, dist, walk));
  return out;
};
const seedWhere = (friendly: boolean) => {
  for (let s = 1; s < 200; s++) if (new PedMind(s).friendly === friendly) return s;
  throw new Error('no seed');
};

describe('City pedestrian mind (npcMind.ts)', () => {
  it('strolls happily at its own speed by default', () => {
    const m = new PedMind(seedWhere(false));
    const p = m.update(0, 50, 1.3);
    expect(p).toMatchObject({ state: 'stroll', mood: 'happy', speed: 1.3, away: false, faceHero: false, wave: false });
  });

  it('a scare makes it panic, then flee looking back, then stroll again', () => {
    const m = new PedMind(seedWhere(false));
    m.update(0, 50, 1.3);
    m.scare(1);
    expect(m.update(1.05, 50, 1.3)).toMatchObject({ state: 'panic', mood: 'panic', speed: PED_PANIC_SPEED, away: true });
    expect(m.update(1 + PANIC_TIME - 0.1, 50, 1.3).state).toBe('panic');
    expect(m.update(1 + PANIC_TIME + 0.05, 50, 1.3)).toMatchObject({ state: 'flee', mood: 'flee', speed: PED_FLEE_SPEED, away: true });
    expect(m.update(1 + PANIC_TIME + FLEE_TIME - 0.1, 50, 1.3).state).toBe('flee');
    expect(m.update(1 + PANIC_TIME + FLEE_TIME + 0.1, 50, 1.3)).toMatchObject({ state: 'stroll', mood: 'happy', speed: 1.3, away: false });
  });

  it('a friendly person stops, faces the hero and waves once, then walks on; it does not wave again at once', () => {
    const m = new PedMind(seedWhere(true));
    const plans = run(m, 0, GREET_TIME + 3, GREET_RANGE - 1);
    const first = plans.findIndex((p) => p.state === 'greet');
    expect(first).toBe(0);
    expect(plans[0]).toMatchObject({ speed: 0, faceHero: true, wave: true, mood: 'happy' });
    expect(plans.filter((p) => p.wave).length).toBe(1); // one wave only
    expect(plans[plans.length - 1].state).toBe('stroll'); // and he walks on
    // still standing next to him within the cooldown: no second greeting
    const later = run(m, GREET_TIME + 3, GREET_COOLDOWN - GREET_TIME - 5, GREET_RANGE - 1);
    expect(later.some((p) => p.state === 'greet')).toBe(false);
  });

  it('an unfriendly person never greets', () => {
    const m = new PedMind(seedWhere(false));
    expect(run(m, 0, 60, 2).some((p) => p.state === 'greet' || p.wave)).toBe(false);
  });

  it('nobody greets a hero who is far away', () => {
    const m = new PedMind(seedWhere(true));
    expect(run(m, 0, 20, GREET_RANGE + 5).some((p) => p.state === 'greet')).toBe(false);
  });

  it('now and then a person stops and waits for a few seconds, and then walks on', () => {
    let waits = 0;
    for (let s = 1; s <= 40; s++) {
      const plans = run(new PedMind(s), 0, 400, 80);
      const w = plans.filter((p) => p.state === 'wait');
      if (w.length) {
        waits++;
        expect(w[0]).toMatchObject({ mood: 'wait', speed: 0, away: false });
        expect(plans[plans.length - 1].state === 'stroll' || plans[plans.length - 1].state === 'wait').toBe(true);
      }
    }
    expect(waits).toBeGreaterThan(5);
  });

  it('a scare overrides greeting and waiting', () => {
    const m = new PedMind(seedWhere(true));
    expect(m.update(0, 2, 1.3).state).toBe('greet');
    m.scare(0.5);
    expect(m.update(0.6, 2, 1.3)).toMatchObject({ state: 'panic', wave: false });
  });

  it('is deterministic: the same seed always behaves the same', () => {
    const a = run(new PedMind(7), 0, 200, 80).map((p) => p.state).join();
    const b = run(new PedMind(7), 0, 200, 80).map((p) => p.state).join();
    expect(a).toBe(b);
  });
});
