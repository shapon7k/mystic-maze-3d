/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { buildLots, lotCentre } from '../world';
import { worldToMap, type MapView } from '../world/mapCoords';

/**
 * THE MARKERS OF THE MAP (session S10): the places, landmarks, missions, the helipad and the waypoint as plain data, and the hit test that
 * says which marker a tap landed on. The game gives the landmarks and the mission goals (`MapUi`); the named lots of the island add the places
 * that the game does not mark itself (hospital, police, shops ...). Pure: no canvas, no React.
 */

export type MarkerKind = 'place' | 'landmark' | 'mission' | 'helipad' | 'waypoint';

export interface MapMarker {
  id: string;
  kind: MarkerKind;
  label: string;
  x: number;
  z: number;
  icon: string;
}

/** What a named lot (`Lot.site`) is called on the map and its icon. */
export const SITE_MARKERS: Readonly<Record<string, { label: string; icon: string }>> = {
  school: { label: 'School', icon: '\u{1F3EB}' },
  hospital: { label: 'Hospital', icon: '\u{1F3E5}' },
  police: { label: 'Police Station', icon: '\u{1F693}' },
  clothes: { label: 'Clothes Shop', icon: '\u{1F457}' },
  lobby: { label: 'My Apartment', icon: '\u{1F3E0}' },
  house: { label: 'House', icon: '\u{1F3E1}' },
  park: { label: 'Park', icon: '\u{1F333}' },
  plaza: { label: 'Plaza', icon: '\u26F2' },
  tower: { label: 'Tower', icon: '\u{1F3E2}' },
  shop: { label: 'Shop', icon: '\u{1F6D2}' },
  helipad: { label: 'Helipad', icon: '\u{1F681}' },
  safehouse: { label: 'Safe House', icon: '\u{1F6E1}' },
  airport: { label: 'Airport', icon: '\u2708' },
  military: { label: 'Military Base', icon: '\u{1F396}' },
};

/** The places of the named lots as markers (kind `helipad` for the helipad, `place` for the rest). */
export function placeMarkers(): MapMarker[] {
  const out: MapMarker[] = [];
  for (const l of buildLots()) {
    if (!l.site) continue;
    const info = SITE_MARKERS[l.site];
    if (!info) continue;
    const [x, z] = lotCentre(l);
    out.push({ id: `site:${l.site}`, kind: l.site === 'helipad' ? 'helipad' : 'place', label: info.label, x, z, icon: info.icon });
  }
  return out;
}

export interface MapGoal {
  x: number;
  z: number;
  done: boolean;
  current: boolean;
  label: string;
}

/** Two markers closer than this (m) are the same place: the game's own marker wins over the lot's. */
export const SAME_PLACE = 24;

/**
 * Every marker of the map: the landmarks the game gives, the open mission goals (the current one is `mission` with id `goal:current`), the
 * places of the lots that the game does not mark itself, and the waypoint.
 */
export function buildMarkers(
  landmarks: readonly { id: string; label: string; x: number; z: number; icon: string }[],
  goals: readonly MapGoal[],
  waypoint: { x: number; z: number } | null,
  places: readonly MapMarker[] = placeMarkers(),
): MapMarker[] {
  const out: MapMarker[] = landmarks.map((l) => ({ id: `landmark:${l.id}`, kind: l.id === 'helipad' ? ('helipad' as const) : ('landmark' as const), label: l.label, x: l.x, z: l.z, icon: l.icon }));
  for (const p of places) {
    if (out.some((m) => m.kind !== 'waypoint' && Math.hypot(m.x - p.x, m.z - p.z) < SAME_PLACE)) continue;
    out.push(p);
  }
  goals.forEach((g, i) => {
    if (g.done) return;
    out.push({ id: g.current ? 'goal:current' : `goal:${i}`, kind: 'mission', label: g.label || 'Mission', x: g.x, z: g.z, icon: '\u2605' });
  });
  if (waypoint) out.push({ id: 'waypoint', kind: 'waypoint', label: 'Waypoint', x: waypoint.x, z: waypoint.z, icon: '\u{1F4CD}' });
  return out;
}

/** The marker under a tap at (mx, my) pixels, or null; the top-most kind wins (waypoint, mission, then the rest) and then the nearest. */
export function markerAt(markers: readonly MapMarker[], mx: number, my: number, view: MapView, radius = 18): MapMarker | null {
  const rank: Record<MarkerKind, number> = { waypoint: 0, mission: 1, landmark: 2, helipad: 2, place: 3 };
  let best: MapMarker | null = null;
  let bestKey = Infinity;
  for (const m of markers) {
    const [px, py] = worldToMap(m.x, m.z, view);
    const d = Math.hypot(px - mx, py - my);
    if (d > radius) continue;
    const key = rank[m.kind] * 1000 + d;
    if (key < bestKey) {
      bestKey = key;
      best = m;
    }
  }
  return best;
}

/** The legend of the map (the reference picture): an icon and what it means. */
export const MAP_LEGEND: readonly { icon: string; label: string }[] = [
  { icon: '\u{1F4CD}', label: 'Waypoint' },
  { icon: '\u2605', label: 'Mission' },
  { icon: '\u{1F3EB}', label: 'Place' },
  { icon: '\u{1F681}', label: 'Helipad' },
  { icon: '\u27A4', label: 'You' },
];
