/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The app's screens: the main menu, the Lobby (character / outfit / car) and the game (GAME MODE: the open city). */
export type GameState = 'TITLE' | 'GAME' | 'LOBBY';

export interface GameSettings {
  lookSensitivity: number;  // 0.5 to 2.5
  soundVolume: number;      // 0 to 1
  musicVolume: number;      // 0 to 1
  quality: 'low' | 'medium' | 'high';
  isMuted: boolean;
  /** Graphic bug logger (blink / z-fighting catcher) on or off. */
  gfxDebug: boolean;
}
