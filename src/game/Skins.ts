/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import skin1Url from '../assets/skins/neo.png';
import skin2Url from '../assets/skins/luna.png';
import skin3Url from '../assets/skins/herobrine.png';
import skin4Url from '../assets/skins/rex.png';
import skin5Url from '../assets/skins/finn.png';
import skin6Url from '../assets/skins/steve.png';
import frostSwordUrl from '../assets/weapons/frost_sword.png';
import katanaUrl from '../assets/weapons/katana.png';
import bowUrl from '../assets/weapons/bow.png';
import skin7Url from '../assets/skins/wandering_trader.png';
import skin8Url from '../assets/skins/zane.png';
import zombieUrl from '../assets/mobs/zombie.png';
import skeletonUrl from '../assets/mobs/skeleton.png';
import iceSkeletonUrl from '../assets/mobs/ice_skeleton.png';
import vindicatorUrl from '../assets/mobs/vindicator.png';
import evokerUrl from '../assets/mobs/evoker.png';
import pillagerUrl from '../assets/mobs/pillager.png';
import boggedUrl from '../assets/mobs/bogged.png';
import huskUrl from '../assets/mobs/husk.png';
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

/** The bundled Minecraft-layout (64x64) character skins. Bundled in the app: works offline. */
export const SKIN_URLS: string[] = [skin1Url, skin2Url, skin3Url, skin4Url, skin5Url, skin6Url, skin7Url, skin8Url];
export const SKIN_COUNT = SKIN_URLS.length;
export const SKIN_NAMES = ['Neo', 'Luna', 'Herobrine', 'Rex', 'Finn', 'Steve', 'Wandering Trader', 'Zane'];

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

const cache = new Map<number, THREE.Texture>();

/** Shared, pixel-crisp texture for a skin index (cached; characters never dispose it). */
export function getSkinTexture(index: number): THREE.Texture | null {
  const i = ((Math.floor(index) % SKIN_COUNT) + SKIN_COUNT) % SKIN_COUNT;
  const hit = cache.get(i);
  if (hit) return hit;
  try {
    const tex = new THREE.TextureLoader().load(SKIN_URLS[i]);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    cache.set(i, tex);
    return tex;
  } catch {
    return null; // callers fall back to the flat-colour palette model
  }
}

/** Enemy / mob skins used by story monsters. They are not selectable by the player. */
export type MobSkin = 'zombie' | 'skeleton' | 'ice_skeleton' | 'vindicator' | 'evoker' | 'pillager' | 'bogged' | 'husk';
const MOB_URLS: Record<MobSkin, string> = { zombie: zombieUrl, skeleton: skeletonUrl, ice_skeleton: iceSkeletonUrl, vindicator: vindicatorUrl, evoker: evokerUrl, pillager: pillagerUrl, bogged: boggedUrl, husk: huskUrl };
const mobCache = new Map<MobSkin, THREE.Texture>();
export function getMobTexture(name: MobSkin): THREE.Texture | null {
  const hit = mobCache.get(name);
  if (hit) return hit;
  try {
    const tex = new THREE.TextureLoader().load(MOB_URLS[name]);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    mobCache.set(name, tex);
    return tex;
  } catch {
    return null;
  }
}
