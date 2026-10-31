/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { episode1 } from './episode1';
import { episodeDay1 } from './episodeDay1';

/** All playable episodes, in order. Append new ones here. */
export const EPISODES: Episode[] = [episodeDay1, episode1];

export function getEpisode(id: string): Episode | undefined {
  return EPISODES.find((e) => e.id === id);
}
