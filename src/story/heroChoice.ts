/**
 * Which body the player controls: the male "Jay" (Jack's model) or the female "Lena". The choice is kept in the browser (localStorage) and
 * used when a City game starts; the CHARACTER button in the HUD swaps it at any time (StoryDirector.setHeroModel).
 */
import type { HumanModelKind } from './HumanModel';

const KEY = 'mystic-maze.hero-model';

export const HERO_MODELS: Record<HumanModelKind, { kind: 'human_3d' | 'human_3d_f'; name: string }> = {
  male: { kind: 'human_3d', name: 'Jay' },
  female: { kind: 'human_3d_f', name: 'Lena' },
};

export function getHeroModel(): HumanModelKind {
  try {
    return globalThis.localStorage?.getItem(KEY) === 'female' ? 'female' : 'male';
  } catch {
    return 'male';
  }
}

export function saveHeroModel(m: HumanModelKind) {
  try {
    globalThis.localStorage?.setItem(KEY, m);
  } catch {
    /* private window: the choice just lasts for this game */
  }
}
