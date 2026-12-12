/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ActorDef, Beat, Episode, Shot, Vec2 } from './types';
import { GARAGE } from './garageLayout';
import { CITY_SFX } from './episodeCityFree';
import { HERO_MODELS } from './heroChoice';
import type { HumanModelKind } from './HumanModel';

/**
 * DEAD DROP, ACT 1 "The Drop": jobs 1 to 4 of Story/dead-drop-full-story.md (story in Story/city-heist.md).
 *
 *   Job 1  Night Shift      the Depot yard (in front of the Car Garage): Mia gives the case, walk to the car, drive to the School gate
 *   Job 2  Wrong Drop       chase: two black cars follow the courier car from the School back to the Car Garage (`drive` with `chasers`)
 *   Job 3  What's Inside    in the garage: Malik opens the case (a ledger), the talk
 *   Job 4  Street Tax       outside the garage: Fang and his crew block the street, a real fist fight (`battle`)
 * Then free roam (`roam`), so the game goes on after the act. The map has no separate Depot building, so the Depot yard is the spot in front of
 * the Car Garage where Mia stands; the camera shots of the doc map to the shot kinds of types.ts: Establishing = crane / orbit, Two-shot = two,
 * Close-up = close, Over-shoulder = two (from the other side), Chase = action, Follow / Drive = follow.
 *
 * The player picks Jay or Lena (heroChoice.ts); the other one is the PARTNER (id 'partner', a passenger in the car, then standing in the garage).
 * Lines are written without gendered words so they fit both.
 */

export const DEAD_DROP_ID = 'dead-drop-1';

const SCHOOL_GATE: Vec2 = [20, 2.2];
const [CX, CZ] = GARAGE.center;
/** Where the car stops in front of the garage after the chase. */
const GARAGE_FRONT: Vec2 = [CX + 7, CZ + 14];
const BLUE_CAR = { color: 0x2f6fe0, style: 'sports' as const };
const GREY_CAR = { color: 0x8a8f98, style: 'sedan' as const };
const MALIK_AT: Vec2 = [CX - 3, CZ - 2];
const INSIDE: Vec2 = [CX - 1.2, CZ + 1.8];
const FANG_AT: Vec2 = [CX + 9, CZ + 22];
const CREW_AT: Vec2[] = [
  [CX + 5, CZ + 21],
  [CX + 13, CZ + 21],
  [CX + 9, CZ + 25],
];

const sfx = (name: string, volume?: number): Beat => ({ type: 'sfx', name, volume });

/** The last job of Act 1: a saved game whose `story.job` is 1..ACT1_LAST_JOB resumes at that job; 5 = the act is done (free roam). */
export const ACT1_LAST_JOB = 4;

/** Where the hero stands when a resumed act starts at job n. */
/** The hour of day each job starts at (24-hour clock). */
const JOB_HOUR: Record<number, number> = { 1: 22.67, 2: 23.08, 3: 23.5, 4: 0.17 };
const JOB_START: Record<number, Vec2> = { 1: GARAGE.start, 2: SCHOOL_GATE, 3: GARAGE_FRONT, 4: INSIDE };

