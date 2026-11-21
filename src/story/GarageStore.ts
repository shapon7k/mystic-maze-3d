/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const KEY = 'mystic-maze-garage';

/** The car the player picked in the garage (style index in GARAGE_CARS + paint colour). */
export type GarageChoice = { car: number; color: number };

export function loadGarageChoice(): GarageChoice | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (typeof v?.car === 'number' && typeof v?.color === 'number') return { car: v.car, color: v.color };
  } catch {
    /* storage unavailable */
  }
  return null;
}

export function saveGarageChoice(c: GarageChoice): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* storage unavailable */
  }
}
