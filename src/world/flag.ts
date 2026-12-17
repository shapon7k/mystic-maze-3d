/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** `?world=island` asks for the island instead of the old square city. Default off. Session S2 reads it; until then nothing changes. */
export function islandRequested(search: string = typeof location !== 'undefined' ? location.search : ''): boolean {
  try {
    return new URLSearchParams(search).get('world') === 'island';
  } catch {
    return false;
  }
}
