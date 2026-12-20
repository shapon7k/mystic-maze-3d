/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Which world the game starts (session S10, B1): the ISLAND is the default. `?world=city` (or `?world=legacy`) asks for the old square city instead:
 * it stays in the code as a legacy world (the old missions, the race track and the corner places live there). Before S10 it was the other way
 * round (`?world=island` was needed); `?world=island` still works and means the island.
 */
export function islandRequested(search: string = typeof location !== 'undefined' ? location.search : ''): boolean {
  try {
    const w = new URLSearchParams(search).get('world');
    return w !== 'city' && w !== 'legacy';
  } catch {
    return true;
  }
}

/** True when the old square city was asked for (`?world=city` or `?world=legacy`). */
export function legacyCityRequested(search: string = typeof location !== 'undefined' ? location.search : ''): boolean {
  return !islandRequested(search);
}
