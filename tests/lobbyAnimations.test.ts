import { describe, it, expect } from 'vitest';
import { LOBBY_ANIMS, LOBBY_GROUPS } from '../src/story/lobbyAnimations';
import { NPC_CLIP_NAMES, NPC_SPEED } from '../src/story/npcAnimations';
import { RUN_CLIP, WALK_CLIP } from '../src/story/walkRunClips';

/** The clips of the Jack pack (HumanModel) that the Lobby may play. */
const PACK_CLIPS = ['Idle', 'Walk', 'Run', 'Jump', 'Crouch_Idle', 'Sit', 'Attack_Punch_Combo', 'Attack_Kick', 'Attack_Heavy_Swing', 'Hit_React', 'Death', 'Wave'];

describe('Lobby animation list (ANIM tab)', () => {
  it('has unique ids and labels, and every entry is in a known group', () => {
    const ids = LOBBY_ANIMS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const labels = LOBBY_ANIMS.map((a) => a.label);
    expect(new Set(labels).size).toBe(labels.length);
    const groups = LOBBY_GROUPS.map((g) => g.id);
    for (const a of LOBBY_ANIMS) expect(groups, a.id).toContain(a.group);
    for (const g of LOBBY_GROUPS) expect(LOBBY_ANIMS.some((a) => a.group === g.id), g.id).toBe(true);
  });

  it('shows only clips that exist: the Jack pack, or the NPC pack for the entries marked npc', () => {
    for (const a of LOBBY_ANIMS) {
      if (a.npc) {
        expect(NPC_CLIP_NAMES as string[], a.id).toContain(a.clip);
        expect(a.group, a.id).toBe('npc');
      } else {
        expect(PACK_CLIPS, a.id).toContain(a.clip);
      }
    }
  });

  it('offers all 8 NPC animations, each once', () => {
    const shown = LOBBY_ANIMS.filter((a) => a.npc).map((a) => a.clip);
    expect([...shown].sort()).toEqual([...NPC_CLIP_NAMES].sort());
  });

  it('loops run in place at the speed their clip was authored for, so the feet match', () => {
    const byId = (id: string) => LOBBY_ANIMS.find((a) => a.id === id)!;
    expect(byId('idle').loop!.speed).toBe(0);
    expect(byId('walk').loop!.speed).toBe(WALK_CLIP.speed);
    expect(byId('run').loop!.speed).toBe(RUN_CLIP.speed);
    expect(byId('npc_happy').loop).toEqual({ speed: NPC_SPEED.NPC_HappyWalk, mood: 'happy' });
    expect(byId('npc_panic').loop).toEqual({ speed: NPC_SPEED.NPC_PanicRun, mood: 'panic' });
    expect(byId('npc_lookback').loop).toEqual({ speed: NPC_SPEED.NPC_LookBackRun, mood: 'flee' });
    expect(byId('npc_waiting').loop).toEqual({ speed: 0, mood: 'wait' });
    expect(byId('npc_defensive').loop).toEqual({ speed: 0, mood: 'defend' });
    expect(byId('crouch').loop).toEqual({ speed: 0, crouch: true });
  });

  it('plays the fight, wave and fall clips once (they have no loop)', () => {
    for (const id of ['wave', 'jump', 'sit', 'punch', 'kick', 'swing', 'hit', 'fall', 'npc_wave', 'npc_jump', 'npc_kicks']) {
      expect(LOBBY_ANIMS.find((a) => a.id === id)!.loop, id).toBeUndefined();
    }
  });
});
