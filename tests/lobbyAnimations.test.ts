import { describe, it, expect } from 'vitest';
import { LOBBY_ANIMS, LOBBY_ANIM_GROUPS } from '../src/story/lobbyAnimations';

/** The list of animations the Lobby ANIM tab shows (src/story/lobbyAnimations.ts). */
describe('Lobby animations', () => {
  it('every animation has a unique id and a label', () => {
    const ids = LOBBY_ANIMS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of LOBBY_ANIMS) expect(a.label.length, a.id).toBeGreaterThan(0);
  });

  it('every animation is in a known group, and every group has animations', () => {
    for (const a of LOBBY_ANIMS) expect(LOBBY_ANIM_GROUPS, a.id).toContain(a.group);
    for (const g of LOBBY_ANIM_GROUPS) expect(LOBBY_ANIMS.some((a) => a.group === g), g).toBe(true);
  });

  it('a one-shot animation names its clip; a moving one has a speed', () => {
    for (const a of LOBBY_ANIMS) {
      if (a.kind === 'once') expect(a.clip, a.id).toBeTruthy();
      if (a.kind === 'move') expect(a.speed ?? 0, a.id).toBeGreaterThan(0);
    }
  });

  it('shows the basics: idle, walk, run, jump, wave and the fight moves', () => {
    const ids = LOBBY_ANIMS.map((a) => a.id);
    for (const id of ['idle', 'walk', 'run', 'jump', 'wave', 'punch', 'kick', 'swing', 'hit', 'death']) expect(ids, id).toContain(id);
  });

  it('the NPC wave is the basic Wave and the side kicks are a FIGHT action, with the character pack\'s clips as fallback', () => {
    const wave = LOBBY_ANIMS.find((a) => a.id === 'wave')!;
    expect([wave.group, wave.clip, wave.fallback]).toEqual(['BASIC', 'NPC_Wave', 'Wave']);
    const kicks = LOBBY_ANIMS.find((a) => a.id === 'side-kicks')!;
    expect([kicks.group, kicks.clip, kicks.fallback]).toEqual(['FIGHT', 'NPC_SideKicks', 'Attack_Kick']);
    expect(LOBBY_ANIMS.some((a) => a.group === 'NPC' && (a.clip === 'NPC_Wave' || a.clip === 'NPC_SideKicks'))).toBe(false);
  });

  it('the NPC group keeps the other 6 NPC animations', () => {
    const npc = LOBBY_ANIMS.filter((a) => a.group === 'NPC');
    expect(npc.length).toBe(6);
    // the five that move / stand are chosen by the NPC mood, the one-shot by its NPC_ clip
    expect(npc.filter((a) => a.mood).map((a) => a.mood).sort()).toEqual(['defend', 'flee', 'happy', 'panic', 'wait']);
    expect(npc.filter((a) => a.kind === 'once').map((a) => a.clip)).toEqual(['NPC_JumpUp']);
  });

  it('only the NPC animations need an NPC mood', () => {
    for (const a of LOBBY_ANIMS) if (a.mood) expect(a.group, a.id).toBe('NPC');
  });

  it('a slow clip that is much longer than the default pause repeats on its own timer', () => {
    for (const id of ['death', 'sit', 'npc-jump', 'side-kicks']) expect(LOBBY_ANIMS.find((a) => a.id === id)?.every, id).toBeGreaterThan(0);
  });
});
