/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Beat, Vec2 } from './types';

/** Scripted sword fight: Aron and the foe trade blows, then the foe collapses and lies on the ground. No real combat logic. */
export function fight(foe: string, hits = 2, cry = 'zombie-sounds', hero = 'hero'): Beat[] {
  const out: Beat[] = [
    { type: 'face', who: hero, toward: foe },
    { type: 'face', who: foe, toward: hero },
  ];
  // skeletons (bow in hand) shoot arrows instead of swinging
  const archer = foe.startsWith('sk') || foe.startsWith('pl'); // ids starting with "sk" are skeletons, "pl" pillagers (crossbow)
  for (let i = 0; i < hits; i++) {
    if (archer) {
      out.push({ type: 'shoot', who: foe, at: hero }); // the arrow itself plays the hit sound and makes the hero flinch
    } else {
      out.push({ type: 'anim', who: foe, anim: 'attack', seconds: 0.55 });
    }
    out.push({ type: 'anim', who: hero, anim: 'defend', seconds: 0.35 });
    out.push({ type: 'anim', who: hero, anim: 'attack', seconds: 0.7, sfx: 'sword-swing' });
    out.push({ type: 'sfx', name: 'hit_sound' });
  }
  out.push({ type: 'sfx', name: cry });
  out.push({ type: 'defeat', who: foe });
  out.push({ type: 'wait', seconds: 0.6 });
  return out;
}

/** Walk the hero next to a foe (stops 1.6 m short of it). */
/**
 * The hero turns to a chest (or any prop he is about to open) and the camera moves to the side, so the player sees how it is opened.
 * Put it right before the `chest-open-and-close` sound.
 */
export function chestShot(chest: Vec2, side: 'left' | 'right' = 'right', hero = 'hero'): Beat[] {
  return [
    { type: 'face', who: hero, toward: chest },
    { type: 'cam', shot: { kind: 'side', a: hero, at: chest, side } },
    { type: 'wait', seconds: 0.5 },
  ];
}

export function approach(foePos: Vec2, from: Vec2, hero = 'hero'): Beat {
  const dx = foePos[0] - from[0];
  const dz = foePos[1] - from[1];
  const d = Math.hypot(dx, dz) || 1;
  return { type: 'walk', who: hero, to: [foePos[0] - (dx / d) * 1.6, foePos[1] - (dz / d) * 1.6], speed: 3.2 };
}

/** The foe lands a hit on the hero. */
export const ouch = (hero = 'hero'): Beat[] => [{ type: 'sfx', name: 'character-Taking-damage' }, { type: 'anim', who: hero, anim: 'defend', seconds: 0.5 }];
