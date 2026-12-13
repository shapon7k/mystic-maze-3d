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

/**
 * Character skins and mob skins used to live in src/assets/skins and src/assets/mobs. Those folders were deleted from the repo
 * (the City uses the rigged humans of HumanModel.ts now; no Minecraft skins or textures are used anywhere), so there are no skin PNGs to bundle:
 * `getSkinTexture` / `getMobTexture` return null and every caller falls back to its flat-colour palette model. The names and the count
 * stay, so skin indices saved earlier and the pickers keep working. To bring real skins back, put the PNGs in src/assets/skins again
 * and import them here.
 */
export const SKIN_NAMES = ['Neo', 'Luna', 'Shade', 'Rex', 'Finn', 'Sam', 'Wanderer', 'Zane'];
export const SKIN_COUNT = SKIN_NAMES.length;

/** A 1x1 transparent PNG: stands in for a skin picture, so an <img> that shows one never breaks. */
const BLANK_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
export const SKIN_URLS: string[] = SKIN_NAMES.map(() => BLANK_PNG);

/** An own 16x16 pixel-art icon, drawn from a few rects and returned as an SVG data URL (no image files). */
function svgIcon(rects: [number, number, number, number, string][]): string {
  const body = rects.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('');
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${body}</svg>`);
}

/** Item icons shown in story toasts (own drawings, see `svgIcon`; the keys are the `ItemIcon` names of types.ts). */
export const ITEM_ICONS: Record<string, string> = {
  apple: svgIcon([[5, 5, 6, 8, '#d23b2f'], [4, 6, 8, 5, '#d23b2f'], [7, 2, 2, 3, '#5a3a1a'], [9, 3, 3, 2, '#3f9a35'], [6, 6, 2, 2, '#f08a7a']]),
  diamond: svgIcon([[5, 3, 6, 2, '#6fe0e8'], [3, 5, 10, 3, '#4cc3d6'], [5, 8, 6, 2, '#3aa3c0'], [7, 10, 2, 2, '#2f86a8'], [6, 4, 2, 1, '#d8fbff']]),
  potion: svgIcon([[6, 2, 4, 2, '#8a6a45'], [7, 4, 2, 3, '#cfe8f0'], [4, 7, 8, 6, '#9b4fd1'], [5, 13, 6, 1, '#7a3aa8'], [5, 8, 2, 2, '#d9a6f2']]),
  arrow: svgIcon([[3, 12, 2, 2, '#b04a3a'], [4, 11, 2, 2, '#b04a3a'], [5, 9, 6, 2, '#c8a46a'], [8, 6, 2, 3, '#c8a46a'], [10, 3, 3, 3, '#9aa3ad'], [12, 2, 2, 2, '#9aa3ad']]),
  key: svgIcon([[3, 3, 5, 5, '#e0b83a'], [5, 5, 1, 1, '#1a1a1a'], [7, 7, 6, 2, '#e0b83a'], [11, 9, 2, 3, '#e0b83a']]),
  carrot: svgIcon([[9, 2, 3, 3, '#3f9a35'], [6, 4, 6, 3, '#e8832a'], [5, 7, 5, 3, '#e8832a'], [4, 10, 3, 2, '#d9701c'], [3, 12, 2, 2, '#d9701c']]),
  'ender-pearl': svgIcon([[5, 3, 6, 10, '#2b8f86'], [3, 5, 10, 6, '#2b8f86'], [6, 5, 2, 2, '#b5f3ea'], [9, 9, 3, 2, '#1d6a63']]),
  elytra: svgIcon([[2, 5, 4, 8, '#8c93a1'], [10, 5, 4, 8, '#8c93a1'], [6, 3, 4, 3, '#6f7685'], [3, 7, 2, 4, '#aab1be'], [11, 7, 2, 4, '#aab1be']]),
};

/** Paints a 16x16 canvas sprite with `draw` (own pixel art, no image files). Null without a canvas. */
function paintSprite(draw: (g: CanvasRenderingContext2D) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    if (!g) return null;
    draw(g);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  } catch {
    return null;
  }
}
const px = (g: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};

let arrowTex: THREE.Texture | null = null;
/** Pixel-crisp arrow sprite (diagonal, tip at the top-right) used by the `shoot` beat. Painted at runtime. */
export function getArrowTexture(): THREE.Texture | null {
  if (arrowTex) return arrowTex;
  arrowTex = paintSprite((g) => {
    for (let i = 0; i < 10; i++) px(g, '#c8a46a', 3 + i, 12 - i); // the shaft, bottom-left to top-right
    px(g, '#b04a3a', 1, 14, 3, 1); px(g, '#b04a3a', 1, 12, 1, 3); px(g, '#b04a3a', 2, 13, 2, 2); // the feathers
    px(g, '#9aa3ad', 12, 1, 3, 3); px(g, '#9aa3ad', 11, 2, 1, 1); px(g, '#9aa3ad', 13, 4, 1, 1); // the head
  });
  return arrowTex;
}

let pearlTex: THREE.Texture | null = null;
/** Pixel-crisp glowing orb sprite used by the `pearl` beat. Painted at runtime. */
export function getPearlTexture(): THREE.Texture | null {
  if (pearlTex) return pearlTex;
  pearlTex = paintSprite((g) => {
    px(g, '#2b8f86', 5, 2, 6, 12); px(g, '#2b8f86', 2, 5, 12, 6); px(g, '#2b8f86', 3, 3, 10, 10);
    px(g, '#1d6a63', 9, 9, 4, 4); px(g, '#b5f3ea', 5, 5, 3, 3); px(g, '#ffffff', 5, 5, 1, 1);
  });
  return pearlTex;
}

export interface WeaponDef {
  name: string;
  /** Sprite image; null = the built-in blocky steel sword. */
  url: string | null;
  /** Sprite edge length in metres (the sprite is drawn along its bottom-left -> top-right diagonal). */
  size: number;
  /** Where the hand grips, as a fraction of the diagonal measured from the handle end. */
  grip: number;
}

export const WEAPONS: WeaponDef[] = [
  { name: 'Steel Sword', url: null, size: 0, grip: 0 },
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
export type MobSkin = 'zombie' | 'skeleton' | 'ice_skeleton' | 'brute' | 'mage' | 'raider' | 'marsh' | 'dried';
/** No mob PNGs in the repo now (see the top of this file): null, callers fall back to their flat colours. */
export function getMobTexture(_name: MobSkin): THREE.Texture | null {
  return null;
}
