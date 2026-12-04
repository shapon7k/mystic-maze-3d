/**
 * Which body the player controls: the male "Jay" (Jack's model) or the female "Lena". The choice is kept in the browser (localStorage) and
 * used when a City game starts; the CHARACTER button in the HUD swaps it at any time (StoryDirector.setHeroModel).
 */
import type { HumanModelKind } from './HumanModel';

const KEY = 'mystic-maze.hero-model';

export const HERO_MODELS: Record<HumanModelKind, { kind: 'human_3d' | 'human_3d_f' | 'human_3d_f3'; name: string; label: string }> = {
  male: { kind: 'human_3d', name: 'Jay', label: 'Jay' },
  female: { kind: 'human_3d_f', name: 'Lena', label: 'Lena' },
  bikini: { kind: 'human_3d_f3', name: 'Lena', label: 'Lena (beach)' },
};

/** The order of the CHARACTER button: Jay, Lena, Lena in her beach outfit, and round again. */
export const HERO_ORDER: HumanModelKind[] = ['male', 'female', 'bikini'];
export const nextHeroModel = (m: HumanModelKind): HumanModelKind => HERO_ORDER[(HERO_ORDER.indexOf(m) + 1) % HERO_ORDER.length];

export function getHeroModel(): HumanModelKind {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    return v === 'female' || v === 'bikini' ? v : 'male';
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
