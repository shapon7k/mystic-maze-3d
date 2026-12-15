/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Episode } from '../story/types';
import { cityRoamEpisode } from '../story/episodeCityFree';

/**
 * GAME MODE: the game keeps itself. Wherever the player stops (the Exit button, the home button, a phone call, the app is closed or killed),
 * "Continue" on the main menu puts him back there. The state is a small JSON in localStorage (`SAVE_KEY`), written every 2 s while he plays and
 * when the page is hidden or closed (App.tsx), read when he taps Continue.
 *
 * What is kept: where the hero stands (also when he was in a car or an aircraft: then on the ground at that spot), which way the camera looks,
 * the time of day, cash, wanted stars, and the player's own (blue) car if he took it out of the garage.
 * What is not: cars he took from the traffic, the helicopter and the planes (they are back at their places).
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
  /** Not used any more (the Dead Drop story was removed): never read, kept only so the director's `captureSave` still compiles. Old saves with it are fine. */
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
  return {
    v: 1,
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
  const base = cityRoamEpisode([game.x, game.z]);
  return { ...base, startHour: game.hour ?? base.startHour };
}
