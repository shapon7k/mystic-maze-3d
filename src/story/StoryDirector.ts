/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { GfxContext } from '../debug/gfxCore';
import * as THREE from 'three';
import { PlayerCharacter, CharacterPalette } from '../game/PlayerCharacter';
import { getSkinTexture, getWeaponTexture, getMobTexture, getArrowTexture, getPearlTexture, WEAPONS } from '../game/Skins';
import { CameraDirector, ActorPose } from './CameraDirector';
import { Village, type MapWater } from './VillageBuilder';
import { buildCity } from './CityBuilder';
import { buildIsland } from './IslandBuilder';
import type { RoadEdge } from '../world/worldPlan';
import { Moon } from './Moon';
import { Body, createMob, isQuadMob } from './Mobs';
import { getHeroModel, HERO_MODELS } from './heroChoice';
import { getCarChoice, getHeroLook } from './profile';
import type { HumanModelKind } from './HumanModel';
import { skyAtHour, clockLabel } from './Atmosphere';
import { OpenWorld, CAR_STATS, HELI_STATS, PLANE_STATS, WorldUi } from './OpenWorld';
import { CarStyle } from './CarModels';
import { createVehicle } from './CityModels';
import { CheatBlocks, CheatId, CHEAT_CLUSTER_HALF } from './CheatBlocks';
import { Beat, Episode, Shot, Vec2 } from './types';
import { mobVoiceGain, ATTACK_HIT_DELAY, AIM_ASSIST, CombatUi, DODGE_COOLDOWN, DODGE_DISTANCE, DODGE_TIME, FoeStats, HERO_MAX_HP, HeroTimers, foeStats, healedAfterFight, inCone, takeDamage, weaponStats } from './Combat';

export interface StoryCallbacks {
  /** Dialogue line (typed out progressively). `null` hides the box. */
  onDialogue?: (d: { name: string; text: string; done: boolean } | null) => void;
  onObjective?: (text: string | null) => void;
  /** True while the player is steering the hero (UI shows joystick, hides letterbox bars). */
  onControl?: (controlling: boolean) => void;
  onTitle?: (t: { text: string; sub?: string } | null) => void;
  onToast?: (text: string, icon?: string) => void;
  /** Time-of-day label such as "8:00 AM" (null hides the clock). */
  onClock?: (label: string | null) => void;
  onSfx?: (name: string, volume?: number) => void;
  onMusic?: (name: string | null, volume?: number, loop?: boolean) => void;
  /** True while the hero walks (looping footsteps). */
  onFootsteps?: (active: boolean) => void;
  /** The car's engine while the hero drives: 0 (idle) .. 1 (full speed); `null` = engine off (the hero got out). */
  onEngine?: (speed: number | null) => void;
  onEnd?: (e: { text: string; sub?: string }) => void;
  /** Health bars / cooldowns while a `battle` beat runs; `null` when no fight is on. */
  onCombat?: (c: CombatUi | null) => void;
  /** Minimap data while a `drive` beat runs; `null` hides the map. */
  onMap?: (m: MapUi | null) => void;
  /** Free-roam button state (`roam` beat): in the car, or on foot next to it; `null` hides it. */
  onRoam?: (r: { inCar: boolean; canEnter: boolean } | null) => void;
  /** Cash, wanted stars and the delivery job of the free-roam City; `null` hides them. */
  onWorld?: (u: WorldUi | null) => void;
  /** A `choice` beat: the question and the button labels (`null` hides them). The UI answers with `choose(index)`. */
  onChoice?: (c: { prompt: string; options: string[] } | null) => void;
}


/** Minimap state: static layout of the city plus the car and the mission markers. */
export interface MapUi {
  bounds: number;
  roads: number[][];
  buildings: number[][];
  /** The island: land outlines in world metres (the sea is painted around them). */
  land?: [number, number][][];
  /** The island: road edges for the minimap. */
  roadEdges?: readonly RoadEdge[];
  /** The island: river and lakes for the minimap. */
  water?: MapWater;
  x: number;
  z: number;
  /** Heading as used by the scene (forward = (-sin h, -cos h)). */
  heading: number;
  speed: number;
  goals: { x: number; z: number; done: boolean; current: boolean; label: string }[];
  /** Named places (School, Car Garage ...) that are always marked on the map. */
  landmarks: { id: string; label: string; x: number; z: number; icon: string }[];
  /** True while the player drives the car (the HUD then shows the steering hints instead of the attack / jump buttons). */
  inCar: boolean;
  /** True while the player flies the helicopter (the HUD then shows the helicopter controls: joystick, UP / DOWN, LAND). */
  air?: boolean;
  /** The helicopter's height above the ground in metres (the altitude meter). */
  alt?: number;
}

export interface StoryOptions {
  aspect: number;
  callbacks?: StoryCallbacks;
}

interface Actor {
  id: string;
  name: string;
  ch: Body;
  wander: boolean;
  home: Vec2;
  wanderTimer: number;
  x: number;
  z: number;
  walk: { to: Vec2; speed: number; side?: number; stuck?: number } | null;
  turnDir: Vec2 | null;
  turnTimer: number;
  moveSpeed: number;
  /** Height above the ground and forward lean (radians): only non-zero while flying. */
  y: number;
  pitch: number;
  wings: THREE.Group | null;
  /** 0 = standing, 1 = lying on the ground (beaten). */
  fall: number;
  /** Height of the ground under the actor (stairs, ledges). */
  ground: number;
  /** Speed (m/s) of a fight movement this frame (0 = none); drives the walking pose. */
  moving: number;
  kind: string;
  scale: number;
}

interface Foe {
  a: Actor;
  st: FoeStats;
  hp: number;
  max: number;
  cd: number;
  wind: number;
  flinch: number;
  dead: boolean;
  deadT: number;
  cry?: string;
  startX: number;
  startZ: number;
  mark: THREE.Group;
}

interface Arrow {
  g: THREE.Group;
  sx: number;
  sz: number;
  tx: number;
  tz: number;
  t: number;
  dur: number;
  foe: Foe | null; // set: the hero's arrow flying at this foe; null: a foe's arrow flying at the hero
  dmg: number;
}

type Runner = (dt: number) => boolean;

const ZOMBIE: CharacterPalette = { skin: 0x5f9e4c, hair: 0x3d6b2f, shirt: 0x2a7ab0, pants: 0x3a3a8a, shoe: 0x2b2b2b };
const SKELETON: CharacterPalette = { skin: 0xdcdcd2, hair: 0xdcdcd2, shirt: 0xcfcfc4, pants: 0xbdbdb2, shoe: 0xa8a89e };
/** How far the camera keeps away from a wall face (the near plane would otherwise show the wall's inside). */
const CAM_WALL_MARGIN = 0.35;
const HERO_RADIUS = 0.45;
/** Jump: take-off speed (m/s) and gravity (m/s²) give a ~1.1 m leap, enough for a 0.9 m hedge or a 0.78 m desk. */
const JUMP_SPEED = 6.4;
const GRAVITY = 18;
/** Helicopter: climb speed of the UP button (m/s), descent speed of LAND (m/s), ceiling (m) and the taxi speed on the ground (m/s). */
const HELI_CLIMB = 9;
const HELI_LAND = 7;
const HELI_CEILING = 60;
const HELI_TAXI = 4;
// the propeller plane: it must be faster than PLANE_TAKEOFF to climb and than PLANE_STALL to stay up (it sinks below that)
const PLANE_TAKEOFF = 24;
const PLANE_STALL = 20;
const PLANE_CRUISE = 30;
const PLANE_CLIMB = 8;
const PLANE_DESCEND = 11;
const PLANE_LAND = 6;
const PLANE_SINK = 7;
const PLANE_CEILING = 90;
/** Sound effects that are a mob's voice, and the body kinds that can make each one. */
const MOB_VOICES: Record<string, string[]> = {
  'zombie-sounds': ['zombie', 'dried', 'marsh'],
  'skeleton-noise': ['skeleton', 'ice_skeleton'],
};
/** Sounds of the City car (registry: src/game/Sounds.ts). Free roam plays them here; the missions play their own as episode beats. */
const CAR_SOUNDS = { door: 'car-door', start: 'car-engine-start' } as const;
const WALKER_RADIUS = 0.35;
const CAM_DIST = 4.2;
const TYPE_CPS = 40;

/**
 * Runs an Episode: owns its own scene + camera, plays the beats in order (cutscene, dialogue, walking,
 * emotes) and hands the hero to the player during `control` beats.
 */
export class StoryDirector {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public finished = false;
  public controlling = false;
  /** Multiplier for look drag (settings). */
  public lookSensitivity = 1;

  private readonly episode: Episode;
  private readonly cb: StoryCallbacks;
  private readonly village: Village;
  private readonly director = new CameraDirector();
  private readonly actors = new Map<string, Actor>();
  private readonly marker: THREE.Mesh;
  private readonly sun: THREE.DirectionalLight;
  private readonly moon: Moon;
  private readonly hemi: THREE.HemisphereLight;
  private hour: number | null = null;
  private hourFrom = 0;
  private hourTo = 0;
  private hourT = 1;
  private hourDur = 1;

  private beatIndex = 0;
  private lastObjective: string | null = null;
  private cur: Runner | null = null;
  private time = 0;
  private skipping = false;
  private lastSpeaker: string | null = null;
  private advanceRequested = false;
  private waitingWalker: Actor | null = null;
  private stepsOn = false;
  private readonly flyDisposables: { dispose(): void }[] = [];

  // cheat blocks
  private readonly cheats: CheatBlocks;
  private cheatsPlaced = false;
  private cheatsAnnounced = false;
  private speedMul = 1;
  private cheatWeapon = -1;

  // combat
  private battling = false;
  private exploring = false;
  private camDist = CAM_DIST;
  /** The hero's health, carried from fight to fight. */
  private heroHp = HERO_MAX_HP;
  private wantAttack = false;
  private wantDodge = false;
  // jumping / climbing (hero only): `Actor.y` is the height of his feet above the ground
  private heroVy = 0;
  private wantJump = false;
  /** True while the hero rides in the car (`drive` beat). */
  private driving = false;
  private swingCd = 0;
  // minimap
  private mapShown = false;
  private mapT = 0;
  private mapGoalsFn: (() => MapUi['goals']) | null = null;
  private chosenWeapon: number | null = null;
  private readonly weaponOf = new WeakMap<Body, number>();
  private curTarget: Vec2 | null = null;
  private markerBase = 7;

  // control state
  private moveX = 0;
  private moveY = 0;
  private yaw = 0;
  private pitch = 0.18;
  private blend = 1;
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();
  private readonly orbitPos = new THREE.Vector3();
  private readonly orbitLook = new THREE.Vector3();
  private readonly camPos = new THREE.Vector3(0, 8, 50);
  private readonly camLook = new THREE.Vector3(0, 1.5, 30);

