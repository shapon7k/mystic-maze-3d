/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Episode } from '../story/types';
import { cityRoamEpisode, CITY_ROAM_ID } from '../story/episodeCityFree';
import { deadDropAct1, ACT1_LAST_JOB } from '../story/episodeDeadDrop';
import { getHeroModel } from '../story/heroChoice';

/**
 * GAME MODE: the game keeps itself. Wherever the player stops (the Exit button, the home button, a phone call, the app is closed or killed),
 * "Continue" on the main menu puts him back there. The state is a small JSON in localStorage (`SAVE_KEY`), written every 2 s while he plays and
 * when the page is hidden or closed (App.tsx), read when he taps Continue.
 *
 * What is kept: where the hero stands (also when he was in a car or an aircraft: then on the ground at that spot), which way the camera looks,
 * the time of day, cash, wanted stars, and the player's own (blue) car if he took it out of the garage.
 * What is not: the progress of a mission (a mission starts again when it is chosen from the Missions button), cars he took from the traffic,
 * the helicopter and the planes (they are back at their places).
 *
 * Pure functions + the data type; the capture / restore on the director is in CityDirector.ts (`captureSave`, `queueSave`).
 */
export const SAVE_KEY = 'mm3d-save-v1';

/** The walkable map is +-288 m; a saved position outside this is treated as damaged data. */
const LIMIT = 286;

export interface SavedGame {
  v: 1;
  /** Date.now() of the save. */
  savedAt: number;
  /** Where the hero stands (world metres) and the director's yaw (the camera's heading). */
  x: number;
  z: number;
  yaw: number;
  /** Hour of the day (0..24) or null when the scene has no clock. */
  hour: number | null;
  cash: number;
  /** Wanted stars 0..5. */
  stars: number;
  /** The player's own car (the blue car of the Car Garage) when he took it out: where it stands and its heading; otherwise null. */
  car: { x: number; z: number; h: number } | null;
  /** The story in progress (Dead Drop): `job` is the next job to play (5 = Act 1 done), `flags` the choices made. Absent in plain free roam. */
  story?: { job: number; flags: Record<string, string> };
}

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // (private mode / blocked storage)
  }
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Checks data read from storage and returns a clean SavedGame, or null when anything is wrong. */
export function validateSave(raw: unknown): SavedGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || !num(r.x) || !num(r.z) || !num(r.yaw)) return null;
  if (Math.abs(r.x) > LIMIT || Math.abs(r.z) > LIMIT) return null;
  const hour = r.hour === null || r.hour === undefined ? null : num(r.hour) && r.hour >= 0 && r.hour <= 24 ? r.hour : null;
  let car: SavedGame['car'] = null;
  const c = r.car as Record<string, unknown> | null | undefined;
  if (c && typeof c === 'object' && num(c.x) && num(c.z) && num(c.h) && Math.abs(c.x) <= LIMIT && Math.abs(c.z) <= LIMIT) car = { x: c.x, z: c.z, h: c.h };
  let story: SavedGame['story'];
  const st = r.story as Record<string, unknown> | undefined;
  if (st && typeof st === 'object' && num(st.job) && st.job >= 1 && st.job <= 99) {
    const flags: Record<string, string> = {};
    const f = st.flags as Record<string, unknown> | undefined;
    if (f && typeof f === 'object') for (const [k, v] of Object.entries(f)) if (typeof v === 'string' && k.length <= 24 && v.length <= 24) flags[k] = v;
    story = { job: Math.round(st.job), flags };
  }
  return {
    v: 1,
    ...(story ? { story } : {}),
    savedAt: num(r.savedAt) ? r.savedAt : 0,
    x: r.x,
    z: r.z,
    yaw: r.yaw,
    hour,
    cash: num(r.cash) ? Math.max(0, Math.round(r.cash)) : 0,
    stars: num(r.stars) ? Math.max(0, Math.min(5, Math.round(r.stars))) : 0,
    car,
  };
}

/** The saved game, or null when there is none (or it is damaged). */
export function loadSave(): SavedGame | null {
  const s = store();
  if (!s) return null;
  try {
    const raw = s.getItem(SAVE_KEY);
    return raw ? validateSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeSave(game: SavedGame): void {
  try {
    store()?.setItem(SAVE_KEY, JSON.stringify(game));
  } catch {
    // storage full or blocked: the game goes on without saving
  }
}

export function clearSave(): void {
  try {
    store()?.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

/** The episode that puts the hero back: free roam, no cut-scene, standing at the saved spot, at the saved time of day. */
export function resumeEpisode(game: SavedGame): Episode {
  // a story in progress (Act 1 not finished): start again at the job after the last one the player finished
  if (game.story && game.story.job >= 1 && game.story.job <= ACT1_LAST_JOB) {
    const ep = deadDropAct1(getHeroModel(), { fromJob: game.story.job, flags: game.story.flags });
    return { ...ep, id: CITY_ROAM_ID };
  }
  const base = cityRoamEpisode([game.x, game.z]);
  return { ...base, startHour: game.hour ?? base.startHour };
}
