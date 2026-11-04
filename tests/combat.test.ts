/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { WEAPONS } from '../src/game/Skins';
import { EPISODES } from '../src/story/episodes';
import { mobVoiceGain, DODGE_IFRAMES, HERO_MAX_HP, HeroTimers, WEAPON_STATS, foeStats, healedAfterFight, inCone, takeDamage, weaponStats } from '../src/story/Combat';

describe('Combat rules', () => {
  it('every weapon has stats; bows are ranged, swords are not', () => {
    expect(WEAPON_STATS.length).toBe(WEAPONS.length);
    WEAPONS.forEach((w, i) => {
      const s = weaponStats(i);
      expect(s.dmg).toBeGreaterThan(0);
      expect(s.cooldown).toBeGreaterThan(0.2);
      expect(s.ranged, w.name).toBe(w.name.includes('Bow'));
    });
  });

  it('a default sword kills a normal foe in 2 hits and a boss in 4', () => {
    const d = weaponStats(0).dmg;
    expect(Math.ceil(foeStats({ id: 'z1' }).hp / d)).toBe(2);
    expect(Math.ceil(foeStats({ id: 'guardian', hits: 4 }).hp / d)).toBe(4);
  });

  it('skeletons and pillagers are archers, zombies are not', () => {
    expect(foeStats({ id: 'sk1' }).ranged).toBe(true);
    expect(foeStats({ id: 'pl2' }).ranged).toBe(true);
    expect(foeStats({ id: 'z1' }).ranged).toBe(false);
  });

  it('the hero can survive several hits and a fight is winnable (foe hits less than hero health / 5)', () => {
    for (const hits of [2, 3, 4]) expect(foeStats({ id: 'x', hits }).dmg * 5).toBeLessThan(HERO_MAX_HP);
  });

  it('inCone: in front yes, behind no, out of reach no', () => {
    expect(inCone(0, 0, 0, 0, 2, 2.3, 0.9)).toBe(true); // facing +Z, foe at +Z
    expect(inCone(0, 0, 0, 0, -2, 2.3, 0.9)).toBe(false);
    expect(inCone(0, 0, 0, 0, 3, 2.3, 0.9)).toBe(false);
    expect(inCone(0, 0, Math.PI, 0, -2, 2.3, 0.9)).toBe(true); // facing -Z
  });

  it('damage never goes below 0 and a won fight heals', () => {
    expect(takeDamage(5, 9)).toBe(0);
    expect(healedAfterFight(10)).toBe(60);
    expect(healedAfterFight(90)).toBe(90);
  });

  it('timers: attack cooldown, dodge i-frames and dodge cooldown', () => {
    const t = new HeroTimers();
    expect(t.canAttack && t.canDodge && t.vulnerable).toBe(true);
    t.startAttack(weaponStats(0));
    expect(t.canAttack).toBe(false);
    t.update(0.6);
    expect(t.canAttack).toBe(true);
    t.startDodge();
    expect(t.vulnerable).toBe(false);
    expect(t.canDodge).toBe(false);
    t.update(DODGE_IFRAMES + 0.01);
    expect(t.vulnerable).toBe(true);
    expect(t.canDodge).toBe(false);
    t.update(1);
    expect(t.canDodge).toBe(true);
  });

  it('mob voices are loud when near, fade out, and silent when far or absent', () => {
    expect(mobVoiceGain(2)).toBe(1);
    expect(mobVoiceGain(10)).toBeGreaterThan(0);
    expect(mobVoiceGain(10)).toBeLessThan(1);
    expect(mobVoiceGain(16)).toBe(0);
    expect(mobVoiceGain(40)).toBe(0);
    expect(mobVoiceGain(Infinity)).toBe(0);
  });

  it('episodes now contain real battles', () => {
    const n = EPISODES.reduce((c, e) => c + e.beats.filter((b) => b.type === 'battle').length, 0);
    expect(n).toBeGreaterThan(25);
  });
});