export function deadDropAct1(model: HumanModelKind = 'male', opts: { fromJob?: number; flags?: Record<string, string> } = {}): Episode {
  const hero = HERO_MODELS[model];
  const partner = model === 'male' ? HERO_MODELS.female : HERO_MODELS.male;

  const actors: ActorDef[] = [
    { id: 'hero', name: hero.name, skin: 4, pos: JOB_START[Math.max(1, Math.min(ACT1_LAST_JOB, opts.fromJob ?? 1))], yaw: Math.PI, hero: true, kind: hero.kind },
    { id: 'partner', name: partner.name, skin: 1, pos: INSIDE, yaw: Math.PI, kind: partner.kind, hidden: true },
    { id: 'mia', name: 'Mia', skin: 1, kind: 'human_3d_f2', pos: GARAGE.mia, yaw: Math.PI * 0.75 },
    { id: 'malik', name: 'Malik', skin: 3, kind: 'human_3d', pos: MALIK_AT, yaw: 0, hidden: true },
    { id: 'fang', name: 'Fang', skin: 0, kind: 'human_3d', pos: FANG_AT, yaw: Math.PI, hidden: true, scale: 1.1 },
    ...CREW_AT.map((pos, i): ActorDef => ({ id: `crew${i + 1}`, name: 'Velvet Dog', skin: 0, kind: 'human_3d', pos, yaw: Math.PI, hidden: true })),
  ];

  /** The hero speaks (a close-up unless the same speaker just spoke). */
  const H = (text: string, shot?: Shot): Beat => ({ type: 'say', who: 'hero', text, shot });
  /** The partner speaks while riding in the car (hidden): the camera stays on the hero. */
  const PC = (text: string): Beat => ({ type: 'say', who: 'partner', text, shot: { kind: 'follow', on: 'hero' } });
  /** The partner speaks standing beside the hero. */
  const P = (text: string, shot?: Shot): Beat => ({ type: 'say', who: 'partner', text, shot });
  const S = (who: string, text: string, shot?: Shot): Beat => ({ type: 'say', who, text, shot });
  const two = (a: string, b: string): Shot => ({ kind: 'two', a, b });

  const job1: Beat[] = [
    { type: 'cam', shot: { kind: 'crane', at: GARAGE.center, from: 14, to: 40, seconds: 5 } },
    { type: 'title', text: 'Dead Drop', sub: 'Block City, 10:40 PM', seconds: 3 },
    S('mia', 'Last one tonight, I promise. Sealed case, no signature, School gate by eleven.', two('mia', 'hero')),
    H('At night? The School is closed.', two('hero', 'mia')),
    S('mia', 'The customer pays triple. Triple! Do not ask what is in it.', two('mia', 'hero')),
    H('I was not going to.'),
    S('mia', 'You were. Go.'),
    { type: 'cam', shot: { kind: 'follow', on: 'hero' } },
    { type: 'toast', text: 'Job 1: Night Shift' },
    { type: 'control', objective: 'Job 1: take the case to the blue car', target: GARAGE.atCar, radius: 1.8 },
    sfx(CITY_SFX.carDoor, 0.8),
    sfx(CITY_SFX.engine, 0.8),
    PC('Triple pay for a closed school. Either it is a gift or it is a trap.'),
    H('You always pick the trap.', { kind: 'follow', on: 'hero' }),
    PC('I am usually right.'),
    {
      type: 'drive',
      objective: 'Job 1: drive to the School gate',
      car: { at: GARAGE.car as Vec2, yaw: GARAGE.carYaw, color: 0x2f6fe0, prop: 'garageCar' },
      goals: [{ id: 'school-gate', label: 'School gate', at: SCHOOL_GATE, radius: 5, line: 'The School is dark. One car waits at the corner.' }],
    },
    { type: 'cam', shot: { kind: 'orbit', on: 'hero', speed: 0.18 } },
    PC('Do not look. Black car, left corner, engine running.'),
    H('Of course there is.', { kind: 'close', on: 'hero' }),
    sfx(CITY_SFX.missionComplete),
    { type: 'toast', text: 'The contact never showed. Someone else did.' },
    { type: 'checkpoint', job: 2 },
  ];

  // ---------------------------------------------------------------- Job 2: Wrong Drop
  const job2: Beat[] = [
    { type: 'time', hour: 23.08, seconds: 2 },
    { type: 'toast', text: 'Job 2: Wrong Drop' },
    H('They are getting out.', { kind: 'close', on: 'hero' }),
    PC('Drive. Now. Left on the next street, then follow the lights.'),
    {
      type: 'drive',
      again: true,
      objective: 'Job 2: lose the black cars, reach the Car Garage',
      car: { at: SCHOOL_GATE, yaw: 0 },
      chasers: [
        { at: [34, -8], speed: 13 },
        { at: [6, -10], speed: 12 },
      ],
      lines: {
        every: 12,
        text: [
          'Stay off the main road, they cannot turn that fast.',
          'I am not turning fast either!',
          'Then do not turn, go straight through the alley.',
          'Do not brake! Use the bends.',
        ],
      },
      ordered: true,
      pursuit: true,
      goals: [
        { id: 'w1', label: 'Alley behind the School', at: [-30, -60], radius: 9, line: 'Left! Take the alley behind the bakery.' },
        { id: 'w2', label: 'Back streets', at: [-130, -150], radius: 10, line: 'Teacher Rose is waving from the School window... keep going!' },
        { id: 'garage', label: 'Car Garage', at: GARAGE_FRONT, radius: 6, line: 'Garage! Straight in.' },
      ],
    },
    sfx(CITY_SFX.carDoor, 0.8),
    S('hero', 'We lost them. For now.', { kind: 'close', on: 'hero' }),
    { type: 'toast', text: 'Teacher Rose: "Take it somewhere that is not a school. Malik\'s garage. Quickly."' },
    { type: 'checkpoint', job: 3 },
    sfx(CITY_SFX.missionComplete),
  ];

  // ---------------------------------------------------------------- Job 3: What's Inside
  const job3: Beat[] = [
    { type: 'time', hour: 23.5, seconds: 2 },
    { type: 'toast', text: 'Job 3: What\'s Inside' },
    { type: 'appear', who: 'malik', at: MALIK_AT },
    { type: 'appear', who: 'partner', at: [INSIDE[0] + 1.6, INSIDE[1] - 0.6] },
    { type: 'control', objective: 'Job 3: bring the case to Malik in the garage', target: INSIDE, radius: 2.2 },
    { type: 'face', who: 'malik', toward: 'hero' },
    { type: 'face', who: 'hero', toward: 'malik' },
    S('malik', 'This lock is military grade. Who gave you this?', two('malik', 'hero')),
    H('A dispatcher who loves money.', two('hero', 'malik')),
    S('malik', 'Hold the lamp... (click) Huh.', two('malik', 'hero')),
    { type: 'cam', shot: { kind: 'close', on: 'malik' } },
    P('A book. All this for a book?', two('partner', 'hero')),
    S('malik', 'Dates. Amounts. Names. This is not a delivery, this is a bomb.', { kind: 'close', on: 'malik' }),
    H('Whose names?', { kind: 'close', on: 'hero' }),
    S('malik', 'Everyone\'s. Look: Mayor Hale. Vera Okoro. Captain Ruiz.', { kind: 'close', on: 'malik' }),
    P('Then we need to give it to someone who can print it.', two('partner', 'hero')),
    S('malik', 'Or burn it and go back to being couriers.', { kind: 'close', on: 'malik' }),
    H('They already chased us. We are not couriers anymore.', { kind: 'close', on: 'hero' }),
    S('malik', 'Take the blue one for speed or the grey one for staying invisible. I will keep the other safe.', two('malik', 'hero')),
    { type: 'choice', prompt: 'Malik: "Which car do you want?"', options: [
      { label: 'Blue: faster', set: ['car', 'blue'], car: { color: 0x2f6fe0, style: 'sports' } },
      { label: 'Grey: stays unnoticed', set: ['car', 'grey'], car: { color: 0x8a8f98, style: 'sedan' } },
    ] },
    { type: 'toast', text: 'You know what the case is. Now the whole city does not.' },
    { type: 'checkpoint', job: 4 },
    sfx(CITY_SFX.missionComplete),
  ];

  // ---------------------------------------------------------------- Job 4: Street Tax
  const job4: Beat[] = [
    { type: 'time', hour: 0.17, seconds: 2 },
    { type: 'toast', text: 'Job 4: Street Tax' },
    { type: 'give', who: 'hero', weapon: 0, toast: 'Fists and a bat: tap ATTACK, DODGE to roll away' },
    { type: 'control', objective: 'Job 4: leave the garage, the street is blocked', target: [CX + 9, CZ + 15], radius: 2.5 },
    { type: 'appear', who: 'crew1' },
    { type: 'appear', who: 'crew2' },
    { type: 'appear', who: 'crew3' },
    { type: 'appear', who: 'fang' },
    { type: 'cam', shot: { kind: 'wide', at: [CX + 9, CZ + 20] } },
    S('fang', 'Street tax. Anyone driving a car like that pays double.', two('fang', 'hero')),
    H('We are couriers. We do not have double.', two('hero', 'fang')),
    S('fang', 'Then you have the case. The Dogs hear things.', two('fang', 'hero')),
    P('What things?', two('partner', 'fang')),
    S('fang', 'That you are carrying the Mayor\'s secrets. Hand it over and I will let you walk.', two('fang', 'hero')),
    H('I will pass.', { kind: 'close', on: 'hero' }),
    sfx(CITY_SFX.fight, 0.6),
    { type: 'battle', foes: [{ id: 'crew1', hits: 3 }, { id: 'crew2', hits: 3 }] },
    // the partner stays at the wheel and takes the third one out of the fight
    P('Third one is mine. Hold on!', { kind: 'close', on: 'hero' }),
    { type: 'carBlock', who: 'crew3', from: [CX - 14, CZ + 26], color: 0x2f6fe0, seconds: 2 },
    P('Now Fang. Watch his left!', { kind: 'action', a: 'hero', b: 'fang' }),
    { type: 'battle', foes: [{ id: 'fang', hits: 5 }] },
    S('fang', 'The Dogs do not forget this. Take your book. The Syndicate will not be as polite.', { kind: 'close', on: 'fang' }),
    { type: 'vanish', who: 'fang' },
    { type: 'cam', shot: { kind: 'follow', on: 'hero' } },
    P('We need somewhere to hide. Not the garage, they know the garage.'),
    { type: 'checkpoint', job: 5 },
    sfx(CITY_SFX.missionComplete),
    { type: 'toast', text: 'Fang let you go. Vera Okoro will not. End of Act 1: free roam.' },
  ];
  const tail: Beat[] = [
    { type: 'roam', objective: 'Free roam: explore the city', car: { at: GARAGE.car as Vec2, yaw: GARAGE.carYaw, color: 0x2f6fe0, prop: 'garageCar' } },
    { type: 'end', text: 'See you!', sub: '' },
  ];

  const from = Math.max(1, Math.min(ACT1_LAST_JOB, opts.fromJob ?? 1));
  const jobs = [job1, job2, job3, job4];
  // a resumed act: set the saved choices first, bring the partner back and start at the job's own beats (the clock, the toast)
  const resume: Beat[] = [];
  if (from > 1) {
    const car = opts.flags?.car === 'grey' ? GREY_CAR : opts.flags?.car === 'blue' ? BLUE_CAR : undefined;
    for (const [k, v] of Object.entries(opts.flags ?? {})) resume.push({ type: 'flag', set: [k, v], car: k === 'car' ? car : undefined });
    if (from >= 3) resume.push({ type: 'appear', who: 'partner', at: [INSIDE[0] + 1.6, INSIDE[1] - 0.6] });
    if (from >= 4) resume.push({ type: 'appear', who: 'malik', at: MALIK_AT });
  }
  const beats: Beat[] = [
    { type: 'hold', who: 'hero', item: 'none' },
    { type: 'music', name: 'BG1', volume: 0.2 },
    ...resume,
    ...jobs.slice(from - 1).flat(),
    ...tail,
  ];

  return {
    id: DEAD_DROP_ID,
    number: 30,
    group: 'City',
    label: 'DEAD DROP · ACT 1',
    title: 'Dead Drop: The Drop',
    summary: 'Act 1 of Dead Drop: a night delivery goes wrong, a chase, a ledger and a street fight.',
    scene: 'city',
    startHour: JOB_HOUR[Math.max(1, Math.min(ACT1_LAST_JOB, opts.fromJob ?? 1))],
    noCheats: true,
    minLight: 0.62,
    standalone: true,
    actors,
    beats,
  };
}