  constructor(episode: Episode, opts: StoryOptions) {
    this.episode = episode;
    const userCb = opts.callbacks ?? {};
    this.cb = { ...userCb, onObjective: (t) => { this.lastObjective = t; userCb.onObjective?.(t); } };
    try {
      const w = Number(localStorage.getItem('mm3d-weapon'));
      if (localStorage.getItem('mm3d-weapon') !== null && Number.isInteger(w) && w >= 0 && w < WEAPONS.length) this.chosenWeapon = w;
    } catch {
      // no storage: the story's own weapons are used
    }
    this.camera = new THREE.PerspectiveCamera(60, opts.aspect, 0.1, 400);

    this.scene.background = new THREE.Color(0x87c9f5);
    this.scene.fog = new THREE.FogExp2(0xbfe4f8, 0.011);
    this.hemi = new THREE.HemisphereLight(0xdff1ff, 0x6a8a4a, 1.05);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1d0, 1.9);
    this.sun.position.set(24, 40, 16);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun);
    this.heroLamp = new THREE.SpotLight(0xffe2b0, 0, 26, 0.75, 0.7, 1.3);
    this.heroLamp.castShadow = true;
    this.heroLamp.shadow.mapSize.set(512, 512);
    this.heroLamp.shadow.bias = -0.0006;
    this.heroLamp.visible = false;
    this.scene.add(this.heroLamp, this.heroLamp.target);
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffd59a, 0, 24, 1.5);
      pl.visible = false;
      this.streetLights.push(pl);
      this.scene.add(pl);
    }
    this.moon = new Moon(episode.moonPhase ?? 0.5);
    this.scene.add(this.moon.sprite);

    this.village = episode.world === 'island' ? buildIsland() : buildCity();
    this.scene.add(this.village.group);

    this.cheats = new CheatBlocks((id) => this.triggerCheat(id));
    this.scene.add(this.cheats.group);
    this.village.colliders.push(...this.cheats.colliders);
    this.village.sfx = (n, v) => this.cb.onSfx?.(n, v);

    const markerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45, depthWrite: false });
    this.marker = new THREE.Mesh(new THREE.BoxGeometry(0.5, 14, 0.5), markerMat);
    this.marker.visible = false;
    this.scene.add(this.marker);

    for (const def of episode.actors) {
      let ch: Body;
      // the City hero is the body the player chose (Jay or Lena); other human actors are as the episode says
      const kind = def.hero && def.kind === 'human_3d' ? HERO_MODELS[getHeroModel()].kind : def.kind ?? 'human';
      if (isQuadMob(kind)) {
        // the hero wears the dress made in the Lobby for the body played
        ch = createMob(kind, def.hero && def.kind === 'human_3d' ? getHeroLook(getHeroModel()) : undefined);
      } else if (kind === 'zombie' || kind === 'skeleton' || kind === 'ice_skeleton' || kind === 'brute' || kind === 'mage' || kind === 'raider' || kind === 'marsh' || kind === 'dried') {
        const zt = getMobTexture(kind);
        const pc = zt ? new PlayerCharacter(undefined, zt) : new PlayerCharacter(kind === 'zombie' || kind === 'dried' ? ZOMBIE : SKELETON);
        if (kind === 'brute') this.applyWeapon(pc, 5);
        else if (kind === 'raider') this.applyWeapon(pc, 3);
        else if (kind === 'mage') pc.setWeapon(null);
        else if (kind !== 'zombie' && kind !== 'dried') this.applyWeapon(pc, 3);
        else pc.setWeapon(null);
        if (kind === 'zombie' || kind === 'dried') pc.sword.visible = false;
        ch = pc;
      } else {
        const skinIdx = def.skin;
        const pc = new PlayerCharacter(undefined, getSkinTexture(skinIdx) ?? undefined);
        if (def.hero) this.applyWeapon(pc, def.weapon ?? 0);
        else if (typeof def.weapon === 'number') this.applyWeapon(pc, def.weapon);
        else pc.setWeapon(null);
        ch = pc;
      }
      ch.root.rotation.order = 'YXZ'; // yaw first, then lean forward (flying)
      ch.setFacing(def.yaw ?? 0);
      ch.root.position.set(def.pos[0], 0, def.pos[1]);
      ch.root.visible = !def.hidden;
      if (def.scale && def.scale !== 1) ch.root.scale.setScalar(def.scale);
      this.scene.add(ch.root);
      ch.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
      });
      this.actors.set(def.id, { id: def.id, name: def.name, ch, x: def.pos[0], z: def.pos[1], walk: null, turnDir: null, turnTimer: 0, moveSpeed: 3.6, y: 0, pitch: 0, wings: null, fall: 0, ground: this.village.heightAt?.(def.pos[0], def.pos[1]) ?? 0, wander: !!def.wander, home: def.pos, wanderTimer: Math.random() * 3, moving: 0, kind, scale: def.scale ?? 1 });
    }
    this.minLight = episode.minLight ?? 0;
    if (typeof episode.startHour === 'number') {
      this.hour = this.hourFrom = this.hourTo = episode.startHour;
      this.applyHour(episode.startHour);
    }
    const h0 = this.actors.get('hero');
    if (h0) this.village.focus?.(h0.x, h0.z);
    this.poseAll(0);
  }

  // ---------------------------------------------------------------- public API

  public setMove(x: number, y: number) {
    this.moveX = Math.max(-1, Math.min(1, x));
    this.moveY = Math.max(-1, Math.min(1, y));
  }

  /** Helicopter UP / DOWN buttons: +1 climbs, -1 descends, 0 hovers at the current height. Ignored unless a helicopter is being flown. */
  public setLift(v: number) {
    this.liftIn = Math.max(-1, Math.min(1, v));
  }

  /** LAND button: the helicopter / plane slows down and settles on the ground by itself (UP / DOWN cancel it). */
  public landHelicopter() {
    const v = this.roamCar;
    if (this.driving && v && (v.style === 'heli' || v.style === 'plane')) this.landCmd = true;
  }

  public addLook(dx: number, dy: number) {
    if (!this.controlling) return;
    this.yaw -= dx * 0.005 * this.lookSensitivity;
    this.pitch = Math.max(-0.6, Math.min(0.45, this.pitch + dy * 0.004 * this.lookSensitivity));
  }

  /**
   * Plays a sound effect. Mob voices (zombie, skeleton, villager/illager) only play near the mob that makes them:
   * full volume within MOB_NEAR metres of the hero, fading out to silence at MOB_FAR, and nothing if no such mob is around.
   */
  private sfx(name: string, volume = 1, source?: Actor) {
    const kinds = MOB_VOICES[name];
    if (!kinds) {
      this.cb.onSfx?.(name, volume);
      return;
    }
    const hero = this.actors.get('hero');
    if (!hero) return;
    let best = Infinity;
    const consider = (a: Actor) => {
      const d = Math.hypot(a.x - hero.x, a.z - hero.z);
      if (d < best) best = d;
    };
    if (source) consider(source);
    else {
      this.actors.forEach((a) => {
        if (a === hero || !a.ch.root.visible || a.fall >= 1) return;
        if (kinds.includes(a.kind) || (name === 'zombie-sounds' && a.scale > 1)) consider(a);
      });
    }
    const v = volume * mobVoiceGain(best);
    if (v > 0.03) this.cb.onSfx?.(name, v);
  }

  /** Story flags set by `choice` beats (saved by the story later), and the car a `choice` picked for the next drives. */
  public readonly flags: Record<string, string> = {};
  /** The next job of the running story (set by `checkpoint` beats); null in plain free roam. The save keeps it. */
  public storyJob: number | null = null;
  private carOverride: { color: number; style: CarStyle } | null = null;
  private pendingChoice: ((i: number) => void) | null = null;
  private minLight = 0;
  /** Night lights: a warm spotlight over the hero (his own light and shadow) and four lights that hop to the nearest street lamps. */
  private heroLamp!: THREE.SpotLight;
  private streetLights: THREE.PointLight[] = [];
  private lampT = 0;
  private nightOn = false;
  private roamCar: { group: THREE.Group; x: number; z: number; h: number; style: CarStyle | 'heli' | 'plane' } | null = null;
  private heliUsed = false;
  private planeUsed = false;
  /** Helicopter input: the UP / DOWN buttons (-1..1) and the LAND command. */
  private liftIn = 0;
  private landCmd = false;
  /** Cars the hero left standing (any of them can be entered again). */
  private parkedCars: { group: THREE.Group; x: number; z: number; h: number; style: CarStyle | 'heli' | 'plane' }[] = [];
  private world: OpenWorld | null = null;
  private dayClock = 0;
  private wantInteract = false;
  private walkMul = 1;

  /** Get in / out of the car (only during a `roam` beat). */
  public interact() {
    this.wantInteract = true;
  }

  /** Attack button: a real hit during a fight, a sword swing whenever the player walks. */
  public attack() {
    if (this.battling || this.exploring || (this.controlling && !this.driving)) this.wantAttack = true;
  }

  /** Jump button: leaps ~1.1 m high, enough to climb onto desks, benches and hedges (colliders with a `top`). */
  public jump() {
    if (this.controlling && !this.driving) this.wantJump = true;
  }

  /** Dodge button: a quick dash with a short invulnerable moment. */
  public dodge() {
    if (this.battling || this.exploring) this.wantDodge = true;
  }

  /** Equips weapon `index` (WEAPONS) during a fight; the choice is remembered for later fights. */
  public selectWeapon(index: number) {
    const hero = this.actors.get('hero');
    if (!(this.battling || this.exploring) || !hero || index < 0 || index >= WEAPONS.length) return;
    this.chosenWeapon = index;
    this.applyWeapon(hero.ch, index);
    try {
      localStorage.setItem('mm3d-weapon', String(index));
    } catch {
      // storage unavailable: the choice just lasts for this session
    }
  }

  /** Tap: finish typing the current line, or move on to the next. */
  /** The player pressed a button of a `choice` beat. */
  public choose(i: number) {
    this.pendingChoice?.(i);
  }

  public advance() {
    this.advanceRequested = true;
  }

  /** Fast-forwards to the next player-controlled section (or the end). */
  public skip() {
    if (!this.controlling && !this.finished) this.skipping = true;
  }

  public resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Snapshot for the graphic bug logger (src/debug). */
  public getDebugInfo(): GfxContext {
    const beat = this.episode.beats[this.beatIndex - 1];
    let info = '';
    if (beat) {
      try { info = JSON.stringify(beat).slice(0, 110); } catch { info = beat.type; }
    }
    const h = this.heroPosition;
    const c = this.camera.position;
    return {
      episode: this.episode.id,
      title: this.episode.title,
      scene: this.episode.scene ?? 'village',
      beat: this.beatIndex - 1,
      beatInfo: info,
      objective: this.lastObjective,
      controlling: this.controlling,
      hero: [Math.round(h.x * 100) / 100, Math.round(h.z * 100) / 100],
      camera: [Math.round(c.x * 100) / 100, Math.round(c.y * 100) / 100, Math.round(c.z * 100) / 100],
      yaw: Math.round(this.yaw * 100) / 100,
      pitch: Math.round(this.pitch * 100) / 100,
    };
  }

  public get heroPosition(): { x: number; z: number } {
    const h = this.actors.get('hero');
    return h ? { x: h.x, z: h.z } : { x: 0, z: 0 };
  }

  public update(delta: number) {
    const dt = Math.min(delta, 0.05);
    if (!this.finished) {
      if (this.skipping) {
        let guard = 0;
        while (this.skipping && !this.finished && guard++ < 400) this.step(0.1);
        this.skipping = false;
      } else {
        this.step(dt);
      }
    }
    this.advanceRequested = false;
    this.time += dt;
    this.updateHeroMotion(dt);
    this.updateMapUi(dt);
    const hz = this.actors.get('hero');
    if (hz) this.village.focus?.(hz.x, hz.z);
    this.village.setHour?.(this.hour);
    this.village.setRain?.(this.world?.rain ?? 0);
    this.village.update(this.time);
    const hero = this.actors.get('hero');
    if (hero) this.cheats.update(this.time, hero.x, hero.z, this.controlling);
    this.moon.update(this.hour, this.camera);
    this.updateSky(dt);
    this.updateNightLights(dt);
    this.updateFootsteps();
    this.poseAll(dt);
    this.updateCamera(dt);
  }

  public render(renderer: THREE.WebGLRenderer) {
    renderer.render(this.scene, this.camera);
  }

  public dispose() {
    this.flyDisposables.forEach((x) => x.dispose());
    this.actors.forEach((a) => a.ch.dispose());
    this.world?.dispose();
    this.village.dispose();
    this.cheats.dispose();
    this.moon.dispose();
    this.marker.geometry.dispose();
    (this.marker.material as THREE.Material).dispose();
    this.sun.shadow.map?.dispose();
    this.cb.onDialogue?.(null);
    this.cb.onObjective?.(null);
    this.cb.onTitle?.(null);
    this.cb.onClock?.(null);
    this.cb.onFootsteps?.(false);
    this.cb.onEngine?.(null);
    this.cb.onMusic?.(null);
  }

  // ---------------------------------------------------------------- beat runner

  private step(dt: number) {
    let guard = 0;
    while (!this.finished && guard++ < 24) {
      if (!this.cur) {
        const beat = this.episode.beats[this.beatIndex++];
        if (!beat) {
          this.finished = true;
          return;
        }
        this.cur = this.begin(beat);
      }
      if (this.cur(dt)) {
        this.cur = null;
        dt = 0;
        continue;
      }
      break;
    }
    // actors that are walking in parallel keep moving
    this.actors.forEach((a) => {
      if (a.wander && !a.walk && a.ch.root.visible) {
        a.wanderTimer -= dt;
        if (a.wanderTimer <= 0) {
          a.wanderTimer = 3 + Math.random() * 5;
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * 3;
          a.walk = { to: [a.home[0] + Math.cos(ang) * r, a.home[1] + Math.sin(ang) * r], speed: 0.9 };
        }
      }
      if (a.walk && a !== this.waitingWalker) this.stepWalk(a, dt);
    });
  }

  private updateFootsteps() {
    const hero = this.actors.get('hero');
    const moving = !!hero && !this.skipping && (hero.walk !== null || (this.controlling && Math.hypot(this.moveX, this.moveY) > 0.05));
    if (moving !== this.stepsOn) {
      this.stepsOn = moving;
      this.cb.onFootsteps?.(moving);
    }
  }

  private applyHour(h: number) {
    const p = skyAtHour(h);
    (this.scene.background as THREE.Color).setHex(p.sky);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(p.fog);
    fog.density = p.fogDensity;
    this.hemi.intensity = Math.max(p.hemi, this.minLight);
    this.sun.intensity = p.sun;
    this.sun.color.setHex(p.sunColor);
    const rain = this.world?.rain ?? 0;
    if (rain > 0) {
      fog.density *= 1 + 0.9 * rain;
      this.hemi.intensity *= 1 - 0.25 * rain;
      this.sun.intensity *= 1 - 0.5 * rain;
    }
  }

  /** At night: a warm light over the hero (soft shadow under him) and lit street lamps around him; off by day. */
  private updateNightLights(dt: number) {
    const hero = this.actors.get('hero');
    if (!hero || this.hour === null) return;
    const dark = Math.max(0, Math.min(1, (0.6 - this.sun.intensity) / 0.45));
    const on = dark > 0.02;
    if (on !== this.nightOn) {
      this.nightOn = on;
      this.heroLamp.visible = on;
      this.streetLights.forEach((l) => (l.visible = on));
    }
    if (!on) return;
    const rain = this.world?.rain ?? 0;
    this.heroLamp.intensity = 90 * dark * (1 - 0.3 * rain);
    this.heroLamp.position.set(hero.x + 1.5, 8.5, hero.z + 3);
    this.heroLamp.target.position.set(hero.x, 0.8, hero.z);
    this.lampT -= dt;
    if (this.lampT > 0) {
      this.streetLights.forEach((l) => (l.intensity = 28 * dark));
      return;
    }
    this.lampT = 0.5;
    const lamps = (this.village.lamps?.(hero.x, hero.z, 50) ?? []).sort((a, b) => Math.hypot(a[0] - hero.x, a[1] - hero.z) - Math.hypot(b[0] - hero.x, b[1] - hero.z));
    this.streetLights.forEach((l, i) => {
      const lamp = lamps[i];
      l.intensity = lamp ? 28 * dark : 0;
      if (lamp) l.position.set(lamp[0], 4.4, lamp[1]);
    });
  }

  private updateSky(dt: number) {
    if (this.hour === null || this.hourT >= 1) return;
    this.hourT = Math.min(1, this.hourT + dt / this.hourDur);
    const k = this.hourT * this.hourT * (3 - 2 * this.hourT);
    this.hour = this.hourFrom + (this.hourTo - this.hourFrom) * k;
    this.applyHour(this.hour);
  }

  private begin(beat: Beat): Runner {
    switch (beat.type) {
      case 'title': {
        let t = 0;
        const total = beat.seconds ?? 3;
        this.cb.onTitle?.({ text: beat.text, sub: beat.sub });
        return (dt) => {
          t += this.skipping ? total : dt;
          if (t >= total) {
            this.cb.onTitle?.(null);
            return true;
          }
          return false;
        };
      }
      case 'cam':
        this.director.setShot(beat.shot);
        return () => true;
      case 'say': {
        const actor = this.actors.get(beat.who);
        const name = actor?.name ?? beat.who;
        const shot: Shot | null = beat.shot ?? (this.lastSpeaker === beat.who ? null : { kind: 'close', on: beat.who });
        if (shot) this.director.setShot(shot);
        this.lastSpeaker = beat.who;
        let chars = 0;
        let hold = 0;
        let lastShown = -1;
        const hold0 = Math.max(1.0, beat.text.length * 0.03);
        return (dt) => {
          if (this.skipping) {
            this.cb.onDialogue?.(null);
            return true;
          }
          chars = Math.min(beat.text.length, chars + dt * TYPE_CPS);
          const n = Math.floor(chars);
          const done = n >= beat.text.length;
          if (this.advanceRequested) {
            if (!done) {
              chars = beat.text.length;
            } else {
              this.cb.onDialogue?.(null);
              return true;
            }
          }
          if (Math.floor(chars) !== lastShown) {
            lastShown = Math.floor(chars);
            this.cb.onDialogue?.({ name, text: beat.text.slice(0, lastShown), done: lastShown >= beat.text.length });
          }
          if (lastShown >= beat.text.length) {
            hold += dt;
            if (hold >= hold0) {
              this.cb.onDialogue?.(null);
              return true;
            }
          }
          return false;
        };
      }
      case 'walk': {
        const a = this.actors.get(beat.who);
        if (!a) return () => true;
        const speed = beat.speed ?? 3;
        if (beat.shot) this.director.setShot(beat.shot);
        else if (beat.wait !== false) this.director.setShot({ kind: 'follow', on: beat.who });
        if (this.skipping) {
          a.x = beat.to[0];
          a.z = beat.to[1];
          return () => true;
        }
        a.walk = { to: beat.to, speed };
        if (beat.wait === false) return () => true;
        this.waitingWalker = a;
        return (dt) => {
          this.stepWalk(a, dt);
          if (a.walk === null) {
            this.waitingWalker = null;
            return true;
          }
          return false;
        };
      }
      case 'face': {
        const a = this.actors.get(beat.who);
        if (a) {
          let tx: number;
          let tz: number;
          if (typeof beat.toward === 'string') {
            const o = this.actors.get(beat.toward);
            tx = o ? o.x : a.x;
            tz = o ? o.z : a.z + 1;
          } else {
            [tx, tz] = beat.toward;
          }
          const dx = tx - a.x;
          const dz = tz - a.z;
          if (Math.abs(dx) + Math.abs(dz) > 1e-3) {
            if (this.skipping) a.ch.setFacing(Math.atan2(dx, dz));
            a.turnDir = [dx, dz];
            a.turnTimer = 0.6;
          }
        }
        return () => true;
      }
      case 'anim': {
        const a = this.actors.get(beat.who);
        let t = 0;
        const total = beat.seconds ?? 1.2;
        if (a && !this.skipping) {
          if (beat.anim === 'attack') this.autoActionShot(beat.who);
          if (beat.sfx) this.sfx(beat.sfx);
          switch (beat.anim) {
            case 'wave': a.ch.triggerEmote(0); break;
            case 'cheer': a.ch.triggerEmote(1); break;
            case 'dance': a.ch.triggerEmote(2); break;
            case 'attack': a.ch.triggerAttack(); break;
            case 'defend': a.ch.setDefending(true); break;
          }
        }
        return (dt) => {
          t += this.skipping ? total : dt;
          if (t >= total) {
            if (a && beat.anim === 'defend') a.ch.setDefending(false);
            return true;
          }
          return false;
        };
      }
      case 'wait': {
        let t = 0;
        return (dt) => {
          t += this.skipping ? beat.seconds : dt;
          return t >= beat.seconds;
        };
      }
      case 'control':
        return this.beginControl(beat);
      case 'time': {
        const dur = beat.seconds ?? 2;
        if (this.hour === null) this.hour = beat.hour;
        this.hourFrom = this.hour;
        this.hourTo = beat.hour;
        this.hourDur = Math.max(0.01, dur);
        this.hourT = this.skipping ? 1 : 0;
        if (this.skipping) {
          this.hour = beat.hour;
          this.applyHour(beat.hour);
        }
        this.cb.onClock?.(clockLabel(beat.hour));
        return () => true;
      }
      case 'sfx':
        if (!this.skipping) this.sfx(beat.name, beat.volume);
        return () => true;
      case 'music':
        this.cb.onMusic?.(beat.name, beat.volume, beat.loop);
        return () => true;
      case 'prop': {
        const o = this.village.props[beat.name];
        if (o) o.visible = beat.show;
        return () => true;
      }
      case 'toast':
        this.cb.onToast?.(beat.text, beat.icon);
        return () => true;
      case 'hold': {
        const a = this.actors.get(beat.who);
        const sw = a?.ch.sword;
        if (sw) {
          sw.visible = beat.item !== 'none';
          const tint = beat.item === 'stone-sword' ? 0x9a9a9a : beat.item === 'wood-sword' ? 0x8b5a2b : null;
          if (tint !== null) {
            sw.traverse((o) => {
              const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
              if (m && m.color && m.color.b >= m.color.r) {
                m.color.setHex(tint);
                if (m.emissive) m.emissive.setHex(0x000000);
              }
            });
          }
        }
        return () => true;
      }
      case 'shoot': {
        const from = this.actors.get(beat.who);
        let tx: number, tz: number;
        let target: Actor | undefined;
        if (typeof beat.at === 'string') {
          target = this.actors.get(beat.at);
          if (!target) return () => true;
          tx = target.x;
          tz = target.z;
        } else {
          [tx, tz] = beat.at;
        }
        if (!from || this.skipping) return () => true;
        const dx = tx - from.x;
        const dz = tz - from.z;
        const dist = Math.hypot(dx, dz) || 1;
        from.ch.setFacing(Math.atan2(dx, dz));
        from.ch.triggerAttack();
        if (target) this.autoActionShot(from.id, target.id);
        // `miss` sends the arrow past the target into the ground behind it
        const miss = !!beat.miss && !!target;
        if (miss) {
          tx += (dx / dist) * 1.6 + (-dz / dist) * 0.7;
          tz += (dz / dist) * 1.6 + (dx / dist) * 0.7;
        }
        const hitsActor = !!target && !miss;
        const endY = hitsActor ? 1.15 : 0.18;
        const startY = 1.3;
        const tex = getArrowTexture();
        const mat = new THREE.MeshBasicMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0xcaa46a, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
        const geo = new THREE.PlaneGeometry(0.8, 0.8);
        const arrow = new THREE.Group();
        const p1 = new THREE.Mesh(geo, mat);
        p1.rotation.z = -Math.PI / 4; // sprite diagonal -> horizontal, tip toward +x
        const p2 = new THREE.Mesh(geo, mat);
        p2.rotation.z = -Math.PI / 4;
        p2.rotation.x = Math.PI / 2;
        arrow.add(p1, p2);
        arrow.rotation.y = Math.atan2(-(tz - from.z), tx - from.x);
        const fdx = tx - from.x;
        const fdz = tz - from.z;
        const fdist = Math.hypot(fdx, fdz) || 1;
        const sx = from.x + (fdx / fdist) * 0.6;
        const sz = from.z + (fdz / fdist) * 0.6;
        arrow.position.set(sx, startY, sz);
        this.scene.add(arrow);
        this.cb.onSfx?.('fire-ball', 0.6);
        const total = beat.seconds ?? Math.max(0.35, fdist / 16);
        let t = 0;
        let landed = false;
        let stuck = 0;
        let flinch = 0;
        const cleanup = () => {
          this.scene.remove(arrow);
          geo.dispose();
          mat.dispose();
          if (target) target.ch.setDefending(false);
        };
        return (dt) => {
          if (this.skipping) {
            cleanup();
            return true;
          }
          if (!landed) {
            t += dt;
            const k = Math.min(1, t / total);
            // arc: starts at hand height, ends at the target; the arrow tilts along its flight path
            const y = startY + (endY - startY) * k + Math.sin(k * Math.PI) * 0.35;
            const dy = endY - startY + Math.PI * 0.35 * Math.cos(k * Math.PI);
            arrow.position.set(sx + (tx - sx) * k, y, sz + (tz - sz) * k);
            arrow.rotation.z = Math.atan2(dy, fdist);
            if (k >= 1) {
              landed = true;
              if (hitsActor && target) {
                this.cb.onSfx?.('hit_sound', 0.7);
                target.ch.setDefending(true); // flinch
                arrow.position.y = 1.15;
              } else {
                arrow.rotation.z = -0.7; // stuck in the ground
                arrow.position.y = 0.3;
                this.cb.onSfx?.('hit_sound', 0.3);
              }
            }
            return false;
          }
          // the arrow stays stuck for a moment; a hit target flinches briefly
          stuck += dt;
          flinch += dt;
          if (target && flinch > 0.35) target.ch.setDefending(false);
          if (stuck >= 0.7) {
            cleanup();
            return true;
          }
          return false;
        };
      }
      case 'pearl': {
        const a = this.actors.get(beat.who);
        if (!a) return () => true;
        const [tx, tz] = beat.to;
        if (this.skipping) {
          a.x = tx;
          a.z = tz;
          a.walk = null;
          return () => true;
        }
        const sx = a.x;
        const sz = a.z;
        const dx = tx - sx;
        const dz = tz - sz;
        const dist = Math.hypot(dx, dz) || 1;
        a.walk = null;
        a.ch.setFacing(Math.atan2(dx, dz));
        a.ch.triggerAttack();
        const tex = getPearlTexture();
        const pearlMat = new THREE.SpriteMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0x3aa89a, transparent: true, alphaTest: 0.3 });
        const pearl = new THREE.Sprite(pearlMat);
        pearl.scale.set(0.45, 0.45, 0.45);
        pearl.position.set(sx, 1.5, sz);
        this.scene.add(pearl);
        this.cb.onSfx?.('sword-swing', 0.6);
        // purple burst particles, shown when the pearl lands
        const burstMat = new THREE.MeshBasicMaterial({ color: 0xb06cff, transparent: true, opacity: 0.9 });
        const burstGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
        const burst: THREE.Mesh[] = [];
        for (let i = 0; i < 10; i++) {
          const m = new THREE.Mesh(burstGeo, burstMat);
          m.visible = false;
          this.scene.add(m);
          burst.push(m);
        }
        const total = beat.seconds ?? Math.max(0.7, dist / 13);
        const arc = Math.min(5, 1.2 + dist * 0.18);
        let t = 0;
        let landed = false;
        let bt = 0;
        const cleanup = () => {
          this.scene.remove(pearl);
          pearlMat.dispose();
          burst.forEach((m) => this.scene.remove(m));
          burstGeo.dispose();
          burstMat.dispose();
        };
        return (dt) => {
          if (this.skipping) {
            a.x = tx;
            a.z = tz;
            cleanup();
            return true;
          }
          if (!landed) {
            t += dt;
            const k = Math.min(1, t / total);
            pearl.position.set(sx + dx * k, 1.5 + Math.sin(k * Math.PI) * arc - 1.4 * k, sz + dz * k);
            if (k >= 1) {
              landed = true;
              this.scene.remove(pearl);
              a.x = tx;
              a.z = tz;
              burst.forEach((m, i) => {
                m.visible = true;
                m.position.set(tx, 1, tz);
                m.userData.v = [Math.cos(i * 0.63) * 2.4, 1.5 + (i % 3), Math.sin(i * 0.63) * 2.4];
              });
              this.cb.onSfx?.('fire-ball', 0.5);
            }
            return false;
          }
          bt += dt;
          burst.forEach((m) => {
            const v = m.userData.v as [number, number, number];
            m.position.x += v[0] * dt;
            m.position.y += (v[1] - bt * 4) * dt;
            m.position.z += v[2] * dt;
          });
          burstMat.opacity = Math.max(0, 0.9 - bt * 1.8);
          if (bt >= 0.5) {
            cleanup();
            return true;
          }
          return false;
        };
      }
      case 'fly': {
        const a = this.actors.get(beat.who);
        if (!a) return () => true;
        const [tx, tz] = beat.to;
        const land = () => {
          a.x = tx;
          a.z = tz;
          a.y = 0;
          a.pitch = 0;
          if (a.wings) a.wings.visible = false;
        };
        if (this.skipping) {
          land();
          return () => true;
        }
        this.director.setShot(beat.shot ?? { kind: 'follow', on: beat.who });
        if (!a.wings) {
          a.wings = this.buildWings();
          a.ch.root.add(a.wings);
        }
        const wings = a.wings;
        const sx = a.x;
        const sz = a.z;
        const dx = tx - sx;
        const dz = tz - sz;
        const dist = Math.hypot(dx, dz) || 1;
        const peak = Math.min(beat.height ?? 14, Math.max(4, dist * 0.6));
        const total = Math.max(2, dist / (beat.speed ?? 7));
        a.walk = null;
        this.cb.onSfx?.('sword-swing', 0.6);
        let t = 0;
        return (dt) => {
          if (this.skipping) {
            land();
            return true;
          }
          t += dt;
          const k = Math.min(1, t / total);
          const s = Math.sin(Math.PI * k);
          a.x = sx + dx * k;
          a.z = sz + dz * k;
          a.y = peak * s;
          a.pitch = 1.15 * Math.min(1, s * 4);
          a.turnDir = [dx, dz];
          a.turnTimer = 0.2;
          const open = Math.min(1, s * 5);
          wings.visible = k > 0 && k < 1;
          wings.scale.setScalar(Math.max(0.05, open));
          const flap = 0.12 * Math.sin(t * 7);
          (wings.children[0] as THREE.Object3D).rotation.z = -(0.15 + flap);
          (wings.children[1] as THREE.Object3D).rotation.z = 0.15 + flap;
          if (k >= 1) {
            land();
            return true;
          }
          return false;
        };
      }
      case 'appear': {
        const a = this.actors.get(beat.who);
        if (a) {
          if (beat.at) {
            a.x = beat.at[0];
            a.z = beat.at[1];
          }
          a.fall = 0;
          a.ch.root.visible = true;
        }
        return () => true;
      }
      case 'battle':
        return this.beginBattle(beat);
      case 'explore':
        return this.beginExplore(beat);
      case 'roam':
        return this.beginRoam(beat);
      case 'drive':
        return this.beginDrive(beat);
      case 'defeat': {
        const a = this.actors.get(beat.who);
        if (!a || a.fall >= 1) return () => true;
        a.walk = null;
        a.turnTimer = 0;
        a.ch.setDefending(false);
        if (this.skipping) {
          a.fall = 1;
          return () => true;
        }
        let t = 0;
        const dur = 0.85;
        return (dt) => {
          t += dt;
          const k = Math.min(1, t / dur);
          // quick topple, tiny rebound when the body hits the ground
          a.fall = k < 0.8 ? Math.pow(k / 0.8, 2) * 1.04 : 1.04 - 0.04 * ((k - 0.8) / 0.2);
          if (k >= 1) a.fall = 1;
          return k >= 1;
        };
      }
      case 'vanish': {
        const a = this.actors.get(beat.who);
        if (a) a.ch.root.visible = false;
        return () => true;
      }
      case 'give': {
        const a = this.actors.get(beat.who);
        if (a) this.applyWeapon(a.ch, beat.weapon);
        if (a && a.id === 'hero') this.chosenWeapon = beat.weapon; // a reward is equipped at once
        if (beat.toast) this.cb.onToast?.(beat.toast, beat.icon);
        let t = beat.toast ? 0 : 99;
        return (dt) => {
          t += this.skipping ? 9 : dt;
          return t >= 1.6;
        };
      }
      case 'flag': {
        if (beat.set) this.flags[beat.set[0]] = beat.set[1];
        if (beat.car) this.carOverride = { color: beat.car.color, style: beat.car.style };
        return () => true;
      }
      case 'checkpoint':
        this.storyJob = beat.job;
        return () => true;
      case 'carBlock': {
        const victim = this.actors.get(beat.who);
        if (!victim) return () => true;
        const parts = createVehicle(beat.color ?? 0x2f6fe0, 'sports');
        this.flyDisposables.push(...parts.geometries, ...parts.materials);
        const car = parts.group;
        const tx = victim.x;
        const tz = victim.z;
        const [fx, fz] = beat.from;
        const dist = Math.hypot(tx - fx, tz - fz) || 1;
        const ux = (tx - fx) / dist;
        const uz = (tz - fz) / dist;
        car.position.set(fx, 0, fz);
        car.rotation.y = Math.atan2(-ux, -uz);
        this.scene.add(car);
        this.director.setShot({ kind: 'wide', at: [tx, tz] });
        const arrive = beat.seconds ?? 2;
        const total = arrive + 1.6;
        let t = 0;
        let hit = false;
        return (dt) => {
          t += this.skipping ? total : dt;
          const k = Math.min(1, t / arrive);
          // it speeds up to the victim, then drives on past him
          const along = t <= arrive ? dist * (0.3 * k + 0.7 * k * k) : dist + (t - arrive) * 12;
          car.position.set(fx + ux * along, 0, fz + uz * along);
          const wheels = car.userData.wheels as THREE.Object3D[] | undefined;
          if (wheels) for (const w of wheels) w.rotation.x += 0.5;
          if (!hit && t >= arrive * 0.92) {
            hit = true;
            victim.walk = null;
            this.cb.onSfx?.('hit_sound', 0.8);
          }
          if (hit) victim.fall = Math.min(1, victim.fall + dt / 0.6);
          if (t >= total) {
            victim.fall = 1;
            this.scene.remove(car);
            return true;
          }
          return false;
        };
      }
      case 'choice': {
        this.skipping = false;
        this.cb.onDialogue?.(null);
        let picked = -1;
        this.pendingChoice = (i) => {
          if (i >= 0 && i < beat.options.length) picked = i;
        };
        this.cb.onChoice?.({ prompt: beat.prompt, options: beat.options.map((o) => o.label) });
        return () => {
          if (picked < 0) return false;
          const o = beat.options[picked];
          if (o.set) this.flags[o.set[0]] = o.set[1];
          if (o.car) this.carOverride = { color: o.car.color, style: o.car.style };
          this.pendingChoice = null;
          this.cb.onChoice?.(null);
          return true;
        };
      }
      case 'end': {
        this.skipping = false;
        this.cb.onDialogue?.(null);
        this.cb.onEnd?.({ text: beat.text, sub: beat.sub });
        return () => false;
      }
    }
  }

  /**
   * Fights and arrow shots get a side-on shot of both actors (instead of the speaker's face close-up that stays
   * on screen after dialogue). Picks the nearest visible actor in front of the attacker unless a target is given.
   */
  private autoActionShot(attackerId: string, targetId?: string) {
    const a = this.actors.get(attackerId);
    if (!a) return;
    let b = targetId ? this.actors.get(targetId) : undefined;
    if (!b) {
      const fl = a.turnTimer > 0 && a.turnDir ? Math.hypot(a.turnDir[0], a.turnDir[1]) || 1 : 1;
      const fx = a.turnTimer > 0 && a.turnDir ? a.turnDir[0] / fl : Math.sin(a.ch.root.rotation.y);
      const fz = a.turnTimer > 0 && a.turnDir ? a.turnDir[1] / fl : Math.cos(a.ch.root.rotation.y);
      let best = 8;
      this.actors.forEach((o) => {
        if (o === a || !o.ch.root.visible || o.fall > 0.3) return;
        const dx = o.x - a.x;
        const dz = o.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d < best && d > 0.01 && (dx * fx + dz * fz) / d > 0.25) {
          best = d;
          b = o;
        }
      });
    }
    if (!b) return;
    const cur = this.director.currentShot;
    // keep the same angle while two fighters trade blows
    if (cur && cur.kind === 'action' && ((cur.a === a.id && cur.b === b.id) || (cur.a === b.id && cur.b === a.id))) return;
    this.director.setShot({ kind: 'action', a: a.id, b: b.id });
    this.lastSpeaker = null;
  }

  private beginControl(beat: Extract<Beat, { type: 'control' }>): Runner {
    this.skipping = false;
    const hero = this.actors.get('hero');
    if (!hero) return () => true;
    this.cb.onDialogue?.(null);
    // start with the camera behind the hero looking toward the goal
    const dx = beat.target[0] - hero.x;
    const dz = beat.target[1] - hero.z;
    this.yaw = Math.atan2(-dx, -dz);
    this.pitch = 0.2;
    this.blend = 0;
    this.controlling = true;
    this.cb.onControl?.(true);
    this.cb.onObjective?.(beat.objective);
    this.markerBase = (this.village.heightAt?.(beat.target[0], beat.target[1]) ?? 0) + 7;
    this.marker.position.set(beat.target[0], this.markerBase, beat.target[1]);
    this.marker.visible = true;
    this.curTarget = beat.target;
    this.mapGoalsFn = () => [{ x: beat.target[0], z: beat.target[1], done: false, current: true, label: beat.objective }];
    if (!this.episode.noCheats) this.showCheats(hero, beat.target);
    return (dt) => {
      this.moveHero(hero, dt);
      if (Math.hypot(hero.x - beat.target[0], hero.z - beat.target[1]) <= beat.radius) {
        this.curTarget = null;
        this.mapGoalsFn = null;
        this.cheats.setVisible(false);
        this.controlling = false;
        this.moveX = this.moveY = 0;
        this.marker.visible = false;
        this.cb.onControl?.(false);
        this.cb.onObjective?.(null);
        // hand the camera back to the director from where it currently is
        this.director.snapTo(this.camPos, this.camLook);
        return true;
      }
      return false;
    };
  }



  /** Moves an actor by (dx, dz); on terrain worlds a lake, the border wall or a step over 1 block stops it (it slides along the obstacle). */
  private terrainMove(a: Actor, dx: number, dz: number) {
    const blocked = this.village.blockedAt;
    if (!blocked) {
      a.x += dx;
      a.z += dz;
      return;
    }
    const g = this.village.heightAt?.(a.x, a.z) ?? 0;
    const sx = 0; // the village's blockedAt already checks the whole footprint
    const sz = 0;
    const b = (x: number, z: number) => blocked.call(this.village, x, z, g);
    if (!b(a.x + dx + sx, a.z + dz + sz)) {
      a.x += dx;
      a.z += dz;
    } else if (dx !== 0 && !b(a.x + dx + sx, a.z)) {
      a.x += dx;
    } else if (dz !== 0 && !b(a.x, a.z + dz + sz)) {
      a.z += dz;
    }
  }

  /** Terrain worlds: the camera never ends up below the ground or behind a hill between it and what it looks at. */
  private keepCameraAboveTerrain(pos: THREE.Vector3, look: THREE.Vector3) {
    const hf = this.village.blockedAt ? this.village.heightAt : undefined;
    if (!hf) return;
    let keep = 1;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const x = look.x + (pos.x - look.x) * t;
      const z = look.z + (pos.z - look.z) * t;
      const y = look.y + (pos.y - look.y) * t;
      if (y < hf.call(this.village, x, z) + 0.45 || this.village.solidAt?.(x, y, z)) {
        keep = (i - 1) / 10;
        break;
      }
    }
    if (keep < 1) {
      const k = Math.max(0.12, keep);
      pos.set(look.x + (pos.x - look.x) * k, look.y + (pos.y - look.y) * k, look.z + (pos.z - look.z) * k);
    }
    pos.y = Math.max(pos.y, hf.call(this.village, pos.x, pos.z) + 0.5);
  }

  /**
   * Open world: free roaming until every goal is reached. Foes that stand in the world start a real-time fight (beginBattle)
   * when the hero walks up to them; the Attack / Dodge / weapon buttons stay on screen while roaming.
   */
  /** Open-world free roam: on foot (faster jog), with the minimap; get into the car near `car.at` / out of it with the interact button. Never ends. */
  private beginRoam(beat: Extract<Beat, { type: 'roam' }>): Runner {
    this.skipping = false;
    const hero = this.actors.get('hero');
    if (!hero) return () => true;
    this.cb.onDialogue?.(null);
    this.walkMul = 1.25; // jogging pace (4.5 m/s = the Run clip); RUN (CityDirector) sprints at 1.6x. // (a car left by an earlier `drive` mission stays where it was parked and can be entered again)
    const driveBeat: Extract<Beat, { type: 'drive' }> = { type: 'drive', objective: beat.objective, car: beat.car, goals: [], ordered: false };
    if (!this.world) {
      this.world = new OpenWorld(this.scene, this.village, {
        toast: (t) => this.cb.onToast?.(t),
        sfx: (n, v) => this.cb.onSfx?.(n, v),
        ui: (u) => this.cb.onWorld?.(u),
      });
    }
    const world = this.world;
    let inner: Runner | null = null;
    let uiT = 0;
    let last = '';
    const take = () => {
      this.controlling = true;
      this.exploring = false;
      this.battling = false;
      this.cb.onControl?.(true);
      this.cb.onObjective?.(beat.objective);
    };
    /** The car the hero could get into: a parked one, the starting car (until it was used) or a traffic car (carjack). */
    const carNear = (hx: number, hz: number) => {
      let bi = -1;
      let bd = 4.5;
      this.parkedCars.forEach((c, i) => {
        const d = Math.hypot(hx - c.x, hz - c.z);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      });
      if (bi >= 0) return { kind: 'parked' as const, i: bi };
      const prop = beat.car.prop ? this.village.props[beat.car.prop] : null;
      if (this.parkedCars.length === 0 && !this.roamCar && (!prop || prop.visible) && Math.hypot(hx - beat.car.at[0], hz - beat.car.at[1]) < 4.5) return { kind: 'start' as const, i: 0 };
      const hp = this.village.props.heli;
      if (hp && hp.visible && !this.heliUsed && Math.hypot(hx - hp.position.x, hz - hp.position.z) < 6) return { kind: 'heli' as const, i: 0 };
      const pp = this.village.props.plane;
      if (pp && pp.visible && !this.planeUsed && Math.hypot(hx - pp.position.x, hz - pp.position.z) < 7) return { kind: 'plane' as const, i: 0 };
      const ti = world.nearTraffic(hx, hz, 5.5);
      if (ti >= 0) return { kind: 'traffic' as const, i: ti };
      return null;
    };
    const dayTick = (dt: number) => {
      if (this.hour === null) return;
      this.hourT = 1;
      this.hour = (this.hour + (dt * 24) / 900) % 24; // a full day lasts 15 minutes
      this.dayClock -= dt;
      if (this.dayClock <= 0) {
        this.dayClock = 0.5;
        this.applyHour(this.hour);
        this.cb.onClock?.(clockLabel(this.hour));
      }
    };
    this.yaw = Math.PI;
    this.pitch = 0.25;
    this.blend = 0;
    take();
    return (dt) => {
      dayTick(dt);
      if (inner) {
        if (inner(dt)) {
          inner = null;
          this.blend = 1;
          take();
          this.wantInteract = false;
          this.afterBusted(hero, world);
        }
        return false;
      }
      hero.moving = 0;
      this.moveHero(hero, dt);
      world.track(hero.x, hero.z);
      world.update(dt, { x: hero.x, z: hero.z }, null);
      this.afterBusted(hero, world);
      const near = carNear(hero.x, hero.z);
      const canEnter = near !== null;
      if (this.wantInteract) {
        this.wantInteract = false;
        if (near) {
          this.moveX = this.moveY = 0;
          hero.moving = 0;
          if (near.kind === 'parked') this.roamCar = this.parkedCars.splice(near.i, 1)[0];
          else if (near.kind === 'traffic') {
            const c = world.jack(near.i);
            if (!c) return false;
            const parts = createVehicle(c.color, c.style);
            this.flyDisposables.push(...parts.geometries, ...parts.materials);
            this.scene.add(parts.group);
            this.roamCar = { group: parts.group, x: c.x, z: c.z, h: c.h, style: c.style };
            this.cb.onToast?.('Carjacked!');
          } else if (near.kind === 'heli') {
            const hp = this.village.props.heli;
            this.heliUsed = true;
            this.roamCar = { group: hp as THREE.Group, x: hp.position.x, z: hp.position.z, h: 0, style: 'heli' };
            this.cb.onToast?.('Helicopter: joystick to fly, hold UP to climb, DOWN to descend, LAND to land');
          } else if (near.kind === 'plane') {
            const pp = this.village.props.plane;
            this.planeUsed = true;
            this.roamCar = { group: pp as THREE.Group, x: pp.position.x, z: pp.position.z, h: pp.userData.heading ?? 0, style: 'plane' };
            this.cb.onToast?.('Plane: hold the joystick up to speed up, at 24+ m/s hold UP to take off, LAND to land');
          } else this.roamCar = null;
          inner = this.beginDrive(driveBeat, true);
          this.cb.onRoam?.({ inCar: true, canEnter: true });
          last = 'car';
          return false;
        }
      }
      uiT += dt;
      if (uiT >= 0.1) {
        uiT = 0;
        const key = String(canEnter);
        if (key !== last) {
          last = key;
          this.cb.onRoam?.({ inCar: false, canEnter });
        }
      }
      return false;
    };
  }

  /** After the police caught the hero: back to the start by the Car Garage. */
  private afterBusted(hero: Actor, world: OpenWorld) {
    const fine = world.takeBusted();
    if (fine === null) return;
    hero.x = -17;
    hero.z = 6.2;
    hero.y = 0;
    hero.ch.root.scale.setScalar(hero.scale);
  }

  private beginExplore(beat: Extract<Beat, { type: 'explore' }>): Runner {
    this.skipping = false;
    const hero = this.actors.get('hero');
    if (!hero) return () => true;
    this.cb.onDialogue?.(null);
    const goals = beat.goals.map((g) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 14, 0.5), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45, depthWrite: false }));
      const y = (this.village.heightAt?.(g.at[0], g.at[1]) ?? 0) + 7;
      m.position.set(g.at[0], y, g.at[1]);
      this.scene.add(m);
      return { ...g, done: false, mesh: m, base: y };
    });
    const objective = () => `${beat.objective} (${goals.filter((g) => g.done).length}/${goals.length}): ` + goals.map((g) => (g.done ? '✓ ' : '') + g.label).join(' · ');
    this.mapGoalsFn = () => {
      let best = -1;
      let bd = Infinity;
      goals.forEach((g, i) => {
        const d = Math.hypot(g.at[0] - hero.x, g.at[1] - hero.z);
        if (!g.done && d < bd) {
          bd = d;
          best = i;
        }
      });
      return goals.map((g, i) => ({ x: g.at[0], z: g.at[1], done: g.done, current: i === best, label: g.label }));
    };
    const foes = (beat.foes ?? []).filter((f) => this.actors.has(f.id));
    const aggro = beat.aggro ?? 9;
    const timers = new HeroTimers();
    let inner: Runner | null = null;
    let dashDir: Vec2 = [0, 0];
    let uiT = 0;
    const emit = () => {
      const stats = weaponStats(this.weaponOf.get(hero.ch) ?? 0);
      this.cb.onCombat?.({ heroHp: this.heroHp, heroMax: HERO_MAX_HP, foes: [], weapon: this.weaponOf.get(hero.ch) ?? 0, atk: Math.min(1, timers.atk / stats.cooldown), dodge: Math.min(1, timers.dodgeCd / DODGE_COOLDOWN), hurt: 0, down: false });
    };
    const take = () => {
      this.controlling = true;
      this.exploring = true;
      this.battling = false;
      this.cb.onControl?.(true);
      this.cb.onObjective?.(objective());
    };
    this.yaw = Math.atan2(-(beat.goals[0].at[0] - hero.x), -(beat.goals[0].at[1] - hero.z));
    this.pitch = 0.25;
    this.blend = 0;
    take();
    if (this.chosenWeapon !== null && this.weaponOf.get(hero.ch) !== this.chosenWeapon) this.applyWeapon(hero.ch, this.chosenWeapon);
    this.wantAttack = this.wantDodge = false;
    const cleanup = () => {
      this.mapGoalsFn = null;
      goals.forEach((g) => {
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
      });
      this.controlling = false;
      this.exploring = false;
      this.moveX = this.moveY = 0;
      hero.moving = 0;
      this.cb.onControl?.(false);
      this.cb.onObjective?.(null);
      this.cb.onCombat?.(null);
      this.director.snapTo(this.camPos, this.camLook);
    };
    return (dt) => {
      if (inner) {
        if (inner(dt)) {
          inner = null;
          this.blend = 1;
          take();
          this.wantAttack = this.wantDodge = false;
        }
        return false;
      }
      timers.update(dt);
      goals.forEach((g) => (g.mesh.position.y = g.base + Math.sin(this.time * 2.4) * 0.3));
      hero.moving = 0;
      this.heroHp = Math.min(HERO_MAX_HP, this.heroHp + dt * 2); // slow regeneration while roaming
      if (this.wantDodge && timers.canDodge) {
        const mag = Math.hypot(this.moveX, this.moveY);
        const fx = -Math.sin(this.yaw);
        const fz = -Math.cos(this.yaw);
        const rx = Math.cos(this.yaw);
        const rz = -Math.sin(this.yaw);
        const dx = mag > 0.2 ? fx * this.moveY + rx * this.moveX : fx;
        const dz = mag > 0.2 ? fz * this.moveY + rz * this.moveX : fz;
        const l = Math.hypot(dx, dz) || 1;
        dashDir = [dx / l, dz / l];
        timers.startDodge();
        this.cb.onSfx?.('sword-swing', 0.3);
      }
      this.wantDodge = false;
      if (timers.dash > 0) {
        const sp = DODGE_DISTANCE / DODGE_TIME;
        this.terrainMove(hero, dashDir[0] * sp * dt, dashDir[1] * sp * dt);
        this.resolveHero(hero);
        hero.turnDir = [dashDir[0], dashDir[1]];
        hero.turnTimer = 0.2;
        hero.moving = sp;
      } else {
        this.moveHero(hero, dt);
      }
      if (this.wantAttack && timers.canAttack) {
        const yaw = Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw));
        hero.ch.setFacing(yaw);
        hero.turnDir = [Math.sin(yaw), Math.cos(yaw)];
        hero.turnTimer = 0.25;
        hero.ch.triggerAttack();
        this.cb.onSfx?.('sword-swing');
        timers.startAttack(weaponStats(this.weaponOf.get(hero.ch) ?? 0));
      }
      this.wantAttack = false;

      for (const g of goals) {
        if (g.done || Math.hypot(hero.x - g.at[0], hero.z - g.at[1]) > g.radius) continue;
        g.done = true;
        g.mesh.visible = false;
        this.cb.onSfx?.('mission-complete', 0.6);
        this.cb.onToast?.('Discovered: ' + g.label);
        this.cb.onObjective?.(objective());
      }
      if (goals.every((g) => g.done)) {
        cleanup();
        return true;
      }

      // a foe notices the hero: fight everyone standing close to it
      for (const f of foes) {
        const a = this.actors.get(f.id)!;
        if (a.fall >= 1 || !a.ch.root.visible || Math.hypot(hero.x - a.x, hero.z - a.z) > aggro) continue;
        const group = foes.filter((o) => {
          const b = this.actors.get(o.id)!;
          return b.fall < 1 && b.ch.root.visible && Math.hypot(b.x - a.x, b.z - a.z) < 8;
        });
        this.moveX = this.moveY = 0;
        hero.moving = 0;
        this.cb.onCombat?.(null);
        inner = this.beginBattle({ type: 'battle', foes: group });
        this.exploring = false;
        break;
      }
      uiT += dt;
      if (uiT >= 0.1) {
        uiT = 0;
        if (inner === null) emit();
      }
      return false;
    };
  }

  /**
   * GTA-style driving section. The hero (hidden) rides inside a blocky car: joystick up/down = gas/brake-reverse,
   * left/right = steer. The orbit camera trails behind the car. Mission markers are reached with the car.
   *
   * HELICOPTER (free roam): joystick up/down = fly forward / back, left/right = turn. The UP / DOWN buttons (`setLift`) climb and
   * descend, with no button it hovers, LAND (`landHelicopter`) settles it on the ground by itself. On the ground it only taxis slowly.
   */
  private beginDrive(beat: Extract<Beat, { type: 'drive' }>, free = false): Runner {
    this.skipping = false;
    const hero = this.actors.get('hero');
    if (!hero) return () => true;
    this.cb.onDialogue?.(null);
    const reuse = free ? this.roamCar : beat.again ? this.parkedCars.pop() ?? null : null;
    let car: THREE.Group;
    if (reuse) car = reuse.group;
    else {
      // the player's own car: the style and paint chosen in the Lobby (the blue sedan unless he changed it)
      const own = this.carOverride ?? getCarChoice();
      const parts = createVehicle(own.color, own.style);
      this.flyDisposables.push(...parts.geometries, ...parts.materials);
      car = parts.group;
    }
    if (beat.car.prop && this.village.props[beat.car.prop]) this.village.props[beat.car.prop].visible = false;
    const style: CarStyle | 'heli' | 'plane' = reuse ? reuse.style : (this.carOverride ?? getCarChoice()).style;
    car.userData.carStyle = style; // (what the Lobby tests look for)
    const plane = style === 'plane';
    const air = style === 'heli' || plane;
    const stats = plane ? PLANE_STATS : air ? HELI_STATS : CAR_STATS[style];
    let alt = 0; // helicopter height above the ground
    if (air) car.rotation.order = 'YXZ';
    let h = reuse ? reuse.h : (beat.car.yaw ?? 0); // heading: forward = (-sin h, -cos h)
    let cx = reuse ? reuse.x : beat.car.at[0];
    let cz = reuse ? reuse.z : beat.car.at[1];
    car.position.set(cx, 0, cz);
    car.rotation.y = h;
    this.scene.add(car);
    this.wantInteract = false;
    this.liftIn = 0;
    this.landCmd = false;
    const ordered = beat.ordered !== false;
    const goals = beat.goals.map((g) => {
      const grp = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.6, 22, 0.6), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.5, depthWrite: false }));
      beam.position.y = 11;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(g.radius, g.radius, 0.12, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
      ring.position.y = 0.2;
      grp.add(beam, ring);
      grp.position.set(g.at[0], 0, g.at[1]);
      grp.visible = false;
      this.scene.add(grp);
      return { ...g, done: false, grp };
    });
    // pursuing cars (the Dead Drop chase): plain dark cars that follow the hero's car
    const chasers = (beat.chasers ?? []).map((c) => {
      const parts = createVehicle(c.color ?? 0x15151a, 'sedan');
      this.flyDisposables.push(...parts.geometries, ...parts.materials);
      parts.group.position.set(c.at[0], 0, c.at[1]);
      this.scene.add(parts.group);
      return { g: parts.group, x: c.at[0], z: c.at[1], h: 0, v: 0, top: c.speed ?? 12 };
    });
    let heat = 0; // pursuit meter 0..1
    let farT = 0; // seconds every chaser has been far away
    let lost = false;
    const startX = cx;
    const startZ = cz;
    const startH = h;
    let lineT = beat.lines ? 3 : 1e9;
    let lineI = 0;
    const current = () => {
      if (ordered) return goals.findIndex((g) => !g.done);
      let best = -1;
      let bd = Infinity;
      goals.forEach((g, i) => {
        const dd = Math.hypot(g.at[0] - cx, g.at[1] - cz);
        if (!g.done && dd < bd) {
          bd = dd;
          best = i;
        }
      });
      return best;
    };
    const showMarkers = () => {
      const cur = current();
      goals.forEach((g, i) => (g.grp.visible = !g.done && (!ordered || i === cur)));
    };
    const objective = () => {
      const pur = beat.pursuit && chasers.length ? (lost ? ' | lost them' : ` | pursuit ${Math.round(heat * 100)}%`) : '';
      return objectiveBase() + pur;
    };
    const objectiveBase = () => {
      const n = `${beat.objective} (${goals.filter((g) => g.done).length}/${goals.length})`;
      if (!ordered) return `${n}: ` + goals.map((g) => (g.done ? '\u2713 ' : '') + g.label).join(' \u00b7 ');
      const cur = goals[current()];
      return cur ? `${n}: ${cur.label}` : beat.objective;
    };
    const layout = this.village.map ?? { roads: [], buildings: [] };
    const emitMap = (speed: number) =>
      this.cb.onMap?.({
        bounds: this.village.bounds,
        roads: layout.roads,
        buildings: layout.buildings,
        land: this.village.map?.land,
        roadEdges: this.village.map?.roadEdges,
        water: this.village.map?.water,
        x: cx,
        z: cz,
        heading: h,
        speed,
        goals: [...goals.map((g, i) => ({ x: g.at[0], z: g.at[1], done: g.done, current: i === current(), label: g.label })), ...(this.world?.goals() ?? [])],
        landmarks: [...(this.village.landmarks ?? []), ...(this.world?.landmarks ?? [])],
        inCar: true,
        air,
        alt,
      });
    // the hero rides in the car
    hero.walk = null;
    hero.moving = 0;
    hero.ch.root.scale.setScalar(0.001); // update() keeps root.visible true, so shrink the hero away while he rides in the car
    hero.x = cx;
    hero.z = cz;
    if (free) {
      // getting into the car in free roam: the door, then the engine starts (the missions play these as episode beats)
      this.cb.onSfx?.(CAR_SOUNDS.door, 0.8);
      if (!air) this.cb.onSfx?.(CAR_SOUNDS.start, 0.7);
    }
    if (!air) this.cb.onEngine?.(0);
    this.controlling = true;
    this.exploring = false;
    this.battling = false;
    this.driving = true;
    this.heroVy = 0;
    this.yaw = h;
    this.pitch = 0.3;
    this.camDist = plane ? 19 : air ? 15 : 8.5;
    this.blend = 0;
    this.cb.onControl?.(true);
    this.cb.onObjective?.(objective());
    showMarkers();
    let speed = 0;
    let bumpCd = 0;
    let uiT = 0;
    let engineSent = 0; // the engine loudness last sent to the audio (cars only)
    const MAX_FWD = stats.max * this.speedMul;
    const MAX_REV = plane ? 0 : -6; // a plane cannot reverse
    let stallToast = 0;
    let climbRate = 0; // plane: the current climb (m/s), for the nose pitch
    const fake = { x: 0, z: 0 } as unknown as Actor;
    const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
    return (dt) => {
      const gas = this.moveY;
      const steer = this.moveX;
      if (plane) {
        // plane: the joystick is the throttle. On the ground the speed builds up (no reverse); in the air it cannot drop below the
        // stall speed, so it keeps flying until LAND.
        const flying = alt > 0.3;
        const landing = this.landCmd && this.liftIn === 0;
        let tgt: number;
        if (landing) tgt = alt > 1 ? PLANE_STALL + 3 : 0;
        else if (gas > 0.05) tgt = gas * MAX_FWD;
        else if (flying) tgt = gas < -0.05 ? PLANE_STALL + 2 : PLANE_CRUISE;
        else tgt = 0;
        const rate = tgt > speed ? stats.acc : flying ? 6 : gas < -0.05 || landing ? 16 : 5;
        speed += Math.max(-rate * dt, Math.min(rate * dt, tgt - speed));
        speed = Math.max(0, Math.min(MAX_FWD, speed));
      } else if (air) {
        // joystick up/down = fly forward / back (the speed eases toward the stick); the height is NOT tied to the speed any more
        const landing = this.landCmd && this.liftIn === 0;
        const top = alt < 1.5 ? HELI_TAXI : MAX_FWD; // on the ground the helicopter only taxis
        const tgt = landing ? 0 : gas >= 0 ? gas * top : -gas * MAX_REV;
        const rate = Math.abs(tgt) > Math.abs(speed) ? stats.acc : 8;
        speed += Math.max(-rate * dt, Math.min(rate * dt, tgt - speed));
      } else if (gas > 0.05) speed += gas * stats.acc * dt;
      else if (gas < -0.05) speed += gas * (speed > 0 ? 24 : 9) * dt;
      else speed -= Math.sign(speed) * Math.min(Math.abs(speed), 6 * dt);
      speed = Math.max(MAX_REV, Math.min(MAX_FWD, speed));
      if (plane) h -= steer * (alt > 0.3 ? 0.9 : 1.3 * Math.min(1, speed / 6)) * dt;
      else if (air) h -= steer * 1.5 * dt;
      else h -= steer * 1.9 * Math.min(1, Math.abs(speed) / 5) * Math.sign(speed) * dt;
      if (plane) {
        // UP / DOWN climb and descend (UP only works above take-off speed); with no button it holds its height, but below the stall
        // speed it sinks; LAND glides it down (a button press cancels LAND)
        if (this.liftIn !== 0) this.landCmd = false;
        const flying = alt > 0.3;
        let vy = 0;
        if (this.landCmd) vy = -PLANE_LAND;
        else if (this.liftIn > 0) {
          if (speed >= PLANE_TAKEOFF) vy = PLANE_CLIMB;
          else if (stallToast <= 0) {
            this.cb.onToast?.(`Too slow to take off: ${PLANE_TAKEOFF} m/s needed`);
            stallToast = 2.5;
          }
        } else if (this.liftIn < 0) vy = flying ? -PLANE_DESCEND : 0;
        else if (flying && speed < PLANE_STALL) {
          vy = -PLANE_SINK;
          if (stallToast <= 0) {
            this.cb.onToast?.('Stall! Speed up');
            stallToast = 2.5;
          }
        }
        stallToast -= dt;
        if (flying && speed < PLANE_STALL && vy > 0) vy = 0; // a stalling plane cannot climb
        climbRate += (vy - climbRate) * Math.min(1, dt * 4);
        alt = Math.max(0, Math.min(PLANE_CEILING, alt + vy * dt));
        if (this.landCmd && alt <= 0) this.landCmd = false;
      } else if (air) {
        // UP / DOWN climb and descend, with no button it hovers; LAND settles it on the ground (a button press cancels LAND)
        if (this.liftIn !== 0) this.landCmd = false;
        const climb = this.landCmd ? -HELI_LAND : this.liftIn * HELI_CLIMB;
        alt = Math.max(0, Math.min(HELI_CEILING, alt + climb * dt));
        if (this.landCmd && alt <= 0) this.landCmd = false;
      }
      const bx0 = cx;
      const bz0 = cz;
      cx += -Math.sin(h) * speed * dt;
      cz += -Math.cos(h) * speed * dt;
      const b = this.village.bounds - 1.5;
      cx = Math.max(-b, Math.min(b, cx));
      cz = Math.max(-b, Math.min(b, cz));
      bumpCd -= dt;
      const bx = cx;
      const bz = cz;
      fake.x = cx;
      fake.z = cz;
      const low = !air || alt < (plane ? 14 : 8); // above the rooftops nothing blocks the helicopter / plane
      if (low) this.pushOut(fake, plane ? 2.2 : air ? 3 : 1.35);
      // the island: a car on the ground cannot enter the sea (it stops at the shore; the helicopter and the plane fly over it)
      const seaBlock = this.village.blockedAt;
      if (!air && seaBlock && seaBlock.call(this.village, fake.x, fake.z, 0)) {
        fake.x = bx0;
        fake.z = bz0;
        speed *= 0.4;
        if (bumpCd <= 0) {
          this.cb.onSfx?.('hit_sound', 0.4);
          bumpCd = 0.6;
        }
      }
      cx = fake.x;
      cz = fake.z;
      for (const m of low && !air ? this.village.movers?.() ?? [] : []) {
        const dx = cx - m.x;
        const dz = cz - m.z;
        const d = Math.hypot(dx, dz);
        if (d < m.r + 1.2 && d > 1e-4) {
          cx = m.x + (dx / d) * (m.r + 1.2);
          cz = m.z + (dz / d) * (m.r + 1.2);
          speed *= 0.5;
          if (bumpCd <= 0) {
            this.cb.onSfx?.('hit_sound', 0.7);
            bumpCd = 0.6;
          }
        }
      }
      if (Math.hypot(cx - bx, cz - bz) > 0.02 && Math.abs(speed) > 2) {
        speed *= 0.55;
        if (bumpCd <= 0) {
          this.cb.onSfx?.('hit_sound', 0.4);
          bumpCd = 0.6;
        }
      }
      // a ground vehicle follows the ground of the island (bridge ramps and decks); the old city has no heightAt and stays at 0
      const hAt = !air ? this.village.heightAt : undefined;
      car.position.set(cx, alt + (hAt ? hAt.call(this.village, cx, cz) : 0), cz);
      car.rotation.y = h;
      if (hAt) {
        // the nose follows the slope (the car is 2.4 m long between the axles; its front is toward -z of the car)
        const fx = -Math.sin(h) * 1.2;
        const fz = -Math.cos(h) * 1.2;
        const slope = (hAt.call(this.village, cx + fx, cz + fz) - hAt.call(this.village, cx - fx, cz - fz)) / 2.4;
        car.rotation.order = 'YXZ';
        car.rotation.x = Math.atan(slope);
      }
      if (plane) {
        // the nose follows the climb, the wings bank into the turn (only in the air), the propeller spins faster with the throttle
        car.rotation.x = alt > 0.3 ? -climbRate * 0.03 : 0;
        car.rotation.z = alt > 0.3 ? -steer * 0.5 : 0;
        const prop = car.userData.prop as THREE.Object3D | undefined;
        if (prop) prop.rotation.x += (14 + (Math.max(0, gas) * 0.6 + 0.4) * 40) * dt;
      } else if (air) {
        car.rotation.x = -Math.max(0, speed / HELI_STATS.max) * 0.22;
        car.rotation.z = -steer * 0.18;
        const rotors = car.userData.rotors as (THREE.Object3D | null)[] | undefined;
        const spin = (6 + Math.min(1, Math.abs(speed) / 8 + alt / 4) * 26) * dt;
        if (rotors?.[0]) rotors[0].rotation.y += spin;
        if (rotors?.[1]) rotors[1].rotation.x += spin * 1.4;
      } else {
        car.rotation.z = -steer * Math.min(1, Math.abs(speed) / 14) * 0.05;
        const wheels = car.userData.wheels as THREE.Object3D[] | undefined;
        if (wheels) for (const w of wheels) w.rotation.x += (speed * dt) / 0.34;
      }
      hero.x = cx;
      hero.z = cz;
      hero.moving = 0;
      hero.walk = null;
      // the camera swings in behind the car
      this.yaw += angleDiff(h, this.yaw) * Math.min(1, dt * 3.2);
      this.pitch = air ? 0.38 : 0.3;

      if (beat.pursuit && chasers.length && !lost) {
        let near = Infinity;
        for (const c of chasers) near = Math.min(near, Math.hypot(cx - c.x, cz - c.z));
        heat = Math.max(0, Math.min(1, heat + (near < 14 ? 0.16 : near > 25 ? -0.2 : 0) * dt));
        farT = near > 45 ? farT + dt : 0;
        if (farT > 5) {
          lost = true;
          for (const c of chasers) c.g.visible = false;
          this.cb.onToast?.('You lost them!');
          this.cb.onObjective?.(objective());
        } else if (heat >= 1) {
          // caught: back to the start of the chase, the chasers too
          heat = 0;
          cx = startX;
          cz = startZ;
          h = startH;
          speed = 0;
          chasers.forEach((c, i) => {
            c.x = beat.chasers![i].at[0];
            c.z = beat.chasers![i].at[1];
            c.v = 0;
          });
          this.cb.onToast?.('They caught you! Try again');
        }
      }
      for (const c of chasers) {
        if (lost) break;
        // steer toward the hero's car, ease up to the top speed and stay a car length behind (a touch slows the hero down)
        const dx = cx - c.x;
        const dz = cz - c.z;
        const d = Math.hypot(dx, dz);
        const want = Math.atan2(-dx, -dz);
        c.h += angleDiff(want, c.h) * Math.min(1, dt * 2.4);
        c.v += (Math.min(c.top, d * 0.9 + 4) - c.v) * Math.min(1, dt * 1.5);
        c.x += -Math.sin(c.h) * c.v * dt;
        c.z += -Math.cos(c.h) * c.v * dt;
        c.g.position.set(c.x, 0, c.z);
        c.g.rotation.y = c.h;
        const wheels = c.g.userData.wheels as THREE.Object3D[] | undefined;
        if (wheels) for (const w of wheels) w.rotation.x += (c.v * dt) / 0.34;
        if (d < 3 && bumpCd <= 0 && Math.abs(speed) > 1) {
          speed *= 0.6;
          bumpCd = 0.8;
          this.cb.onSfx?.('hit_sound', 0.6);
        }
      }
      if (beat.lines) {
        lineT -= dt;
        if (lineT <= 0) {
          this.cb.onToast?.(beat.lines.text[lineI % beat.lines.text.length]);
          lineI++;
          lineT = beat.lines.every ?? 12;
        }
      }
      for (const g of goals) {
        if (g.done || !g.grp.visible) continue;
        if (Math.hypot(cx - g.at[0], cz - g.at[1]) > g.radius) continue;
        g.done = true;
        this.cb.onSfx?.('mission-complete', 0.7);
        this.cb.onToast?.(g.line ?? 'Reached: ' + g.label);
        showMarkers();
        this.cb.onObjective?.(objective());
      }
      goals.forEach((g) => (g.grp.position.y = Math.sin(this.time * 2.2) * 0.15));
      if (!air) {
        // the engine note follows the speed (idle .. full)
        const es = Math.min(1, Math.abs(speed) / Math.max(1, MAX_FWD));
        if (Math.abs(es - engineSent) > 0.02) {
          engineSent = es;
          this.cb.onEngine?.(es);
        }
      }
      uiT += dt;
      if (uiT >= 0.08) {
        uiT = 0;
        emitMap(speed);
        if (beat.pursuit) this.cb.onObjective?.(objective());
      }
      if (free && this.world) {
        this.world.track(cx, cz);
        this.world.update(dt, { x: cx, z: cz }, Math.abs(speed), air && alt > 3);
      }
      if (air && this.wantInteract && (alt > 1.5 || (plane && speed > 3))) {
        this.wantInteract = false;
        this.cb.onToast?.(alt > 1.5 ? 'Land first: tap LAND' : 'Stop the plane first');
      }
      if (free ? this.wantInteract || this.world?.peekBusted() : goals.every((g) => g.done)) {
        this.wantInteract = false;
        this.liftIn = 0;
        this.landCmd = false;
        this.driving = false;
        this.roamCar = null;
        this.parkedCars.push({ group: car, x: cx, z: cz, h, style }); // the car stays parked where the hero left it
        // step out beside the car
        const sx = Math.cos(h);
        const sz = -Math.sin(h);
        hero.x = cx + sx * 2.4;
        hero.z = cz + sz * 2.4;
        hero.ch.root.scale.setScalar(hero.scale);
        hero.ch.setFacing(Math.atan2(-sx, -sz));
        this.cb.onEngine?.(null);
        if (free) this.cb.onSfx?.(CAR_SOUNDS.door, 0.8); // stepping out in free roam (a mission plays its own door sound as a beat)
        for (const c of chasers) this.scene.remove(c.g);
        goals.forEach((g) => {
          this.scene.remove(g.grp);
          g.grp.children.forEach((c) => {
            (c as THREE.Mesh).geometry.dispose();
            ((c as THREE.Mesh).material as THREE.Material).dispose();
          });
        });
        car.rotation.z = 0;
        car.rotation.x = 0;
        this.camDist = CAM_DIST;
        this.controlling = false;
        this.moveX = this.moveY = 0;
        this.cb.onControl?.(false);
        this.cb.onObjective?.(null);
        this.cb.onMap?.(null);
        this.director.snapTo(this.camPos, this.camLook);
        return true;
      }
      return false;
    };
  }

  // ---------------------------------------------------------------- combat

  /** Arrow sprite (same look as the `shoot` beat) flying from (sx,sz) to (tx,tz). */
  private makeArrow(sx: number, sz: number, tx: number, tz: number, foe: Foe | null, dmg: number): Arrow {
    const tex = getArrowTexture();
    const mat = new THREE.MeshBasicMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0xcaa46a, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(0.8, 0.8);
    const g = new THREE.Group();
    const p1 = new THREE.Mesh(geo, mat);
    p1.rotation.z = -Math.PI / 4;
    const p2 = new THREE.Mesh(geo, mat);
    p2.rotation.z = -Math.PI / 4;
    p2.rotation.x = Math.PI / 2;
    g.add(p1, p2);
    g.rotation.y = Math.atan2(-(tz - sz), tx - sx);
    g.position.set(sx, 1.3, sz);
    this.scene.add(g);
    const dist = Math.hypot(tx - sx, tz - sz);
    return { g, sx, sz, tx, tz, t: 0, dur: Math.max(0.2, dist / 17), foe, dmg };
  }

  private disposeArrow(ar: Arrow) {
    this.scene.remove(ar.g);
    ar.g.children.forEach((c) => (c as THREE.Mesh).geometry?.dispose());
    const m = (ar.g.children[0] as THREE.Mesh | undefined)?.material as THREE.Material | undefined;
    m?.dispose();
  }

  /** Red "!" over a foe that is about to strike: the player's cue to dodge. */
  private makeWarning(): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, depthTest: false, transparent: true });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), mat);
    bar.position.y = 0.4;
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), mat);
    g.add(bar, dot);
    g.renderOrder = 10;
    g.visible = false;
    this.scene.add(g);
    return g;
  }

  /**
   * Real-time fight: the player steers the hero (joystick + camera), attacks, dodges and may switch weapons while the
   * foes chase, wind up (red "!") and strike. Ends when every foe is down; if the hero falls the fight restarts.
   */
  private beginBattle(beat: Extract<Beat, { type: 'battle' }>): Runner {
    this.skipping = false;
    const hero = this.actors.get('hero');
    const foes: Foe[] = [];
    for (const spec of beat.foes) {
      const a = this.actors.get(spec.id);
      if (!a || a.fall >= 1 || !a.ch.root.visible) continue;
      const st = foeStats(spec);
      foes.push({ a, st, hp: st.hp, max: st.hp, cd: 0.9, wind: 0, flinch: 0, dead: false, deadT: 0, cry: spec.cry ?? beat.cry, startX: a.x, startZ: a.z, mark: this.makeWarning() });
    }
    if (!hero || foes.length === 0) {
      foes.forEach((f) => this.scene.remove(f.mark));
      return () => true;
    }
    this.cb.onDialogue?.(null);
    if (this.chosenWeapon !== null && this.weaponOf.get(hero.ch) !== this.chosenWeapon) this.applyWeapon(hero.ch, this.chosenWeapon);

    const heroStart: Vec2 = [hero.x, hero.z];
    let heroHp = this.heroHp;
    const timers = new HeroTimers();
    const arrows: Arrow[] = [];
    let pending: { t: number; yaw: number } | null = null;
    let dashDir: Vec2 = [0, 0];
    let heroFlinch = 0;
    let hurt = 0;
    let phase: 'fight' | 'down' | 'won' = 'fight';
    let phaseT = 0;
    let uiT = 0;
    const heroId = hero;

    // camera behind the hero, looking at the nearest foe
    const f0 = foes[0].a;
    this.yaw = Math.atan2(-(f0.x - hero.x), -(f0.z - hero.z));
    this.pitch = 0.28;
    this.blend = 0;
    this.controlling = true;
    this.battling = true;
    this.wantAttack = this.wantDodge = false;
    this.cb.onControl?.(true);
    this.cb.onObjective?.('Defeat ' + foes.map((f) => f.a.name).join(' & '));

    const alive = () => foes.filter((f) => !f.dead);
    const nearest = (): Foe | null => {
      let best: Foe | null = null;
      let bd = Infinity;
      for (const f of alive()) {
        const d = Math.hypot(f.a.x - heroId.x, f.a.z - heroId.z);
        if (d < bd) {
          bd = d;
          best = f;
        }
      }
      return best;
    };
    const emit = (force = false) => {
      if (!force && uiT < 0.05) return;
      uiT = 0;
      const stats = weaponStats(this.weaponOf.get(heroId.ch) ?? 0);
      this.cb.onCombat?.({
        heroHp,
        heroMax: HERO_MAX_HP,
        foes: foes.map((f) => ({ name: f.a.name, hp: f.hp, max: f.max })),
        weapon: this.weaponOf.get(heroId.ch) ?? 0,
        atk: Math.min(1, timers.atk / stats.cooldown),
        dodge: Math.min(1, timers.dodgeCd / DODGE_COOLDOWN),
        hurt,
        down: phase === 'down',
      });
    };
    const hitFoe = (f: Foe, dmg: number) => {
      if (f.dead) return;
      f.hp = takeDamage(f.hp, dmg);
      this.cb.onSfx?.('hit_sound');
      const dx = f.a.x - heroId.x;
      const dz = f.a.z - heroId.z;
      const d = Math.hypot(dx, dz) || 1;
      f.a.x += (dx / d) * 0.5;
      f.a.z += (dz / d) * 0.5;
      this.pushOut(f.a, WALKER_RADIUS);
      if (f.hp <= 0) {
        f.dead = true;
        f.deadT = 0;
        f.wind = 0;
        f.mark.visible = false;
        f.a.walk = null;
        f.a.moving = 0;
        f.a.ch.setDefending(false);
        if (f.cry) this.sfx(f.cry, 1, f.a);
      } else {
        f.flinch = 0.28;
        f.wind = 0; // a hit interrupts the wind-up
        f.cd = Math.max(f.cd, 0.5);
        f.a.ch.setDefending(true);
      }
    };
    const hurtHero = (dmg: number, fromX: number, fromZ: number) => {
      if (phase !== 'fight' || !timers.vulnerable) return;
      heroHp = takeDamage(heroHp, dmg);
      hurt++;
      timers.invuln = Math.max(timers.invuln, 0.5);
      this.cb.onSfx?.('hit_sound', 0.8);
      heroFlinch = 0.3;
      heroId.ch.setDefending(true);
      const dx = heroId.x - fromX;
      const dz = heroId.z - fromZ;
      const d = Math.hypot(dx, dz) || 1;
      heroId.x += (dx / d) * 0.4;
      heroId.z += (dz / d) * 0.4;
      this.resolveHero(heroId);
      if (heroHp <= 0) {
        phase = 'down';
        phaseT = 0;
        heroId.walk = null;
        this.moveX = this.moveY = 0;
        heroId.ch.setDefending(false);
        foes.forEach((f) => {
          f.mark.visible = false;
          f.wind = 0;
          f.a.moving = 0;
        });
      }
    };
    const cleanup = () => {
      arrows.forEach((ar) => this.disposeArrow(ar));
      arrows.length = 0;
      foes.forEach((f) => {
        this.scene.remove(f.mark);
        f.mark.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.geometry.dispose();
            (m.material as THREE.Material).dispose();
          }
        });
        f.a.moving = 0;
        f.a.ch.setDefending(false);
      });
      heroId.moving = 0;
      heroId.ch.setDefending(false);
      this.battling = false;
      this.controlling = false;
      this.moveX = this.moveY = 0;
      this.wantAttack = this.wantDodge = false;
      this.cb.onControl?.(false);
      this.cb.onObjective?.(null);
      this.cb.onCombat?.(null);
      this.director.snapTo(this.camPos, this.camLook);
    };

    return (dt) => {
      uiT += dt;
      timers.update(dt);
      const stats = weaponStats(this.weaponOf.get(heroId.ch) ?? 0);

      // ---- beaten foes topple over (also while the rest of the fight goes on)
      for (const f of foes) {
        if (!f.dead) continue;
        f.deadT += dt;
        const k = Math.min(1, f.deadT / 0.85);
        f.a.fall = k < 0.8 ? Math.pow(k / 0.8, 2) * 1.04 : 1.04 - 0.04 * ((k - 0.8) / 0.2);
        if (k >= 1) f.a.fall = 1;
      }

      if (phase === 'down') {
        phaseT += dt;
        const k = Math.min(1, phaseT / 0.85);
        heroId.fall = k < 0.8 ? Math.pow(k / 0.8, 2) * 1.04 : 1.04 - 0.04 * ((k - 0.8) / 0.2);
        if (phaseT === dt) this.cb.onToast?.('You fell! Try again');
        if (phaseT >= 1.8) {
          // restart the fight with full health
          heroHp = HERO_MAX_HP;
          heroId.fall = 0;
          heroId.x = heroStart[0];
          heroId.z = heroStart[1];
          foes.forEach((f) => {
            f.hp = f.max;
            f.dead = false;
            f.deadT = 0;
            f.cd = 1.2;
            f.wind = 0;
            f.flinch = 0;
            f.a.fall = 0;
            f.a.x = f.startX;
            f.a.z = f.startZ;
          });
          arrows.forEach((ar) => this.disposeArrow(ar));
          arrows.length = 0;
          timers.atk = timers.dodgeCd = timers.dash = 0;
          timers.invuln = 1;
          pending = null;
          phase = 'fight';
        }
        emit(true);
        return false;
      }

      if (phase === 'won') {
        phaseT += dt;
        emit();
        if (phaseT >= 0.95) {
          this.heroHp = healedAfterFight(heroHp);
          cleanup();
          return true;
        }
        return false;
      }

      // ---- hero: movement, dodge, attack
      heroId.moving = 0;
      if (heroFlinch > 0) {
        heroFlinch -= dt;
        if (heroFlinch <= 0) heroId.ch.setDefending(false);
      }
      const mag = Math.hypot(this.moveX, this.moveY);
      if (this.wantDodge && timers.canDodge) {
        const fx = -Math.sin(this.yaw);
        const fz = -Math.cos(this.yaw);
        const rx = Math.cos(this.yaw);
        const rz = -Math.sin(this.yaw);
        if (mag > 0.2) {
          const dx = fx * this.moveY + rx * this.moveX;
          const dz = fz * this.moveY + rz * this.moveX;
          const l = Math.hypot(dx, dz) || 1;
          dashDir = [dx / l, dz / l];
        } else {
          // no stick input: hop away from the nearest foe (or backwards)
          const n = nearest();
          const dx = n ? heroId.x - n.a.x : -fx;
          const dz = n ? heroId.z - n.a.z : -fz;
          const l = Math.hypot(dx, dz) || 1;
          dashDir = [dx / l, dz / l];
        }
        timers.startDodge();
        this.cb.onSfx?.('sword-swing', 0.3);
      }
      this.wantDodge = false;
      if (timers.dash > 0) {
        const sp = DODGE_DISTANCE / DODGE_TIME;
        this.terrainMove(heroId, dashDir[0] * sp * dt, dashDir[1] * sp * dt);
        this.resolveHero(heroId);
        heroId.turnDir = [dashDir[0], dashDir[1]];
        heroId.turnTimer = 0.2;
        heroId.moving = sp;
      } else {
        this.moveHero(heroId, dt);
      }

      if (this.wantAttack && timers.canAttack) {
        const n = nearest();
        let yaw: number;
        if (n && Math.hypot(n.a.x - heroId.x, n.a.z - heroId.z) <= (stats.ranged ? 12 : stats.reach + AIM_ASSIST)) {
          yaw = Math.atan2(n.a.x - heroId.x, n.a.z - heroId.z);
        } else {
          yaw = Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw));
        }
        heroId.ch.setFacing(yaw);
        heroId.turnDir = [Math.sin(yaw), Math.cos(yaw)];
        heroId.turnTimer = 0.25;
        heroId.ch.triggerAttack();
        this.cb.onSfx?.('sword-swing');
        timers.startAttack(stats);
        pending = { t: ATTACK_HIT_DELAY, yaw };
      }
      this.wantAttack = false;
      if (pending) {
        pending.t -= dt;
        if (pending.t <= 0) {
          const yaw = pending.yaw;
          pending = null;
          if (stats.ranged) {
            let best: Foe | null = null;
            let bd = Infinity;
            for (const f of alive()) {
              if (!inCone(heroId.x, heroId.z, yaw, f.a.x, f.a.z, stats.reach, stats.arc)) continue;
              const d = Math.hypot(f.a.x - heroId.x, f.a.z - heroId.z);
              if (d < bd) {
                bd = d;
                best = f;
              }
            }
            const tx = best ? best.a.x : heroId.x + Math.sin(yaw) * 8;
            const tz = best ? best.a.z : heroId.z + Math.cos(yaw) * 8;
            arrows.push(this.makeArrow(heroId.x + Math.sin(yaw) * 0.6, heroId.z + Math.cos(yaw) * 0.6, tx, tz, best, stats.dmg));
            this.cb.onSfx?.('fire-ball', 0.5);
          } else {
            for (const f of alive()) if (inCone(heroId.x, heroId.z, yaw, f.a.x, f.a.z, stats.reach + 0.3, stats.arc)) hitFoe(f, stats.dmg);
          }
        }
      }

      // ---- foes
      for (const f of foes) {
        const a = f.a;
        a.moving = 0;
        if (f.dead) continue;
        if (f.flinch > 0) {
          f.flinch -= dt;
          if (f.flinch <= 0) a.ch.setDefending(false);
          continue;
        }
        const dx = heroId.x - a.x;
        const dz = heroId.z - a.z;
        const d = Math.hypot(dx, dz) || 1;
        a.turnDir = [dx, dz];
        a.turnTimer = 0.2;
        a.walk = null;
        f.cd -= dt;
        const sc = a.ch.root.scale.y;
        const reach = 1.7 + (sc - 1) * 0.6;
        if (f.wind > 0) {
          f.wind -= dt;
          f.mark.visible = true;
          f.mark.position.set(a.x, a.ground + 2.3 * sc, a.z);
          f.mark.scale.setScalar(1 + 0.25 * Math.sin(this.time * 30));
          if (f.wind <= 0) {
            f.mark.visible = false;
            a.ch.setFacing(Math.atan2(dx, dz));
            a.ch.triggerAttack();
            if (f.st.ranged) {
              arrows.push(this.makeArrow(a.x + (dx / d) * 0.6, a.z + (dz / d) * 0.6, heroId.x, heroId.z, null, f.st.dmg));
              this.cb.onSfx?.('fire-ball', 0.6);
            } else {
              this.cb.onSfx?.('sword-swing', 0.5);
              if (d <= reach + 0.5) hurtHero(f.st.dmg, a.x, a.z);
            }
          }
          continue;
        }
        const step = f.st.speed * dt;
        if (f.st.ranged) {
          if (d < 4) {
            this.terrainMove(a, -(dx / d) * step * 0.9, -(dz / d) * step * 0.9);
            a.moving = f.st.speed * 0.9;
          } else if (d > 8) {
            this.terrainMove(a, (dx / d) * step, (dz / d) * step);
            a.moving = f.st.speed;
          } else if (f.cd <= 0) {
            f.wind = f.st.windup;
            f.cd = f.st.rest + f.st.windup;
          }
        } else if (d > reach - 0.2) {
          this.terrainMove(a, (dx / d) * step, (dz / d) * step);
          a.moving = f.st.speed;
        } else if (f.cd <= 0) {
          f.wind = f.st.windup;
          f.cd = f.st.rest + f.st.windup;
        }
        this.pushOut(a, WALKER_RADIUS);
        for (const o of foes) {
          if (o === f || o.dead) continue;
          const ox = a.x - o.a.x;
          const oz = a.z - o.a.z;
          const od = Math.hypot(ox, oz);
          if (od < 0.8 && od > 1e-4) {
            a.x = o.a.x + (ox / od) * 0.8;
            a.z = o.a.z + (oz / od) * 0.8;
          }
        }
      }

      // ---- arrows in flight
      for (let i = arrows.length - 1; i >= 0; i--) {
        const ar = arrows[i];
        ar.t += dt;
        const k = Math.min(1, ar.t / ar.dur);
        ar.g.position.set(ar.sx + (ar.tx - ar.sx) * k, 1.3 - 0.15 * k + Math.sin(Math.PI * k) * 0.35, ar.sz + (ar.tz - ar.sz) * k);
        if (k < 1) continue;
        if (ar.foe) {
          if (!ar.foe.dead && Math.hypot(ar.foe.a.x - ar.tx, ar.foe.a.z - ar.tz) < 1.2) hitFoe(ar.foe, ar.dmg);
        } else if (Math.hypot(heroId.x - ar.tx, heroId.z - ar.tz) < 0.8) {
          hurtHero(ar.dmg, ar.sx, ar.sz);
        }
        this.disposeArrow(ar);
        arrows.splice(i, 1);
      }

      if (phase === 'fight' && alive().length === 0) {
        phase = 'won';
        phaseT = 0;
        foes.forEach((f) => (f.mark.visible = false));
      }
      emit();
      return false;
    };
  }

  // ---------------------------------------------------------------- cheat blocks

  /** Shows the Cheat Blocks near the hero for a player-controlled section (re-using the old spot when it is still close). */
  private showCheats(hero: Actor, target: Vec2) {
    const c = this.cheats.center;
    const near = this.cheatsPlaced && Math.hypot(c.x - hero.x, c.z - hero.z) < 14 && Math.abs((this.village.heightAt?.(c.x, c.z) ?? 0) - hero.ground) < 1.2;
    if (!near) {
      const [cx, cz] = this.findCheatSpot(hero.x, hero.z, target);
      this.cheats.placeAt(cx, cz, this.village.heightAt);
      this.cheatsPlaced = true;
    }
    this.cheats.setVisible(true);
    if (!this.cheatsAnnounced) {
      this.cheatsAnnounced = true;
      this.cb.onToast?.('Cheat Blocks nearby: walk up to one!');
    }
  }

  /** A free, level patch of ground near the hero (on his own height) for the 2x2 cluster, clear of the objective. */
  private findCheatSpot(hx: number, hz: number, target: Vec2): [number, number] {
    const hAt = (x: number, z: number) => this.village.heightAt?.(x, z) ?? 0;
    const hh = hAt(hx, hz);
    const own = new Set(this.cheats.colliders);
    const limit = this.village.bounds - 2;
    for (const H of [CHEAT_CLUSTER_HALF, 2.7]) {
      const level = (cx: number, cz: number) => {
        const h = hAt(cx, cz);
        return Math.abs(h - hh) < 1.2 && [[-H, -H], [H, -H], [-H, H], [H, H]].every(([dx, dz]) => Math.abs(hAt(cx + dx, cz + dz) - h) < 0.01);
      };
      const free = (cx: number, cz: number) =>
        this.village.colliders.every((k) => own.has(k) || k.maxX < cx - H || k.minX > cx + H || k.maxZ < cz - H || k.minZ > cz + H);
      let best: [number, number] | null = null;
      let bestScore = Infinity;
      for (let cx = Math.round(hx) - 20; cx <= hx + 20; cx++) {
        for (let cz = Math.round(hz) - 20; cz <= hz + 20; cz++) {
          if (Math.abs(cx) > limit - H + 1 || Math.abs(cz) > limit - H + 1) continue;
          const d = Math.hypot(cx - hx, cz - hz);
          if (d < H + 1.5 || d > 20) continue;
          if (Math.hypot(cx - target[0], cz - target[1]) < H + 2.5) continue; // keep the objective clear
          const score = Math.abs(d - 7);
          if (score >= bestScore || !level(cx, cz) || !free(cx, cz)) continue;
          bestScore = score;
          best = [cx, cz];
        }
      }
      if (best) return best;
    }
    const base = Math.atan2(target[1] - hz, target[0] - hx);
    return [hx - Math.cos(base) * 6, hz - Math.sin(base) * 6];
  }

  /** A block was touched. Returns its new look (ON/OFF and a short status) or null when nothing happened. */
  private triggerCheat(id: CheatId): { on: boolean; status: string } | null {
    const hero = this.actors.get('hero');
    if (!hero || !this.controlling) return null;
    this.cb.onSfx?.('bell', 0.8);
    switch (id) {
      case 'speed': {
        this.speedMul = this.speedMul > 1 ? 1 : 2;
        const on = this.speedMul > 1;
        this.cb.onToast?.(on ? 'Cheat: Super Speed ON' : 'Cheat: Super Speed OFF');
        return { on, status: on ? 'ON  2x speed' : 'OFF' };
      }
      case 'skip': {
        if (!this.curTarget) return null;
        hero.x = this.curTarget[0];
        hero.z = this.curTarget[1];
        hero.walk = null;
        this.cb.onToast?.('Cheat: Jumped to the objective');
        return { on: false, status: 'Jump to the objective' };
      }
      case 'time': {
        const cur = this.hour ?? 12;
        const toNight = cur >= 6 && cur < 19;
        const to = toNight ? 22 : 12;
        this.hour = this.hourFrom = cur;
        this.hourTo = to;
        this.hourDur = 1.5;
        this.hourT = 0;
        this.cb.onClock?.(clockLabel(to));
        this.cb.onToast?.(toNight ? 'Cheat: Night' : 'Cheat: Day');
        return { on: toNight, status: toNight ? 'Night' : 'Day' };
      }
      case 'weapon': {
        this.cheatWeapon = (this.cheatWeapon + 1) % WEAPONS.length;
        this.applyWeapon(hero.ch, this.cheatWeapon);
        const name = WEAPONS[this.cheatWeapon].name;
        this.cb.onToast?.('Cheat: ' + name);
        return { on: true, status: name };
      }
    }
  }

  // ---------------------------------------------------------------- movement & poses

  /** Elytra: two swept-back grey wings on the actor's back (opened and closed by the `fly` beat). */
  private buildWings(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, 1.38, -0.17);
    const main = new THREE.MeshStandardMaterial({ color: 0xbab4c8, roughness: 0.9, side: THREE.DoubleSide });
    const edge = new THREE.MeshStandardMaterial({ color: 0x4d4863, roughness: 0.9, side: THREE.DoubleSide });
    const wingGeo = new THREE.BoxGeometry(1.4, 0.04, 0.85);
    const tipGeo = new THREE.BoxGeometry(0.5, 0.05, 0.6);
    const edgeGeo = new THREE.BoxGeometry(1.4, 0.05, 0.08);
    this.flyDisposables.push(main, edge, wingGeo, tipGeo, edgeGeo);
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.15, 0, 0);
      const w = new THREE.Mesh(wingGeo, main);
      w.position.set(side * 0.7, 0, -0.3);
      const tip = new THREE.Mesh(tipGeo, main);
      tip.position.set(side * 1.65, 0, -0.55);
      const rim = new THREE.Mesh(edgeGeo, edge);
      rim.position.set(side * 0.7, 0.01, -0.72);
      pivot.add(w, tip, rim);
      g.add(pivot);
    }
    g.visible = false;
    return g;
  }

  private applyWeapon(ch: Body, index: number) {
    this.weaponOf.set(ch, index);
    const def = WEAPONS[index];
    const tex = def ? getWeaponTexture(index) : null;
    ch.setWeapon(def && tex ? { texture: tex, size: def.size, grip: def.grip } : null);
  }

  private stepWalk(a: Actor, dt: number) {
    if (!a.walk) return;
    const dx = a.walk.to[0] - a.x;
    const dz = a.walk.to[1] - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.06) {
      a.walk = null;
      return;
    }
    const step = Math.min(a.walk.speed * dt, dist);
    const px = a.x;
    const pz = a.z;
    const ux = dx / dist;
    const uz = dz / dist;
    this.terrainMove(a, ux * step, uz * step);
    // walkers can no longer pass through trees, walls or houses: they slide around them
    this.pushOut(a, WALKER_RADIUS);
    if (step > 1e-4 && Math.hypot(a.x - px, a.z - pz) < step * 0.5) {
      const side = (a.walk.side ??= Math.random() < 0.5 ? 1 : -1);
      a.x = px - uz * side * step;
      a.z = pz + ux * side * step;
      this.pushOut(a, WALKER_RADIUS);
      a.walk.stuck = (a.walk.stuck ?? 0) + dt;
      if (a.walk.stuck > 1.5) {
        // boxed in: continue the story from the target instead of waiting forever
        a.x = a.walk.to[0];
        a.z = a.walk.to[1];
        a.walk = null;
        return;
      }
    } else {
      a.walk.stuck = 0;
    }
    a.turnDir = [dx, dz];
    a.turnTimer = 0.2;
    if (a.walk && Math.hypot(a.walk.to[0] - a.x, a.walk.to[1] - a.z) < 0.06) a.walk = null;
  }

  /** Highest surface the hero can stand on at (x, z): the ground, or the top of a low obstacle he can step / land on. */
  private supportAt(x: number, z: number, feet: number): number {
    let best = this.village.heightAt?.(x, z) ?? 0;
    for (const c of this.village.colliders) {
      if (c.top === undefined || c.top <= best || c.top > feet + 0.4) continue;
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) best = c.top;
    }
    return best;
  }

  /** Jumping, falling and standing on low obstacles, plus the free sword swing (Attack button while walking). */
  private updateHeroMotion(dt: number) {
    const hero = this.actors.get('hero');
    if (!hero) return;
    this.swingCd -= dt;
    if (this.wantAttack && !this.battling && !this.exploring) {
      this.wantAttack = false;
      if (this.controlling && !this.driving && this.swingCd <= 0) {
        const yaw = Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw));
        hero.ch.setFacing(yaw);
        hero.turnDir = [Math.sin(yaw), Math.cos(yaw)];
        hero.turnTimer = 0.25;
        hero.ch.triggerAttack();
        this.world?.melee(hero.x, hero.z, yaw);
        this.cb.onSfx?.('sword-swing', 0.6);
        this.swingCd = 0.45;
      }
    }
    const walking = this.controlling && !this.driving;
    if (!walking && hero.y <= 0.001 && this.heroVy === 0) {
      this.wantJump = false;
      return;
    }
    const gh = this.village.heightAt?.(hero.x, hero.z) ?? 0;
    let feet = gh + hero.y;
    const surf = this.supportAt(hero.x, hero.z, feet);
    const grounded = this.heroVy <= 0 && feet <= surf + 0.03;
    if (this.wantJump && walking && grounded) this.heroVy = JUMP_SPEED;
    this.wantJump = false;
    if (this.heroVy > 0 || !grounded) {
      this.heroVy -= GRAVITY * dt;
      feet += this.heroVy * dt;
      if (this.heroVy <= 0 && feet <= surf) {
        feet = surf;
        this.heroVy = 0;
      }
    } else {
      feet = surf;
      this.heroVy = 0;
    }
    hero.y = Math.max(0, feet - gh);
  }

  /** Minimap while the player walks (the `drive` beat sends its own with the car): hero, goal markers and the landmarks. */
  private updateMapUi(dt: number) {
    if (!this.village.map) return;
    const hero = this.actors.get('hero');
    if (!hero || !this.controlling || this.driving) {
      if (this.mapShown && !this.driving) {
        this.mapShown = false;
        this.cb.onMap?.(null);
      }
      return;
    }
    this.mapT -= dt;
    if (this.mapT > 0) return;
    this.mapT = 0.1;
    this.mapShown = true;
    this.cb.onMap?.({
      bounds: this.village.bounds,
      roads: this.village.map.roads,
      buildings: this.village.map.buildings,
      land: this.village.map.land,
      roadEdges: this.village.map.roadEdges,
      water: this.village.map.water,
      x: hero.x,
      z: hero.z,
      heading: this.yaw,
      speed: 0,
      goals: [...(this.mapGoalsFn?.() ?? []), ...(this.world?.goals() ?? [])],
      landmarks: [...(this.village.landmarks ?? []), ...(this.world?.landmarks ?? [])],
      inCar: false,
    });
  }

  /** RUN button (City): the hero sprints while he walks. The base class has no running; CityDirector overrides both. */
  public setSprint(_on: boolean) {}

  /** The hero's body now: 'male' (Jay), 'female' (Lena) or 'bikini' (Lena in her beach outfit). Swaps the model in place (position, facing, size and visibility are kept). */
  public heroModel(): HumanModelKind {
    const k = this.actors.get('hero')?.kind;
    return k === HERO_MODELS.bikini.kind ? 'bikini' : k === HERO_MODELS.female.kind ? 'female' : 'male';
  }

  public setHeroModel(model: HumanModelKind) {
    const hero = this.actors.get('hero');
    if (!hero || this.heroModel() === model) return;
    const spec = HERO_MODELS[model];
    const old = hero.ch;
    const ch = createMob(spec.kind, getHeroLook(model));
    ch.root.rotation.order = 'YXZ';
    ch.root.position.copy(old.root.position);
    ch.root.rotation.copy(old.root.rotation);
    ch.root.scale.copy(old.root.scale);
    ch.root.visible = old.root.visible;
    this.scene.add(ch.root);
    ch.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
    this.scene.remove(old.root);
    old.dispose();
    const w = this.weaponOf.get(old);
    if (w !== undefined) this.weaponOf.delete(old);
    hero.ch = ch;
    hero.kind = spec.kind;
    hero.name = spec.name;
  }
  protected sprintActive(): boolean {
    return false;
  }

  private moveHero(hero: Actor, dt: number) {
    const mx = this.moveX;
    const my = this.moveY;
    const mag = Math.hypot(mx, my);
    if (mag < 0.05) {
      hero.walk = null;
      return;
    }
    const speed = 3.6 * this.speedMul * this.walkMul * Math.min(1, mag);
    // forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const dirX = (fx * my + rx * mx) / mag;
    const dirZ = (fz * my + rz * mx) / mag;
    this.terrainMove(hero, dirX * speed * dt, dirZ * speed * dt);
    this.resolveHero(hero);
    hero.turnDir = [dirX, dirZ];
    hero.turnTimer = 0.2;
    hero.walk = null;
    hero.moveSpeed = speed;
  }

  /** Pushes an actor out of every collider (trees, walls, houses) so it slides around them. */
  private pushOut(a: Actor, radius: number, feet = -Infinity) {
    for (const c of this.village.colliders) {
      if (c.top !== undefined && feet >= c.top - 0.15) continue; // the hero is high enough to pass over / stand on it
      if (c.from !== undefined && feet < c.from) continue; // an upstairs floor: not in the way of someone below it
      const nx = Math.max(c.minX, Math.min(a.x, c.maxX));
      const nz = Math.max(c.minZ, Math.min(a.z, c.maxZ));
      const ddx = a.x - nx;
      const ddz = a.z - nz;
      const d2 = ddx * ddx + ddz * ddz;
      if (d2 < radius * radius) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          a.x = nx + (ddx / d) * radius;
          a.z = nz + (ddz / d) * radius;
        } else {
          // centre inside the box: push out along the shallowest axis
          const left = a.x - c.minX;
          const right = c.maxX - a.x;
          const up = a.z - c.minZ;
          const down = c.maxZ - a.z;
          const m = Math.min(left, right, up, down);
          if (m === left) a.x = c.minX - radius;
          else if (m === right) a.x = c.maxX + radius;
          else if (m === up) a.z = c.minZ - radius;
          else a.z = c.maxZ + radius;
        }
      }
    }
  }

  private resolveHero(hero: Actor) {
    const b = this.village.bounds;
    hero.x = Math.max(-b, Math.min(b, hero.x));
    hero.z = Math.max(-b, Math.min(b, hero.z));
    this.pushOut(hero, HERO_RADIUS, hero.ground + hero.y);
    this.actors.forEach((o) => {
      if (o === hero || o.fall > 0.3) return; // beaten foes lie flat: walk over them
      const ox = hero.x - o.x;
      const oz = hero.z - o.z;
      const d = Math.hypot(ox, oz);
      if (d < 0.9 && d > 1e-6) {
        hero.x = o.x + (ox / d) * 0.9;
        hero.z = o.z + (oz / d) * 0.9;
      }
    });
  }

  private poseAll(dt: number) {
    this.actors.forEach((a) => {
      const walking = a.walk !== null || a.moving > 0 || (a.id === 'hero' && this.controlling && Math.hypot(this.moveX, this.moveY) > 0.05);
      const speed = a.walk ? a.walk.speed : a.moving > 0 ? a.moving : a.moveSpeed;
      if (a.turnTimer > 0 && a.turnDir) {
        a.turnTimer -= dt;
        const len = Math.hypot(a.turnDir[0], a.turnDir[1]) || 1;
        // isMoving with speed 0 turns the body toward the direction while keeping the idle pose
        a.ch.update(dt, a.x, a.z, 0, walking ? speed : 0, true, walking && a.id === 'hero' && this.sprintActive(), a.turnDir[0] / len, a.turnDir[1] / len, false);
      } else {
        a.ch.update(dt, a.x, a.z, 0, 0, false, false, 0, 0, false);
      }
      // flying actors hover above the ground and lean forward
      const gh = this.village.heightAt?.(a.x, a.z) ?? 0;
      a.ground = dt <= 0 || this.skipping ? gh : a.ground + (gh - a.ground) * Math.min(1, dt * 14); // climbs stairs smoothly
      a.ch.root.position.y = a.ground + a.y + (a.pitch > 0 ? 0.55 * Math.sin(a.pitch) : 0) + a.fall * 0.3 * a.ch.root.scale.y;
      // beaten actors topple over backwards (head first) and stay lying on the ground
      a.ch.root.rotation.x = a.pitch - a.fall * (Math.PI / 2);
    });
  }

  // ---------------------------------------------------------------- camera

  private poseOf = (id: string): ActorPose | undefined => {
    const a = this.actors.get(id);
    return a ? { x: a.x, z: a.z, y: a.y + a.ground, yaw: a.ch.root.rotation.y } : undefined;
  };

  /**
   * Pulls the camera in front of any wall / pillar / tree between it and what it looks at, so it never ends up inside
   * or behind solid geometry. Only below roof height: crane shots above the roofs are left alone.
   */
  private keepCameraOutOfWalls(pos: THREE.Vector3, look: THREE.Vector3) {
    if (pos.y > 7.5) return;
    const M = CAM_WALL_MARGIN;
    const dx = pos.x - look.x;
    const dz = pos.z - look.z;
    if (dx * dx + dz * dz < 1e-6) return;
    let tHit = 1;
    for (const c of this.village.colliders) {
      const x0 = c.minX - M;
      const x1 = c.maxX + M;
      const z0 = c.minZ - M;
      const z1 = c.maxZ + M;
      if (look.x > x0 && look.x < x1 && look.z > z0 && look.z < z1) continue; // the look target itself is touching it
      let t0 = 0;
      let t1 = tHit;
      if (Math.abs(dx) < 1e-9) {
        if (look.x <= x0 || look.x >= x1) continue;
      } else {
        const a = (x0 - look.x) / dx;
        const b = (x1 - look.x) / dx;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (Math.abs(dz) < 1e-9) {
        if (look.z <= z0 || look.z >= z1) continue;
      } else {
        const a = (z0 - look.z) / dz;
        const b = (z1 - look.z) / dz;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1 && t0 < tHit) tHit = t0;
    }
    if (tHit >= 1) return;
    const len = Math.hypot(dx, dz);
    const s = Math.max(0.12, tHit - 0.02 / Math.max(len, 0.1));
    pos.set(look.x + (pos.x - look.x) * s, look.y + (pos.y - look.y) * s, look.z + (pos.z - look.z) * s);
  }

  private updateCamera(dt: number) {
    this.director.update(dt, this.poseOf);
    this.tmpPos.copy(this.director.position);
    this.tmpLook.copy(this.director.lookAt);

    if (this.controlling) {
      const hero = this.actors.get('hero');
      if (hero) {
        const cp = Math.cos(this.pitch);
        this.orbitLook.set(hero.x, 1.35 + hero.ground + hero.y * 0.6, hero.z);
        this.orbitPos.set(
          hero.x + Math.sin(this.yaw) * cp * this.camDist,
          hero.ground + hero.y * 0.6 + Math.max(0.5, 1.35 + Math.sin(this.pitch) * this.camDist),
          hero.z + Math.cos(this.yaw) * cp * this.camDist
        );
        this.blend = Math.min(1, this.blend + dt / 0.8);
        const k = this.blend * this.blend * (3 - 2 * this.blend);
        this.tmpPos.lerp(this.orbitPos, k);
        this.tmpLook.lerp(this.orbitLook, k);
      }
    }
    this.keepCameraOutOfWalls(this.tmpPos, this.tmpLook);
    this.keepCameraAboveTerrain(this.tmpPos, this.tmpLook);
    this.camPos.copy(this.tmpPos);
    this.camLook.copy(this.tmpLook);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (this.marker.visible) this.marker.position.y = this.markerBase + Math.sin(this.time * 2.4) * 0.3;
  }
}
