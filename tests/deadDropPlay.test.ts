import { describe, expect, it } from 'vitest';
import { StoryDirector, MapUi } from '../src/story/StoryDirector';
import { deadDropAct1 } from '../src/story/episodeDeadDrop';
import { GARAGE } from '../src/story/garageLayout';
import type { Beat, Episode } from '../src/story/types';

/** Runs an episode headless: dialogue auto-advances (the same director the game uses). */
function run(ep: Episode) {
  const st = { ctrl: false, map: null as MapUi | null, objective: '' as string | null, choice: null as { prompt: string; options: string[] } | null };
  const toasts: string[] = [];
  const sd = new StoryDirector(ep, {
    aspect: 1.7,
    callbacks: {
      onControl: (c) => { st.ctrl = c; },
      onObjective: (t) => { st.objective = t; },
      onToast: (t) => toasts.push(t),
      onMap: (m) => { st.map = m; },
      onChoice: (c) => { st.choice = c; },
    },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = sd as any;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { sd.update(0.033); sd.advance(); } };
  const until = (f: () => boolean, max = 120) => { for (let t = 0; t < max; t += 0.033) { step(); if (f()) return true; } return false; };
  return { sd, d, st, toasts, step, until };
}

const mini = (beats: Beat[]): Episode => ({
  id: 't', number: 99, title: 't', summary: '', scene: 'city', startHour: 12, noCheats: true,
  actors: [{ id: 'hero', name: 'Jay', skin: 4, pos: [0, 0], hero: true, kind: 'human_3d' }],
  beats,
});
const car = { at: [0, 0] as [number, number], yaw: 0 };

describe('Dead Drop Act 1 plays through', () => {
  it('Job 1: the title, the talk, control for the car, then the drive to the School gate', () => {
    const { d, st, until, step } = run(deadDropAct1('male'));
    expect(until(() => st.ctrl && (st.objective ?? '').startsWith('Job 1: take the case'))).toBe(true);
    const hero = d.actors.get('hero');
    hero.x = GARAGE.atCar[0];
    hero.z = GARAGE.atCar[1];
    expect(until(() => !!st.map && (st.objective ?? '').startsWith('Job 1: drive'))).toBe(true);
    step(3);
    expect(st.map!.inCar).toBe(true);
    expect(st.map!.goals.length).toBe(1);
  });

  it('a choice waits for a button, then sets the flag and the next car', () => {
    const { sd, d, st, step, until } = run(mini([
      { type: 'choice', prompt: 'Which car?', options: [
        { label: 'Blue', set: ['car', 'blue'], car: { color: 0x2f6fe0, style: 'sports' } },
        { label: 'Grey', set: ['car', 'grey'], car: { color: 0x8a8f98, style: 'sedan' } },
      ] },
      { type: 'toast', text: 'picked' },
      { type: 'wait', seconds: 600 },
    ]));
    step(30);
    expect(st.choice?.options).toEqual(['Blue', 'Grey']);
    expect(d.flags.car).toBeUndefined(); // nothing happens until a button is pressed
    sd.choose(1);
    expect(until(() => st.choice === null, 5)).toBe(true);
    expect(d.flags.car).toBe('grey');
    expect(d.carOverride.style).toBe('sedan');
  });

  it('pursuit: a chaser on the car fills the meter until "They caught you!" and the drive restarts', () => {
    const { st, toasts, until } = run(mini([
      { type: 'drive', objective: 'Run', car, goals: [{ id: 'g', label: 'Far', at: [400, 400], radius: 5 }], chasers: [{ at: [0, 6], speed: 0 }], pursuit: true },
    ]));
    expect(until(() => !!st.map)).toBe(true);
    expect(until(() => toasts.some((t) => t.includes('They caught you')), 20)).toBe(true);
    expect((st.objective ?? '')).toContain('pursuit');
  });

  it('pursuit: chasers that stay far away are lost after 5 seconds', () => {
    const { st, toasts, until } = run(mini([
      { type: 'drive', objective: 'Run', car, goals: [{ id: 'g', label: 'Far', at: [400, 400], radius: 5 }], chasers: [{ at: [150, 150], speed: 0 }], pursuit: true },
    ]));
    expect(until(() => !!st.map)).toBe(true);
    expect(until(() => toasts.includes('You lost them!'), 20)).toBe(true);
    expect((st.objective ?? '')).toContain('lost them');
  });

  it('a goal line and the passenger hints show as toasts', () => {
    const { sd, st, toasts, until } = run(mini([
      { type: 'drive', objective: 'Run', car, goals: [{ id: 'g', label: 'Here', at: [0, -30], radius: 4, line: 'Garage! Straight in.' }], lines: { every: 1, text: ['Hint one'] } },
    ]));
    expect(until(() => !!st.map)).toBe(true);
    expect(until(() => toasts.includes('Hint one'), 10)).toBe(true);
    sd.setMove(0, 1); // full throttle, straight ahead (-Z)
    expect(until(() => toasts.includes('Garage! Straight in.'), 10)).toBe(true);
  });

  it('Job 3 and Job 4 run: Malik, the choice, then the crew and Fang appear and the fight starts', () => {
    const ep = deadDropAct1('female');
    const i = ep.beats.findIndex((b) => b.type === 'time' && b.hour === 23.5);
    ep.beats = ep.beats.slice(i);
    const { sd, d, st, until, step } = run(ep);
    const hero = () => d.actors.get('hero');
    expect(until(() => st.ctrl && (st.objective ?? '').startsWith('Job 3'))).toBe(true);
    hero().x = -260 - 1.2;
    hero().z = -260 + 1.8;
    expect(until(() => !!st.choice, 90)).toBe(true);
    expect(st.choice!.options.length).toBe(2);
    sd.choose(0);
    expect(until(() => st.ctrl && (st.objective ?? '').startsWith('Job 4'))).toBe(true);
    hero().x = -260 + 9;
    hero().z = -260 + 15;
    expect(until(() => d.actors.get('fang').ch.root.visible === true, 30)).toBe(true);
    expect(d.flags.car).toBe('blue');
    step(5);
    expect(d.actors.get('partner').name).toBe('Jay');
  });

  it('Job 4 plays to the end: two fights, the partner\'s car takes out the third, Fang falls, free roam, and the checkpoint says the act is done', () => {
    const ep = deadDropAct1('male', { fromJob: 4, flags: { car: 'blue' } });
    const { sd, d, st, until, step } = run(ep);
    const hero = () => d.actors.get('hero');
    expect(until(() => st.ctrl && (st.objective ?? '').startsWith('Job 4'))).toBe(true);
    hero().x = -260 + 9;
    hero().z = -260 + 15;
    // the player: walk up to the nearest standing foe and hit him
    const ids = ['crew1', 'crew2', 'crew3', 'fang'];
    let guard = 0;
    while (!(st.objective ?? '').startsWith('Free roam') && guard++ < 6000) {
      step();
      const foe = ids.map((i) => d.actors.get(i)).filter((a: { ch: { root: { visible: boolean } }; fall: number }) => a.ch.root.visible && a.fall < 0.5).sort((a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - hero().x, a.z - hero().z) - Math.hypot(b.x - hero().x, b.z - hero().z))[0];
      if (foe && st.ctrl) {
        hero().x = foe.x + 0.9;
        hero().z = foe.z + 0.9;
        sd.attack();
      }
    }
    expect(st.objective ?? '').toContain('Free roam');
    expect(d.actors.get('crew3').fall).toBe(1); // knocked down by the car, not by the hero
    expect(d.storyJob).toBe(5);
    expect(d.flags.car).toBe('blue');
  });
});
