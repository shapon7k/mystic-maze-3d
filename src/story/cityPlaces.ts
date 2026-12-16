/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The places of the City that DO something (pure data and rules, no three.js, so they are easy to test):
 *
 *   hospital   Hospital         fills the hero's health for $30
 *   police     Police Station   pays the fine and clears the wanted stars ($100 per star); a hero who was BUSTED wakes up in front of it
 *   clothes    Clothing Store   a new top for $20 (each visit: the next colour of the Lobby's list; it is saved in the profile)
 *   safehouse  Safe House       free: fills the health and sleeps until 8:00 AM (the game itself is kept by saveGame.ts, all the time)
 *   lobby      My Apartment     free: opens the LOBBY (character, outfit, animations, car) like a wardrobe / garage building in GTA. The game
 *                               is paused where it is and goes on when the Lobby is closed (App.tsx handleOpenLobby / handleCloseLobby)
 *
 * Every place stands on its own block (cell) and has an ENTRY point on the pavement in front of its door: a glowing ring (PlacesBuilder.ts).
 * Walk into the ring and the USE button appears (components/PlaceButton.tsx); CityDirector applies the result of `usePlace`.
 */

export type PlaceId = 'hospital' | 'police' | 'clothes' | 'safehouse' | 'lobby';

export interface Place {
  id: PlaceId;
  label: string;
  /** One emoji, used on the minimap. */
  icon: string;
  /** The block (cell) it stands on. */
  cell: [number, number];
  /** Colour of the building, of the ring and of the beam. */
  color: number;
  /** Footprint (width along x, depth along z) and height of the building, in metres. */
  size: { w: number; d: number; h: number };
}

/** Roads every 40 m (CITY.spacing in CityBuilder.ts): the block of cell (i, j) is centred at (40 i + 20, 40 j + 20). */
const SPACING = 40;

export const PLACES: Place[] = [
  { id: 'hospital', label: 'Hospital', icon: '\u{1F3E5}', cell: [1, 1], color: 0xe53935, size: { w: 14, d: 9, h: 9 } },
  { id: 'police', label: 'Police Station', icon: '\u{1F693}', cell: [-1, 1], color: 0x2a5bd7, size: { w: 14, d: 9, h: 6 } },
  { id: 'clothes', label: 'Clothing Store', icon: '\u{1F455}', cell: [1, -1], color: 0xe0559c, size: { w: 12, d: 8, h: 5 } },
  { id: 'safehouse', label: 'Safe House', icon: '\u{1F3E0}', cell: [-6, -7], color: 0xffa726, size: { w: 10, d: 8, h: 4.5 } },
  // the hero's home, one block from where the game starts: the door of the Lobby
  { id: 'lobby', label: 'My Apartment', icon: '\u{1F6CB}', cell: [-1, -1], color: 0x8e6bd8, size: { w: 12, d: 8, h: 8 } },
];

export const PLACE_BY_ID: Record<PlaceId, Place> = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<PlaceId, Place>;

/** Centre of the block of a place. */
export function placeCentre(p: Place): [number, number] {
  return [SPACING * p.cell[0] + SPACING / 2, SPACING * p.cell[1] + SPACING / 2];
}

/** Where the building stands: its centre (a little north of the block centre, so the entry is in front of it). */
export function placeBuilding(p: Place): { x: number; z: number } {
  const [cx, cz] = placeCentre(p);
  return { x: cx, z: cz - 2 };
}

/** The entry ring: on the pavement in front (south) of the door. */
export function placeEntry(p: Place): [number, number] {
  const [cx, cz] = placeCentre(p);
  return [cx, cz + 8];
}

/** Radius (m) of the ring: standing inside it shows the USE button. */
export const PLACE_RADIUS = 3.2;

/** The place whose entry ring the point (x, z) is in, or null. */
export function nearestPlace(x: number, z: number, r = PLACE_RADIUS): Place | null {
  let best: Place | null = null;
  let bd = r;
  for (const p of PLACES) {
    const [ex, ez] = placeEntry(p);
    const d = Math.hypot(x - ex, z - ez);
    if (d <= bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** True when the cell (i, j) is a block that belongs to a place (no random buildings are put there). */
export function isPlaceCell(i: number, j: number): boolean {
  return PLACES.some((p) => p.cell[0] === i && p.cell[1] === j);
}

/** What the hero has, as far as the places care. */
export interface PlaceCtx {
  cash: number;
  stars: number;
  hp: number;
  maxHp: number;
  /** Hour of the day (0-24), or null when the scene has no clock. */
  hour: number | null;
}

export const HOSPITAL_PRICE = 30;
export const CLOTHES_PRICE = 20;
export const BAIL_PER_STAR = 100;
/** The safe house wakes the hero at this hour. */
export const WAKE_HOUR = 8;

export interface PlaceOffer {
  id: PlaceId;
  /** The text of the USE button, e.g. "Treatment $30". */
  text: string;
  price: number;
  /** False when using it now would do nothing (already healthy, not wanted) or the hero cannot pay. */
  ok: boolean;
  /** Why it is not ok (shown under the button). */
  why: string;
}

export function placeOffer(id: PlaceId, c: PlaceCtx): PlaceOffer {
  switch (id) {
    case 'hospital': {
      const full = c.hp >= c.maxHp - 0.5;
      const poor = c.cash < HOSPITAL_PRICE;
      return { id, text: `Treatment $${HOSPITAL_PRICE}`, price: HOSPITAL_PRICE, ok: !full && !poor, why: full ? 'You are healthy.' : poor ? 'Not enough cash.' : '' };
    }
    case 'police': {
      const price = BAIL_PER_STAR * c.stars;
      return { id, text: c.stars > 0 ? `Pay the fine $${price}` : 'Pay the fine', price, ok: c.stars > 0 && c.cash >= price, why: c.stars === 0 ? 'You are not wanted.' : c.cash < price ? 'Not enough cash.' : '' };
    }
    case 'clothes': {
      const poor = c.cash < CLOTHES_PRICE;
      return { id, text: `New top $${CLOTHES_PRICE}`, price: CLOTHES_PRICE, ok: !poor, why: poor ? 'Not enough cash.' : '' };
    }
    case 'safehouse':
      return { id, text: 'Sleep until morning', price: 0, ok: true, why: '' };
    case 'lobby':
      return { id, text: 'Open Lobby', price: 0, ok: true, why: '' };
  }
}

export interface PlaceResult {
  ok: boolean;
  message: string;
  /** Cash to take away (0 when nothing was paid). */
  cost: number;
  /** New health (hospital, safe house). */
  hp?: number;
  /** The wanted stars are gone (police). */
  clearWanted?: boolean;
  /** The next colour for the top (clothes store). */
  nextTop?: boolean;
  /** The time of day jumps to this hour (safe house). */
  sleepTo?: number;
  /** The Lobby opens (My Apartment). */
  openLobby?: boolean;
}

/** What using the place does. Nothing is changed here: the caller applies the result. */
export function usePlace(id: PlaceId, c: PlaceCtx): PlaceResult {
  const o = placeOffer(id, c);
  if (!o.ok) return { ok: false, message: o.why, cost: 0 };
  switch (id) {
    case 'hospital':
      return { ok: true, message: `Treated. Health full (-$${o.price})`, cost: o.price, hp: c.maxHp };
    case 'police':
      return { ok: true, message: `Fine paid (-$${o.price}). You are free to go`, cost: o.price, clearWanted: true };
    case 'clothes':
      return { ok: true, message: `New top! (-$${o.price})`, cost: o.price, nextTop: true };
    case 'safehouse':
      return { ok: true, message: 'You slept until 8:00 AM. Health full', cost: 0, hp: c.maxHp, sleepTo: WAKE_HOUR };
    case 'lobby':
      return { ok: true, message: 'Welcome home', cost: 0, openLobby: true };
  }
}

/** The colour that follows `current` in `list` (the first one when `current` is not in it or is the last). */
export function nextInList(list: number[], current: number | undefined): number {
  const i = current === undefined ? -1 : list.indexOf(current);
  return list[(i + 1) % list.length];
}
