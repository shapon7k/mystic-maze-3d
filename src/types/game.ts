/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GameState = 'TITLE' | 'STORY';

export interface GameSettings {
  lookSensitivity: number;  // 0.5 to 2.5
  soundVolume: number;      // 0 to 1
  musicVolume: number;      // 0 to 1
  quality: 'low' | 'medium' | 'high';
  isMuted: boolean;
  /** Index (0-5) of the bundled character skin used by the hero. */
  characterSkin: number;
  /** Index (0-3) of the weapon held in the hero's hand. */
  characterWeapon: number;
}
