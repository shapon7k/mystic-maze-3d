/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import moonUrl from '../assets/sky/moon.png';

/** The moon disc inside src/assets/sky/moon.png (32x32 pixel art): centre and radius in pixels. */
const CX = 16;
const CY = 16;
const R = 10;
/** How far away the moon hangs from the camera, and how big it looks (world units). Far enough to sit behind every scene. */
const DIST = 170;
const SIZE = 52;
/** Dark side of the moon: kept faintly visible (earthshine) so a thin crescent still shows the whole round disc. */
const EARTHSHINE = 0.1;

/**
 * Lit or not? `phase`: 0 = new moon, 0.25 = first quarter (right half lit), 0.5 = full, 0.75 = last quarter (left half lit).
 * (px, py) are pixel offsets from the disc centre, in disc radii (-1..1).
 */
export function moonLit(xn: number, yn: number, phase: number): boolean {
  const p = ((phase % 1) + 1) % 1;
  const w = Math.sqrt(Math.max(0, 1 - yn * yn)); // half width of the disc on this row
  const t = w * Math.cos(2 * Math.PI * p);
  return p <= 0.5 ? xn >= t : xn <= -t;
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

/** A pixel-art moon in the night sky that follows the camera (so it never gets closer) and shows a phase. */
export class Moon {
  public readonly sprite: THREE.Sprite;
  private readonly tex: THREE.CanvasTexture | null;
  private readonly mat: THREE.SpriteMaterial;
  private readonly canvas: HTMLCanvasElement | null = null;
  private img: HTMLImageElement | null = null;
  private phase = 0.5;
  private lastKey = '';

  constructor(phase = 0.5) {
    this.phase = phase;
    let tex: THREE.CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 32;
        if (c.getContext('2d')) {
          this.canvas = c;
          tex = new THREE.CanvasTexture(c);
          tex.magFilter = THREE.NearestFilter;
          tex.minFilter = THREE.NearestFilter;
          tex.generateMipmaps = false;
          tex.colorSpace = THREE.SRGBColorSpace;
        }
      } catch {
        tex = null;
      }
    }
    this.tex = tex;
    this.mat = new THREE.SpriteMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0xe8e8f0, transparent: true, depthWrite: false, fog: false });
    this.sprite = new THREE.Sprite(this.mat);
    this.sprite.scale.set(SIZE, SIZE, 1);
    this.sprite.visible = false;
    this.sprite.renderOrder = -1;
    if (this.canvas && typeof Image !== 'undefined') {
      const im = new Image();
      im.onload = () => {
        this.img = im;
        this.lastKey = '';
        this.redraw();
      };
      im.src = moonUrl;
    }
  }

  public setPhase(phase: number) {
    this.phase = phase;
    this.redraw();
  }

  /** Paints the moon PNG, with the unlit side dimmed. Only redraws when the phase changed. */
  private redraw() {
    if (!this.canvas || !this.img || !this.tex) return;
    const key = this.phase.toFixed(3);
    if (key === this.lastKey) return;
    this.lastKey = key;
    const g = this.canvas.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, 32, 32);
    g.drawImage(this.img, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4;
        if (d.data[i + 3] === 0) continue;
        if (moonLit((x + 0.5 - CX) / R, (y + 0.5 - CY) / R, this.phase)) continue;
        d.data[i] *= EARTHSHINE + 0.15;
        d.data[i + 1] *= EARTHSHINE + 0.15;
        d.data[i + 2] *= EARTHSHINE + 0.25;
      }
    }
    g.putImageData(d, 0, 0);
    this.tex.needsUpdate = true;
  }

  /** Called every frame: `hour` null (no clock in this episode) hides the moon. */
  public update(hour: number | null, camera: THREE.Camera) {
    if (hour === null) {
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
