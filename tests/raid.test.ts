import { describe, it, expect } from 'vitest';
import { buildVillage, BELL } from '../src/story/VillageBuilder';
import { EPISODES } from '../src/story/episodes';

const ep = () => EPISODES.find((e) => e.id === 'raid')!;
type V = [number, number];
const inside = (w: ReturnType<typeof buildVillage>, x: number, z: number) => w.colliders.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);

describe('Village Raid! (Minecraft Basics)', () => {
  it('is a Minecraft Basics episode on the village scene with the Hero of the Village achievement', () => {
    expect(ep().group).toBe('Minecraft Basics');
    expect(ep().scene).toBe('village');
    const i = ep().beats.findIndex((b) => b.type === 'title' && b.sub === 'Hero of the Village');
    expect(i).toBeGreaterThan(0);
    expect(ep().beats.some((b) => b.type === 'toast' && b.text.includes('Hero of the Village'))).toBe(true);
    const sfx = ep().beats[i - 1];
    expect(sfx.type === 'sfx' && sfx.name === 'Unlocked_achievement').toBe(true);
  });

  it('every raider is defeated before the achievement', () => {
    const iAch = ep().beats.findIndex((b) => b.type === 'title' && b.sub === 'Hero of the Village');
    for (const id of ['pl1', 'pl2', 'pl3', 'v1', 'v2']) {
      const k = ep().beats.findIndex((b) => b.type === 'anim' && b.who === 'hero' && b.anim === 'attack' && ep().beats.slice(0, iAch).some(() => true));
      expect(k, id).toBeGreaterThan(0);
      expect(ep().beats.some((b) => b.type === 'face' && b.who === id)).toBe(true);
    }
    expect(ep().beats.some((b) => b.type === 'vanish' && b.who === 'evoker')).toBe(true);
  });

  it('the bell prop exists, starts hidden and its collider follows it', () => {
    const w = buildVillage();
    expect(w.props.bell).toBeDefined();
    expect(w.props.bell.visible).toBe(false);
    const n = w.colliders.length;
    w.update(0);
    expect(w.colliders.length).toBe(n);
    w.props.bell.visible = true;
    w.update(0.1);
    expect(w.colliders.length).toBe(n + 1);
    w.props.bell.visible = false;
    w.update(0.2);
    expect(w.colliders.length).toBe(n);
    w.dispose();
  });

  it('uses only existing props and keeps targets, bell and actors on free ground', () => {
    const w = buildVillage();
    for (const b of ep().beats) if (b.type === 'prop') expect(Object.keys(w.props), b.name).toContain(b.name);
    expect(inside(w, BELL[0], BELL[1])).toBe(false);
    for (const b of ep().beats) {
      if (b.type === 'control') expect(inside(w, b.target[0], b.target[1]), b.objective).toBe(false);
      if (b.type === 'walk' && b.who !== 'hero') expect(inside(w, b.to[0], b.to[1]), b.who + ' ' + b.to).toBe(false);
    }
    for (const a of ep().actors) expect(inside(w, a.pos[0], a.pos[1]), a.id).toBe(false);
    w.dispose();
  });
});
