/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { episodeCityFree, CITY_EXTRA_EPISODES } from './episodeCityFree';

/** All episodes shown in the menu. This branch only has the open-world City (the Minecraft story mode lives on branch `minecraft-story`). */
export const EPISODES: Episode[] = [episodeCityFree];

/** Looks up any playable episode, including the City missions that are not in the menu (city-m1..m3, city-roam). */
export function getEpisode(id: string): Episode | undefined {
  return EPISODES.find((e) => e.id === id) ?? CITY_EXTRA_EPISODES.find((e) => e.id === id);
}
