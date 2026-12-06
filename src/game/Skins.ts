/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import frostSwordUrl from '../assets/weapons/frost_sword.png';
import katanaUrl from '../assets/weapons/katana.png';
import bowUrl from '../assets/weapons/bow.png';
import masterSwordUrl from '../assets/weapons/master_sword.png';
import darkBladeUrl from '../assets/weapons/dark_blade.png';
import iceBowUrl from '../assets/weapons/ice_bow.png';
import appleUrl from '../assets/items/apple.png';
import diamondUrl from '../assets/items/diamond.png';
import potionUrl from '../assets/items/potion.png';
import arrowUrl from '../assets/items/arrow.png';
import keyUrl from '../assets/items/key.png';
import carrotUrl from '../assets/items/carrot.png';
import enderPearlUrl from '../assets/items/ender_pearl.png';
import elytraUrl from '../assets/items/elytra.png';
import arrow2Url from '../assets/items/arrow2.png';

/**
 * The Minecraft-layout (64x64) character skins and the mob skins used to live in src/assets/skins and src/assets/mobs. Those folders were
 * deleted from the repo (the City uses the rigged humans of HumanModel.ts now), so there are no skin PNGs to bundle any more:
 * `getSkinTexture` / `getMobTexture` return null and every caller falls back to its flat-colour palette model. The names and the count
 * stay, so skin indices saved earlier and the pickers keep working. To bring real skins back, put the PNGs in src/assets/skins again
 * and import them here.
 */
export const SKIN_NAMES = ['Neo', 'Luna', 'Herobrine', 'Rex', 'Finn', 'Steve', 'Wandering Trader', 'Zane'];
export const SKIN_COUNT = SKIN_NAMES.length;

/** A 1x1 transparent PNG: stands in for a skin picture, so an <img> that shows one never breaks. */
const BLANK_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
export const SKIN_URLS: string[] = SKIN_NAMES.map(() => BLANK_PNG);

/** Item icons shown in story toasts (and reusable in later episodes). */
export const ITEM_ICONS: Record<string, string> = { apple: appleUrl, diamond: diamondUrl, potion: potionUrl, arrow: arrowUrl, key: keyUrl, carrot: carrotUrl, 'ender-pearl': enderPearlUrl, elytra: elytraUrl };

let arrowTex: THREE.Texture | null = null;
/** Pixel-crisp arrow sprite (diagonal, tip at the top-right) used by the `shoot` beat. */
export function getArrowTexture(): THREE.Texture | null {
  if (arrowTex) return arrowTex;
  try {
    const tex = new THREE.TextureLoader().load(arrow2Url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    arrowTex = tex;
    return tex;
  } catch {
    return null;
  }
}

let pearlTex: THREE.Texture | null = null;
/** Pixel-crisp Ender Pearl sprite used by the `pearl` beat. */
export function getPearlTexture(): THREE.Texture | null {
  if (pearlTex) return pearlTex;
  try {
    const tex = new THREE.TextureLoader().load(enderPearlUrl);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    pearlTex = tex;
    return tex;
  } catch {
    return null;
  }
}

export interface WeaponDef {
  name: string;
  /** Sprite image; null = the built-in blocky diamond sword. */
  url: string | null;
  /** Sprite edge length in metres (the sprite is drawn along its bottom-left -> top-right diagonal). */
  size: number;
  /** Where the hand grips, as a fraction of the diagonal measured from the handle end. */
  grip: number;
}

export const WEAPONS: WeaponDef[] = [
  { name: 'Diamond Sword', url: null, size: 0, grip: 0 },
  { name: 'Frost Sword', url: frostSwordUrl, size: 0.55, grip: 0.16 },
  { name: 'Katana', url: katanaUrl, size: 0.66, grip: 0.14 },
  { name: 'Bow', url: bowUrl, size: 0.55, grip: 0.5 },
  { name: 'Master Sword', url: masterSwordUrl, size: 0.72, grip: 0.16 },
  { name: 'Dark Blade', url: darkBladeUrl, size: 0.72, grip: 0.14 },
  { name: 'Ice Bow', url: iceBowUrl, size: 0.6, grip: 0.5 },
];
export const WEAPON_COUNT = WEAPONS.length;

const weaponCache = new Map<number, THREE.Texture>();
export function getWeaponTexture(index: number): THREE.Texture | null {
  const w = WEAPONS[index];
  if (!w || !w.url) return null;
  const hit = weaponCache.get(index);
  if (hit) return hit;
  try {
    const tex = new THREE.TextureLoader().load(w.url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    weaponCache.set(index, tex);
    return tex;
  } catch {
    return null;
  }
}

/** Shared texture for a skin index: there are no skin PNGs in the repo now (see the top of this file), so this is null and callers use the flat-colour palette model. */
export function getSkinTexture(_index: number): THREE.Texture | null {
  return null;
}

/** Enemy / mob skins used by story monsters. They are not selectable by the player. */
export type MobSkin = 'zombie' | 'skeleton' | 'ice_skeleton' | 'vindicator' | 'evoker' | 'pillager' | 'bogged' | 'husk';
/** No mob PNGs in the repo now (see the top of this file): null, callers fall back to their flat colours. */
export function getMobTexture(_name: MobSkin): THREE.Texture | null {
  return null;
}
