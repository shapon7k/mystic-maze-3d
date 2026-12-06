/**
 * GAME MODE save: where the player stopped (the app was closed, the phone locked, or EXIT was tapped) so the next start continues there.
 * Kept in the browser storage (localStorage: it stays when the Android app is closed). The game saves every few seconds while it runs
 * (App.tsx) and when the app goes to the background. Pure data + validation here; the director reads / writes it (StoryDirector.saveState).
 */

export interface GameSave {
  v: 1;
  /** Hero position (world metres) and facing (the actor's yaw: 0 faces +Z, PI faces -Z). */
  x: number;
  z: number;
  yaw: number;
  /** Hour of day, 0..24. */
  hour: number;
  cash: number;
  /** The player's car if one was parked or driven: position and heading. Missing: the blue car is in the garage. */
  car?: { x: number; z: number; h: number };
  /** Date.now() of the save. */
  at: number;
}

export const SAVE_KEY = 'mystic-maze.city-save';
const LIMIT = 280; // inside the perimeter wall (+-288)

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Returns the save if `raw` is a valid one (numbers, inside the map), else null. */
export function parseSave(raw: unknown): GameSave | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<GameSave>;
  if (s.v !== 1 || !num(s.x) || !num(s.z) || !num(s.yaw) || !num(s.hour) || !num(s.cash)) return null;
  if (Math.abs(s.x) > LIMIT || Math.abs(s.z) > LIMIT) return null;
  const c = s.car;
  const car = c && num(c.x) && num(c.z) && num(c.h) && Math.abs(c.x) <= LIMIT && Math.abs(c.z) <= LIMIT ? { x: c.x, z: c.z, h: c.h } : undefined;
  return { v: 1, x: s.x, z: s.z, yaw: s.yaw, hour: ((s.hour % 24) + 24) % 24, cash: Math.max(0, Math.round(s.cash)), car, at: num(s.at) ? s.at : 0 };
}

export function loadGame(): GameSave | null {
  try {
    const raw = globalThis.localStorage?.getItem(SAVE_KEY);
    return raw ? parseSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveGame(s: GameSave) {
  try {
    globalThis.localStorage?.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* private window or storage full: the game just does not continue next time */
  }
}

export function clearGame() {
  try {
    globalThis.localStorage?.removeItem(SAVE_KEY);
  } catch {
    /* nothing to clear */
  }
}
