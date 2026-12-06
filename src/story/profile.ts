/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HumanLook, HumanModelKind } from './HumanModel';
import { CAR_STYLES, type CarStyle } from './CarModels';

/**
 * The player's profile, made in the Lobby (like the profile screen of a battle-royale game): how each character is dressed and which car
 * the player owns. Which character is played is kept by heroChoice.ts (the CHARACTER button of the HUD uses it too). Everything is kept in
 * the browser (localStorage); a missing or broken value is the default.
 *
 * Used when a City game starts: the hero's body gets the look of the character played (StoryDirector), and the car in the garage is the
 * chosen style and paint (CityBuilder, StoryDirector.beginDrive).
 */

const KEY = 'mystic-maze.profile';

/** The player's car. */
export interface CarChoice {
  style: CarStyle;
  color: number;
}

export interface Profile {
  /** The dress of each character; a part that is not set keeps the colours of the model's own textures. */
  looks: Partial<Record<HumanModelKind, HumanLook>>;
  car: CarChoice;
}

/** The blue sedan the City always started with. */
export const DEFAULT_CAR: CarChoice = { style: 'sedan', color: 0x2f6fe0 };

/** Colours the Lobby offers (multiplied into the textures, so a light colour shows best). */
export const TOP_COLORS = [0xe05a5a, 0xf08a3c, 0xf0c040, 0x58b368, 0x3fb8b0, 0x4a90d9, 0x6a7bd0, 0xb06ad0, 0xd9608f, 0xdddddd, 0x3a3f4a];
export const BOTTOM_COLORS = [0x2f3b52, 0x3a3f4a, 0x6b4a2b, 0xc9b79c, 0x4a90d9, 0x58b368, 0xe05a5a, 0xf0c040, 0xb06ad0, 0xdddddd, 0x1c1c20];
export const HAIR_COLORS = [0xff8a5c, 0xffd166, 0x7fd3ff, 0xff7ab6, 0xa78bfa, 0x6ee7a0, 0xffffff, 0xf87171, 0x9ca3af];
export const CAR_COLORS = [0x2f6fe0, 0xd33a3a, 0xe8c030, 0xf0f0f0, 0x222831, 0x2e9e5b, 0xe07a2e, 0x7a4ad3, 0xd9608f, 0x3fb8b0, 0x8a8f94, 0x5a3c26];

const isColor = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffff;
const MODELS: HumanModelKind[] = ['male', 'female', 'bikini'];

function cleanLook(v: unknown): HumanLook {
  const out: HumanLook = {};
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    for (const k of ['top', 'bottom', 'hair'] as const) if (isColor(o[k])) out[k] = o[k] as number;
  }
  return out;
}

/** The stored profile (the default if there is none or it is damaged). */
export function getProfile(): Profile {
  const profile: Profile = { looks: {}, car: { ...DEFAULT_CAR } };
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return profile;
    const p = JSON.parse(raw) as { looks?: Record<string, unknown>; car?: { style?: unknown; color?: unknown } };
    for (const m of MODELS) {
      const look = cleanLook(p.looks?.[m]);
      if (Object.keys(look).length) profile.looks[m] = look;
    }
    if (p.car && CAR_STYLES.includes(p.car.style as CarStyle)) profile.car.style = p.car.style as CarStyle;
    if (p.car && isColor(p.car.color)) profile.car.color = p.car.color;
  } catch {
    /* a damaged value: the default */
  }
  return profile;
}

export function saveProfile(p: Profile) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private window: the choice just lasts for this game */
  }
}

export const getHeroLook = (model: HumanModelKind): HumanLook => getProfile().looks[model] ?? {};

/** Saves the dress of one character (an empty look is the model's own clothes). */
export function setHeroLook(model: HumanModelKind, look: HumanLook) {
  const p = getProfile();
  const clean = cleanLook(look);
  if (Object.keys(clean).length) p.looks[model] = clean;
  else delete p.looks[model];
  saveProfile(p);
}

export const getCarChoice = (): CarChoice => getProfile().car;

export function setCarChoice(car: CarChoice) {
  const p = getProfile();
  p.car = { style: CAR_STYLES.includes(car.style) ? car.style : DEFAULT_CAR.style, color: isColor(car.color) ? car.color : DEFAULT_CAR.color };
  saveProfile(p);
}
