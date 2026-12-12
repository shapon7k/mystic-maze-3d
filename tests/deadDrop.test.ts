// (imports below are hoisted)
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

import { validateSave, resumeEpisode } from '../src/game/saveGame';

describe('Dead Drop save and resume', () => {
  const base = { v: 1, savedAt: 1, x: -250, z: -249, yaw: 0, hour: 23.5, cash: 0, stars: 0, car: null };
  it('the save keeps the story job and the flags, and drops junk', () => {
    const ok = validateSave({ ...base, story: { job: 3, flags: { car: 'grey', bad: 5 } } })!;
    expect(ok.story).toEqual({ job: 3, flags: { car: 'grey' } });
    expect(validateSave({ ...base, story: { job: 'x' } })!.story).toBeUndefined();
    expect(validateSave(base)!.story).toBeUndefined();
  });
  it('Continue in the middle of the act resumes at that job; a finished act is free roam', () => {
    const mid = resumeEpisode(validateSave({ ...base, story: { job: 4, flags: { car: 'blue' } } })!);
    expect(mid.beats.some((b) => b.type === 'toast' && b.text.startsWith('Job 4'))).toBe(true);
    expect(mid.beats.some((b) => b.type === 'toast' && b.text.startsWith('Job 3'))).toBe(false);
    expect(mid.beats.some((b) => b.type === 'flag' && b.set?.[1] === 'blue')).toBe(true);
    const done = resumeEpisode(validateSave({ ...base, story: { job: 5, flags: {} } })!);
    expect(done.beats.some((b) => b.type === 'toast' && b.text.startsWith('Job'))).toBe(false);
  });
  it('every job ends with a checkpoint for the next one', () => {
    const jobs = deadDropAct1().beats.filter((b) => b.type === 'checkpoint').map((b) => (b as { job: number }).job);
    expect(jobs).toEqual([2, 3, 4, 5]);
  });
});
