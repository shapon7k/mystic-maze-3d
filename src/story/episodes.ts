/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { episodeCityFree, cityRoamEpisode, CITY_ROAM_ID, islandEpisode, ISLAND_EPISODE_ID } from './episodeCityFree';
import { deadDropAct1, DEAD_DROP_ID } from './episodeDeadDrop';
import { getHeroModel } from './heroChoice';

/** All episodes shown in the menu. This branch only has the open-world City (the Minecraft story mode lives on branch `minecraft-story`). */
export const EPISODES: Episode[] = [episodeCityFree];

/** Looks up a playable episode: the City game ('city-free') or 'city-roam' (the same game, started at a place). */
export function getEpisode(id: string): Episode | undefined {
  return EPISODES.find((e) => e.id === id) ?? (id === CITY_ROAM_ID ? cityRoamEpisode() : id === ISLAND_EPISODE_ID ? islandEpisode() : id === DEAD_DROP_ID ? deadDropAct1(getHeroModel()) : undefined);
}
