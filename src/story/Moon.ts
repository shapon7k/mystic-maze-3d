/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import fullUrl from '../assets/sky/moon/full.png';
import waxingCrescentUrl from '../assets/sky/moon/waxing-crescent.png';
import waxingQuarterUrl from '../assets/sky/moon/waxing-quarter.png';
import waxingGibbousUrl from '../assets/sky/moon/waxing-gibbous.png';
import waningGibbousUrl from '../assets/sky/moon/waning-gibbous.png';
import waningQuarterUrl from '../assets/sky/moon/waning-quarter.png';
import waningCrescentUrl from '../assets/sky/moon/waning-crescent.png';

/** How far away the moon hangs from the camera, and how big it looks (world units). Far enough to sit behind every scene. */
const DIST = 170;
const SIZE = 40;

/**
 * Real moon photos with a transparent background (src/assets/sky/moon). `phase`: 0 = new, 0.25 = first quarter
 * (right side lit), 0.5 = full, 0.75 = last quarter (left side lit). Each photo sits at the phase it shows.
 */
export const MOON_IMAGES: { phase: number; key: string; url: string }[] = [
  { phase: 0.135, key: 'waxing-crescent', url: waxingCrescentUrl },
  { phase: 0.285, key: 'waxing-quarter', url: waxingQuarterUrl },
  { phase: 0.357, key: 'waxing-gibbous', url: waxingGibbousUrl },
  { phase: 0.5, key: 'full', url: fullUrl },
  { phase: 0.685, key: 'waning-gibbous', url: waningGibbousUrl },
  { phase: 0.75, key: 'waning-quarter', url: waningQuarterUrl },
  { phase: 0.865, key: 'waning-crescent', url: waningCrescentUrl },
];

/** The photo that fits a phase best; null for a new moon (nothing to see). */
export function moonImage(phase: number): { key: string; url: string } | null {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.06 || p > 0.94) return null;
  let best = MOON_IMAGES[0];
  let bd = 9;
  for (const m of MOON_IMAGES) {
    const d = Math.abs(m.phase - p);
    if (d < bd) {
      bd = d;
      best = m;
    }
  }
  return best;
}

/** Where the moon is for an hour of the day (0-24): rises in the east at 18:00, peaks around midnight, sets at 06:00. */
export function moonSky(hour: number): { dir: [number, number, number]; alpha: number } {
  const h = ((hour % 24) + 24) % 24;
  const t = ((h - 18 + 24) % 24) / 12; // 0 at 18:00, 1 at 06:00; > 1 in the daytime
  const fadeIn = Math.min(1, Math.max(0, (t + 0.04) / 0.08));
  const fadeOut = Math.min(1, Math.max(0, (1.04 - t) / 0.08));
  const alpha = t > 1.04 ? 0 : Math.min(fadeIn, fadeOut);
  const k = Math.min(1, Math.max(0, t));
  const az = ((-70 + 140 * k) * Math.PI) / 180;
  const el = ((12 + 48 * Math.sin(Math.PI * k)) * Math.PI) / 180;
  return { dir: [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)], alpha };
}

/** A real-photo moon in the night sky that follows the camera (so it never gets closer) and shows a phase. */
export class Moon {
  public readonly sprite: THREE.Sprite;
  private readonly mat: THREE.SpriteMaterial;
  private tex: THREE.Texture | null = null;
  private key: string | null = null;
  private hasImage = true;

  constructor(phase = 0.5) {
    this.mat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false });
    this.sprite = new THREE.Sprite(this.mat);
    this.sprite.scale.set(SIZE, SIZE, 1);
    this.sprite.visible = false;
    this.sprite.renderOrder = -1;
    this.setPhase(phase);
  }

  public setPhase(phase: number) {
    const img = moonImage(phase);
    this.hasImage = img !== null;
    if (!img || img.key === this.key) return;
    this.key = img.key;
    if (typeof document === 'undefined') return; // no browser (tests): the sprite just stays a plain white disc
    const old = this.tex;
    this.tex = new THREE.TextureLoader().load(img.url, () => {
      this.mat.map = this.tex;
      this.mat.needsUpdate = true;
      old?.dispose();
    });
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = THREE.LinearFilter;
  }

  /** The image key that is showing (for tests): e.g. "full", "waxing-crescent"; null for a new moon. */
  public get shown(): string | null {
    return this.hasImage ? this.key : null;
  }

  /** Called every frame: `hour` null (no clock in this episode) hides the moon. */
  public update(hour: number | null, camera: THREE.Camera) {
    if (hour === null || !this.hasImage) {
      this.sprite.visible = false;
      return;
    }
    const { dir, alpha } = moonSky(hour);
    this.sprite.visible = alpha > 0.01;
    if (!this.sprite.visible) return;
    this.mat.opacity = alpha;
    this.sprite.position.set(camera.position.x + dir[0] * DIST, camera.position.y + dir[1] * DIST, camera.position.z + dir[2] * DIST);
  }

  public dispose() {
    this.tex?.dispose();
    this.mat.dispose();
  }
}
