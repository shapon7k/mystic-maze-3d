/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Episode } from './types';
import { episode1 } from './episode1';
import { episodeDay1 } from './episodeDay1';
import { episodeLP0 } from './episodeLP0';
import { episodeLP1 } from './episodeLP1';
import { episodeLP2 } from './episodeLP2';
import { episodeLP3 } from './episodeLP3';
import { episodeLP4 } from './episodeLP4';
import { episodeLP5 } from './episodeLP5';
import { episodeLP6 } from './episodeLP6';
import { episodeMansion } from './episodeMansion';
import { episodeRaid } from './episodeRaid';
import { episodeTrial } from './episodeTrial';
import { episodeTemple } from './episodeTemple';
import { episodeRealm } from './episodeRealm';
import { episodeHR0 } from './episodeHR0';
import { episodeHR1 } from './episodeHR1';
import { episodeHR2 } from './episodeHR2';
import { episodeHR3 } from './episodeHR3';
import { episodeHR4 } from './episodeHR4';
import { episodeHR5 } from './episodeHR5';

/** All playable episodes, in order. Append new ones here. */
export const EPISODES: Episode[] = [episodeDay1, episode1, episodeLP0, episodeLP1, episodeLP2, episodeLP3, episodeLP4, episodeLP5, episodeLP6, episodeMansion, episodeRaid, episodeTrial, episodeTemple, episodeRealm, episodeHR0, episodeHR1, episodeHR2, episodeHR3, episodeHR4, episodeHR5];

export function getEpisode(id: string): Episode | undefined {
  return EPISODES.find((e) => e.id === id);
}
