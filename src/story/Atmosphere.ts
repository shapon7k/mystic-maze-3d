/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SkyParams {
  sky: number;
  fog: number;
  fogDensity: number;
  hemi: number;
  sun: number;
  sunColor: number;
}

const KEYS: { hour: number; p: SkyParams }[] = [
  { hour: 0, p: { sky: 0x070d24, fog: 0x080e22, fogDensity: 0.026, hemi: 0.26, sun: 0.15, sunColor: 0x7f95ff } },
  { hour: 6, p: { sky: 0x6a7fb0, fog: 0x8a9cc0, fogDensity: 0.016, hemi: 0.6, sun: 0.9, sunColor: 0xffc890 } },
  { hour: 8, p: { sky: 0x9fd4f5, fog: 0xcfe9f8, fogDensity: 0.010, hemi: 1.0, sun: 1.8, sunColor: 0xfff1d0 } },
  { hour: 12, p: { sky: 0x7ec8f8, fog: 0xbfe4f8, fogDensity: 0.009, hemi: 1.15, sun: 2.1, sunColor: 0xffffff } },
  { hour: 16, p: { sky: 0x8cc5ee, fog: 0xc8dff0, fogDensity: 0.010, hemi: 1.0, sun: 1.7, sunColor: 0xffe3b0 } },
  { hour: 18, p: { sky: 0xf0a060, fog: 0xe8b080, fogDensity: 0.013, hemi: 0.75, sun: 1.1, sunColor: 0xff9a50 } },
  { hour: 20, p: { sky: 0x1a2748, fog: 0x1a2340, fogDensity: 0.022, hemi: 0.35, sun: 0.25, sunColor: 0x8fa8ff } },
  { hour: 22, p: { sky: 0x0a1230, fog: 0x0b1228, fogDensity: 0.026, hemi: 0.28, sun: 0.2, sunColor: 0x7f95ff } },
  { hour: 24, p: { sky: 0x070d24, fog: 0x080e22, fogDensity: 0.026, hemi: 0.26, sun: 0.15, sunColor: 0x7f95ff } },
];

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpColor = (a: number, b: number, k: number) => {
  const r = lerp((a >> 16) & 255, (b >> 16) & 255, k);
  const g = lerp((a >> 8) & 255, (b >> 8) & 255, k);
  const bl = lerp(a & 255, b & 255, k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};

/** Sky / light settings for an hour of the day (0-24), blended between keyframes. */
export function skyAtHour(hour: number): SkyParams {
  const h = Math.max(0, Math.min(24, hour));
  let i = 0;
  while (i < KEYS.length - 2 && h > KEYS[i + 1].hour) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const k = (h - a.hour) / (b.hour - a.hour || 1);
  return {
    sky: lerpColor(a.p.sky, b.p.sky, k),
    fog: lerpColor(a.p.fog, b.p.fog, k),
    fogDensity: lerp(a.p.fogDensity, b.p.fogDensity, k),
    hemi: lerp(a.p.hemi, b.p.hemi, k),
    sun: lerp(a.p.sun, b.p.sun, k),
    sunColor: lerpColor(a.p.sunColor, b.p.sunColor, k),
  };
}

/** "8:00 AM" style label. */
export function clockLabel(hour: number): string {
  const total = Math.round(hour * 60);
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}
