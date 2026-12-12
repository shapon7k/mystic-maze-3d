import { describe, expect, it } from 'vitest';
import { deadDropAct1, DEAD_DROP_ID } from '../src/story/episodeDeadDrop';
import { getEpisode } from '../src/story/episodes';

describe('Dead Drop Act 1', () => {
  it('is found by id and is a City episode', () => {
    const ep = getEpisode(DEAD_DROP_ID)!;
    expect(ep.scene).toBe('city');
    expect(ep.standalone).toBe(true);
  });
  it('uses only existing actors in its beats', () => {
    const ep = deadDropAct1('male');
    const ids = new Set(ep.actors.map((a) => a.id));
    for (const b of ep.beats) {
      const who = (b as { who?: string }).who;
      if (who) expect(ids.has(who), `${b.type} ${who}`).toBe(true);
      if (b.type === 'battle') for (const f of b.foes) expect(ids.has(f.id)).toBe(true);
    }
  });
  it('swaps hero and partner for Lena', () => {
    const ep = deadDropAct1('female');
    expect(ep.actors.find((a) => a.id === 'hero')!.name).toBe('Lena');
    expect(ep.actors.find((a) => a.id === 'partner')!.name).toBe('Jay');
  });
  it('has the four jobs, the chase and ends in free roam', () => {
    const ep = deadDropAct1();
    const toasts = ep.beats.filter((b) => b.type === 'toast').map((b) => (b as { text: string }).text);
    for (const j of ['Job 1', 'Job 2', 'Job 3', 'Job 4']) expect(toasts.some((t) => t.startsWith(j))).toBe(true);
    expect(ep.beats.some((b) => b.type === 'drive' && !!b.chasers?.length)).toBe(true);
    expect(ep.beats.filter((b) => b.type === 'battle').length).toBe(2);
    expect(ep.beats.some((b) => b.type === 'roam')).toBe(true);
  });
});
