/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The saved City game: written at the Safe House (cityPlaces.ts), read when a City game starts. Only the cash is kept (like the profile it
 * lives in the browser's localStorage; a missing or damaged value is "nothing saved").
 */

const KEY = 'mystic-maze.city-save';

export interface CitySave {
  cash: number;
}

export function loadCitySave(): CitySave {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return { cash: 0 };
    const o = JSON.parse(raw) as { cash?: unknown };
    const cash = typeof o.cash === 'number' && Number.isFinite(o.cash) ? Math.max(0, Math.floor(o.cash)) : 0;
    return { cash };
  } catch {
    return { cash: 0 };
  }
}

export function saveCitySave(s: CitySave) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify({ cash: Math.max(0, Math.floor(s.cash)) }));
  } catch {
    /* private window: the save just lasts for this game */
  }
}
