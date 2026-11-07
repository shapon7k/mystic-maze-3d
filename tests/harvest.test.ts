import { describe, it, expect } from 'vitest';
import { EPISODES } from '../src/story/episodes';
import { SOUNDS } from '../src/game/Sounds';

describe('The Harvest Road (Season 2)', () => {
  const hr = EPISODES.filter((e) => e.id.startsWith('hr'));

  it('has the prologue and five levels, in order, in one story group', () => {
    expect(hr.map((e) => e.id)).toEqual(['hr0', 'hr1', 'hr2', 'hr3', 'hr4', 'hr5']);
    expect(new Set(hr.map((e) => e.group)).size).toBe(1);
    expect(hr.map((e) => e.number)).toEqual([15, 16, 17, 18, 19, 20]);
  });

  it('uses no hostile Minecraft mob kinds (only people and farm animals) and only bundled sounds', () => {
    for (const ep of hr) {
      for (const a of ep.actors) expect(['human', 'cow', 'sheep', 'pig'].includes(a.kind ?? 'human')).toBe(true);
      for (const b of ep.beats) {
        if (b.type === 'sfx' || (b.type === 'music' && b.name)) expect((b as { name: string }).name in SOUNDS).toBe(true);
        if (b.type === 'anim' && b.sfx) expect(b.sfx in SOUNDS).toBe(true);
      }
    }
  });

  it('every fight foe is a hidden or placed actor of the episode, and each episode ends with an end beat', () => {
    for (const ep of hr) {
      const ids = new Set(ep.actors.map((a) => a.id));
      for (const b of ep.beats) if (b.type === 'battle') b.foes.forEach((f) => expect(ids.has(f.id)).toBe(true));
      expect(ep.beats[ep.beats.length - 1].type).toBe('end');
    }
  });
});
