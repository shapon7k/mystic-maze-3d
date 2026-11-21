/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { episodeCityFree } from './episodeCityFree';

/** All playable episodes. This branch only has the open-world City (the Minecraft story mode lives on branch `minecraft-story`). */
export const EPISODES: Episode[] = [episodeCityFree];

export function getEpisode(id: string): Episode | undefined {
  return EPISODES.find((e) => e.id === id);
}
