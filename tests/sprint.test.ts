/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { CityDirector, SPRINT_MUL } from '../src/story/CityDirector';
import { cityRoamEpisode } from '../src/story/episodeCityFree';

/** RUN / SPRINT button: `setSprint(true)` makes the walking hero SPRINT_MUL times faster, `setSprint(false)` gives the normal speed back. */
describe('City: RUN / sprint button', () => {
  it('walks SPRINT_MUL times faster while RUN is on, and at normal speed again when it is off', () => {
    const dir = new CityDirector(cityRoamEpisode(), { aspect: 1.7 });
    try {
      dir.update(0.05); // free roam begins: the player has the hero
      expect(dir.controlling).toBe(true);
      dir.setMove(0, 1); // stick forward
      const run = (frames: number) => {
        const a = dir.heroPosition;
        for (let i = 0; i < frames; i++) dir.update(0.05);
        const b = dir.heroPosition;
        return Math.hypot(b.x - a.x, b.z - a.z);
      };
      run(2); // settle
      const walk = run(10);
      expect(walk).toBeGreaterThan(2); // he really moves (about 6.5 m/s in free roam)
      expect((dir as unknown as { sprintActive(): boolean }).sprintActive()).toBe(false); // the Sprint clip only plays while RUN is on
      dir.setSprint(true);
      expect(dir.isSprinting).toBe(true);
      expect((dir as unknown as { sprintActive(): boolean }).sprintActive()).toBe(true);
      const sprint = run(10);
      expect(sprint / walk).toBeGreaterThan(SPRINT_MUL - 0.05);
      expect(sprint / walk).toBeLessThan(SPRINT_MUL + 0.05);
      dir.setSprint(false);
      const again = run(10);
      expect(again / walk).toBeGreaterThan(0.95);
      expect(again / walk).toBeLessThan(1.05);
    } finally {
      dir.dispose();
    }
  });
});
