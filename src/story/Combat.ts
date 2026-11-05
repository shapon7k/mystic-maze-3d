/**
 * Pure combat rules for story-mode fights (no THREE, no DOM): weapon stats, foe defaults, hit checks and the
 * hero's dodge / cooldown timers. StoryDirector drives them every frame; tests/combat.test.ts covers the maths.
 */

export interface WeaponStats {
  /** Damage per hit. */
  dmg: number;
  /** Seconds between two attacks. */
  cooldown: number;
  /** Metres a hit reaches. */
  reach: number;
  /** Half-angle (radians) of the hit cone in front of the hero. */
  arc: number;
  ranged: boolean;
}

/** Same order as WEAPONS in game/Skins.ts. */
export const WEAPON_STATS: WeaponStats[] = [
  { dmg: 20, cooldown: 0.55, reach: 2.3, arc: 0.9, ranged: false }, // Diamond Sword
  { dmg: 18, cooldown: 0.5, reach: 2.3, arc: 0.9, ranged: false }, // Frost Sword
  { dmg: 14, cooldown: 0.32, reach: 2.2, arc: 0.8, ranged: false }, // Katana (fast)
  { dmg: 12, cooldown: 0.85, reach: 10, arc: 0.3, ranged: true }, // Bow
  { dmg: 28, cooldown: 0.7, reach: 2.5, arc: 0.95, ranged: false }, // Master Sword
  { dmg: 34, cooldown: 0.95, reach: 2.6, arc: 1.0, ranged: false }, // Dark Blade (slow, heavy)
  { dmg: 16, cooldown: 0.75, reach: 10, arc: 0.3, ranged: true }, // Ice Bow
];

export function weaponStats(index: number): WeaponStats {
  return WEAPON_STATS[index] ?? WEAPON_STATS[0];
}

export const HERO_MAX_HP = 100;
/** Seconds the hero cannot be hurt while dodging. */
export const DODGE_IFRAMES = 0.45;
export const DODGE_DISTANCE = 3.4;
export const DODGE_TIME = 0.3;
export const DODGE_COOLDOWN = 0.9;
/** Delay between pressing Attack and the hit landing (the swing's wind-up). */
export const ATTACK_HIT_DELAY = 0.14;
/** The hero may be this much further than `reach` from a foe and still be turned toward it (aim assist). */
export const AIM_ASSIST = 1.2;
/** After a won fight the hero is healed up to this share of max health. */
export const HEAL_AFTER_FIGHT = 0.6;

export interface FoeSpec {
  id: string;
  /** Hits a default Diamond Sword needs (health = hits x 20). Default 2. */
  hits?: number;
  hp?: number;
  dmg?: number;
  speed?: number;
  ranged?: boolean;
  /** Sound played when this foe dies (overrides the beat's). */
  cry?: string;
}

export interface FoeStats {
  hp: number;
  dmg: number;
  speed: number;
  ranged: boolean;
  /** Seconds the red "!" shows before the blow lands (time to dodge). */
  windup: number;
  /** Seconds between two attacks. */
  rest: number;
}

export function foeStats(spec: FoeSpec): FoeStats {
  const hits = spec.hits ?? 2;
  const boss = hits >= 3;
  const ranged = spec.ranged ?? (spec.id.startsWith('sk') || spec.id.startsWith('pl'));
  return {
    hp: spec.hp ?? hits * 20,
    dmg: spec.dmg ?? (boss ? 12 : ranged ? 7 : 9),
    speed: spec.speed ?? (boss ? 2.2 : 2.5),
    ranged,
    windup: boss ? 0.55 : ranged ? 0.8 : 0.6,
    rest: boss ? 1.1 : 1.5,
  };
}

/** Is a target at (tx, tz) inside the hero's cone? `yaw` follows the project's convention (0 faces +Z). */
export function inCone(ax: number, az: number, yaw: number, tx: number, tz: number, reach: number, halfArc: number): boolean {
  const dx = tx - ax;
  const dz = tz - az;
  const d = Math.hypot(dx, dz);
  if (d > reach) return false;
  if (d < 0.5) return true;
  let diff = Math.atan2(dx, dz) - yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= halfArc;
}

/** Health after a hit (never below 0). */
export function takeDamage(hp: number, dmg: number): number {
  return Math.max(0, hp - dmg);
}

export function healedAfterFight(hp: number, max = HERO_MAX_HP): number {
  return Math.max(hp, Math.round(max * HEAL_AFTER_FIGHT));
}

/** The hero's timers: attack cooldown, dodge dash, invulnerability. */
export class HeroTimers {
  atk = 0;
  dodgeCd = 0;
  dash = 0;
  invuln = 0;

  update(dt: number) {
    this.atk = Math.max(0, this.atk - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.dash = Math.max(0, this.dash - dt);
    this.invuln = Math.max(0, this.invuln - dt);
  }
  get canAttack() {
    return this.atk <= 0 && this.dash <= 0;
  }
  startAttack(stats: WeaponStats) {
    this.atk = stats.cooldown;
  }
  get canDodge() {
    return this.dodgeCd <= 0 && this.dash <= 0;
  }
  startDodge() {
    this.dash = DODGE_TIME;
    this.invuln = DODGE_IFRAMES;
    this.dodgeCd = DODGE_COOLDOWN;
  }
  get vulnerable() {
    return this.invuln <= 0;
  }
}

/** What the HUD shows during a fight (sent to the UI about 20 times a second). */
export interface CombatUi {
  heroHp: number;
  heroMax: number;
  foes: { name: string; hp: number; max: number }[];
  /** Index into WEAPONS held by the hero. */
  weapon: number;
  /** Share (0-1) of the attack / dodge cooldown still left; 0 = ready. */
  atk: number;
  dodge: number;
  /** Counts up every time the hero is hurt (the HUD flashes red on change). */
  hurt: number;
  /** True when the hero has just fallen and the fight is about to restart. */
  down: boolean;
}

/** A mob's voice is heard at full volume within MOB_NEAR metres and fades to silence at MOB_FAR. */
export const MOB_NEAR = 4;
export const MOB_FAR = 16;
export function mobVoiceGain(distance: number): number {
  if (!isFinite(distance)) return 0;
  return Math.max(0, Math.min(1, (MOB_FAR - distance) / (MOB_FAR - MOB_NEAR)));
}
