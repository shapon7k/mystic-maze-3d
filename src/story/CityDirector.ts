/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { StoryDirector, type StoryOptions } from './StoryDirector';
import type { Episode } from './types';
import { AirTraffic, airOffset } from './AirTraffic';
import { GARAGE_CAMS, insideGarage, pickGarageCam } from './garageLayout';
import { findHouseAt, houseCams, HOUSE_UPPER_RISE, pickRoomCam, RoomCam } from './HouseInterior';
import type { SavedGame } from '../game/saveGame';
import { getCarChoice, getHeroLook, setHeroLook, TOP_COLORS } from './profile';
import { getHeroModel } from './heroChoice';
import { clockLabel } from './Atmosphere';
import { HERO_MAX_HP } from './Combat';
import { createVehicle } from './CityModels';
import type { CarParts } from './CarModels';
import { PLACE_BY_ID, nearestPlace, nextInList, placeEntry, placeOffer, usePlace as placeEffect, type PlaceCtx, type PlaceId } from './cityPlaces';

/** What the USE button of a place shows (components/PlaceButton.tsx). `null` = the hero is not at a place. */
export interface PlaceUi {
  id: PlaceId;
  label: string;
  /** The button text, e.g. "Treatment $30". */
  text: string;
  /** False when using it now would do nothing or the hero cannot pay (`why` says why). */
  ok: boolean;
  why: string;
}

/** The extra callbacks of the City (on top of StoryCallbacks); App.tsx passes them to the engine. */
export interface CityCallbacks {
  onPlace?: (p: PlaceUi | null) => void;
  /** The hero used the door of My Apartment: App.tsx pauses the game and opens the Lobby. */
  onOpenLobby?: () => void;
}

/** Biggest sideways camera tilt (radians, about 10 degrees) while the helicopter turns at full stick. */
const MAX_ROLL = 0.18;
/** How fast the tilt eases in and out (per second). */
const ROLL_RATE = 4;
/** Helicopter camera: its distance from the helicopter (always kept), the smallest horizontal offset (m) and the blend-in time (s). */
const HELI_CAM_DIST = 15;
const HELI_CAM_MIN_REACH = 3;
const HELI_CAM_BLEND_TIME = 0.8;
/** Colliders thinner than this both ways (lamp posts, tree trunks) never move the helicopter camera. */
const HELI_CAM_THIN = 1.5;
/** How much faster the hero moves while the RUN button is on (on top of his normal walking / free-roam jogging speed). */
export const SPRINT_MUL = 1.6;
/** A car is solid for the walking hero: half length / half width of its body plus the hero's radius (m). */
const CAR_HALF_LEN = 2.1 + 0.45;
const CAR_HALF_WID = 0.95 + 0.45;
/** Indoor camera (garage and houses): seconds to blend between the normal camera and the fixed point, and how quickly it glides from one point to another (per second). */
const GARAGE_BLEND_TIME = 0.45;
const GARAGE_GLIDE = 3;
/** A house camera hangs about this far (m) from the hero (the garage uses 8 m, see pickGarageCam). */
const HOUSE_CAM_DISTANCE = 5.5;

/**
 * The director the game plays episodes with. It is a StoryDirector plus:
 *
 *  1. FLIGHT CAMERA: StoryDirector's orbit camera only knows the ground height. For the PLANE the camera is lifted by the plane's height. For
 *     the HELICOPTER the camera sits behind and above it at a FIXED DISTANCE: the orbit camera ignores height, so a building or tree behind
 *     pulled it in until it was inside the helicopter. When a building is behind, the camera moves up and looks down more steeply instead.
 *  2. FLIGHT ROLL (Dutch tilt): when the player steers left or right the camera tilts sideways, like the aircraft banking into the turn,
 *     and eases back level when the stick is released or it lands.
 *  3. SOLID CARS: the hero on foot can not walk into a car's body (traffic cars and the cars he parked): he is pushed out of it, so a car that
 *     reaches him from the side shoves him aside instead of driving through him. (Traffic also brakes for him, see CityBuilder.)
 *  4. INDOOR CAMERA: while the hero (or his car) is inside the Car Garage, or the hero is on the ground floor of a HOUSE, the camera sits at a
 *     FIXED POINT in a corner (garageLayout.ts GARAGE_CAMS, HouseInterior.ts houseCams: high in a corner, under the ceiling) and looks at him,
 *     instead of orbiting behind him: the orbit camera was squeezed against the walls (inside his coat) or passed through them. Walking is
 *     steered relative to that view; dragging to look is ignored inside. The camera blends in and out smoothly.
 *  5. GAME SAVE: `captureSave()` describes where the game stands (hero, camera heading, time of day, cash, stars, the player's own car) and
 *     `queueSave()` puts a saved game back as soon as the free-roam world exists (src/game/saveGame.ts, App.tsx: Continue).
 *  6. PLACES: the Hospital, Police Station, Clothing Store and Safe House (cityPlaces.ts). While the hero walks in the ring in front of one, `onPlace`
 *     tells the UI what the USE button says; `usePlace()` (the button) applies it: health, the fine, a new top, a night's sleep. A hero who was BUSTED
 *     wakes up in front of the Police Station (not at the garage any more).
 *  7. NO JUMP ON A DOOR STEP: every actor's `root.userData.air` is set to his height above the ground under him (`Actor.y`: jumps and desk tops,
 *     NOT kerbs, door steps or house floors). HumanModel uses it to decide when to play the Jump clip, so walking up the 0.40 m door step of a
 *     house (higher than the model's jump threshold) no longer makes the character jump.
 *
 * (1) and (2) do nothing on foot and in a car. (A subclass is used because StoryDirector.ts is large; the camera is rebuilt from scratch every frame
 * in `super.update()`, so adding the effects afterwards never accumulates.)
 *
 * RUN / SPRINT: `setSprint(true)` (the RUN button in StoryHUD, or the R key) makes the hero SPRINT_MUL times faster while he walks.
 * Only the walking speed is touched: it is not applied in a car or helicopter, nor during a `battle` beat.
 */
export class CityDirector extends StoryDirector {
  /** Current camera roll in radians (positive = tilted to the left); eased toward the stick every frame. */
  private roll = 0;
  /** Helicopter camera: 0 = normal camera, 1 = helicopter camera; its current horizontal offset behind the helicopter (-1 = not set). */
  private heliW = 0;
  private heliReach = -1;
  /** City only: the AI planes of the Airport, and the flight of Mission 4. */
  private airTraffic: AirTraffic | null = null;
  /** True while the RUN button is on. */
  private sprinting = false;
  /** A saved game waiting for the free-roam world to exist (see `queueSave`). */
  private pendingSave: SavedGame | null = null;
  /** The last place state sent to the UI (to send only changes). */
  private lastPlace = '';
  /** Cars made by `refreshProfile` (the garage car in a new style / paint); disposed with the director. */
  private extraCars: CarParts[] = [];
  /** Indoor camera: 0 = normal camera, 1 = fixed point; the point in use (-1 none); its smoothed position and look target. */
  private garageW = 0;
  private garageIdx = -1;
  private garageStarted = false;
  private readonly garagePos = new THREE.Vector3();
  private readonly garageLook = new THREE.Vector3();
  /** The room the indoor camera belongs to (the garage or one house), its camera points, and whether their y is relative to the floor. */
  private roomKey = '';
  private roomCams: RoomCam[] = GARAGE_CAMS;
  private roomRel = false;
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();

  constructor(episode: Episode, opts: StoryOptions) {
    super(episode, opts);
    // A hero who was BUSTED wakes up in front of the Police Station (StoryDirector used to send him back to the garage). StoryDirector calls
    // `this.afterBusted(hero, world)` after the police caught him; an own property on this object takes the place of that method.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (this as any).afterBusted = (hero: { x: number; z: number; y: number; scale: number; ch: { root: THREE.Object3D } }, world: { takeBusted(): number | null }) => {
      if (world.takeBusted() === null) return;
      const [ex, ez] = placeEntry(PLACE_BY_ID.police);
      hero.x = ex + 1.5;
      hero.z = ez + 2;
      hero.y = 0;
      hero.ch.root.scale.setScalar(hero.scale);
    };
  }

  /** RUN button: on = the hero sprints while he walks, off = normal speed. */
  public override setSprint(on: boolean) {
    this.sprinting = on;
  }

  /** True while the hero really sprints (RUN on, on foot, in control): StoryDirector then plays the Sprint clip. */
  protected override sprintActive(): boolean {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    return this.sprinting && this.controlling && !d.driving && !d.battling;
  }

  public get isSprinting(): boolean {
    return this.sprinting;
  }

  // ---------------------------------------------------------------- places (Hospital, Police Station, Clothing Store, Safe House)

  /** What the hero has, as far as the places care (null when there is no free-roam world yet). */
  private placeCtx(): PlaceCtx | null {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!d.world) return null;
    return { cash: d.world.cash, stars: d.world.stars, hp: Number(d.heroHp), maxHp: HERO_MAX_HP, hour: typeof d.hour === 'number' ? d.hour : null };
  }

  /** Tells the UI (App.tsx -> PlaceButton) which place the hero stands at and what its USE button says; only when that changes. */
  private updatePlaces() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    const hero = d.actors?.get('hero') as { x: number; z: number } | undefined;
    const ctx = this.placeCtx();
    let ui: PlaceUi | null = null;
    if (hero && ctx && this.controlling && !d.driving) {
      const p = nearestPlace(hero.x, hero.z);
      if (p) {
        const o = placeOffer(p.id, ctx);
        ui = { id: p.id, label: p.label, text: o.text, ok: o.ok, why: o.why };
      }
    }
    const key = ui ? `${ui.id}|${ui.text}|${ui.ok}|${ui.why}` : '';
    if (key === this.lastPlace) return;
    this.lastPlace = key;
    (d.cb as CityCallbacks).onPlace?.(ui);
  }

  /** The USE button of a place: applies what the place does to the hero (cash, health, wanted stars, the time of day, his top). */
  public usePlace() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    const hero = d.actors?.get('hero') as { x: number; z: number; ch: { setLook?: (look: object) => void } } | undefined;
    const ctx = this.placeCtx();
    if (!hero || !ctx || !this.controlling || d.driving) return;
    const place = nearestPlace(hero.x, hero.z);
    if (!place) return;
    const res = placeEffect(place.id, ctx);
    d.cb.onToast?.(res.message);
    if (!res.ok) return;
    if (res.cost > 0) d.world.spend(res.cost);
    if (res.hp !== undefined) d.heroHp = res.hp;
    if (res.clearWanted) d.world.clearWanted();
    if (res.sleepTo !== undefined) this.sleepUntil(res.sleepTo);
    if (res.nextTop) {
      const model = getHeroModel();
      const look = { ...getHeroLook(model) };
      look.top = nextInList(TOP_COLORS, look.top);
      setHeroLook(model, look); // kept in the profile, so the Lobby shows it too
      hero.ch.setLook?.(look);
    }
    if (res.openLobby) {
      d.cb.onOpenLobby?.(); // the door of My Apartment: App.tsx pauses the game and opens the Lobby
      return;
    }
    d.cb.onSfx?.(res.cost > 0 ? 'purchase' : 'Unlocked_achievement', 0.6);
    this.lastPlace = ''; // the button text may have changed (cash, health)
  }

  /** The game is paused (the Lobby is open): the stick, the run button and the walking / engine sounds stop, so nothing keeps going. */
  public onPause() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    this.setMove(0, 0);
    this.setSprint(false);
    d.cb.onFootsteps?.(false);
    d.cb.onEngine?.(0);
  }

  /**
   * The Lobby was closed: what was chosen there (character, outfit, car style and paint) is put on the running game. The hero keeps his
   * place; the car in the garage gets the new style and paint (the glTF model when it has loaded, else the blocky one).
   */
  public refreshProfile() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    const model = getHeroModel();
    this.setHeroModel(model);
    const hero = d.actors?.get('hero') as { ch: { setLook?: (look: object) => void } } | undefined;
    hero?.ch.setLook?.(getHeroLook(model));
    const own = d.village?.props?.garageCar as THREE.Group | undefined;
    const car = getCarChoice();
    if (own && (own.userData.carStyle !== car.style || own.userData.carColor !== car.color)) {
      const parts = createVehicle(car.color, car.style);
      this.extraCars.push(parts);
      own.clear();
      own.add(...parts.group.children);
      own.userData.wheels = parts.group.userData.wheels;
      own.userData.carStyle = car.style;
      own.userData.carColor = car.color;
      for (const c of (d.parkedCars ?? []) as { group: THREE.Object3D; style?: string }[]) if (c.group === own) c.style = car.style;
      const rc = d.roamCar as { group?: THREE.Object3D; style?: string } | null | undefined;
      if (rc?.group === own) rc.style = car.style;
    }
    this.lastPlace = '';
  }

  /** The Safe House: the clock jumps to `hour` (sky, clock label and the citizens' script follow). */
  private sleepUntil(hour: number) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    d.hour = hour;
    d.hourFrom = hour;
    d.hourTo = hour;
    d.hourT = 1;
    d.applyHour?.(hour);
    d.cb.onClock?.(clockLabel(hour));
    d.village?.setHour?.(hour);
  }

  // ---------------------------------------------------------------- game save (Continue)

  /**
   * Where the game stands right now, or null when it should not be saved (a cut-scene plays, or this is not the city). Called every 2 s by App.tsx
   * and when the app goes to the background. In a car or an aircraft the hero is saved where the vehicle is (on the ground there when he comes back);
   * only the player's own car (the garage prop) is kept, other cars and the aircraft go back to their places.
   */
  public captureSave(): SavedGame | null {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!this.controlling || d.episode?.scene !== 'city') return null;
    const hero = d.actors?.get('hero') as { x: number; z: number } | undefined;
    if (!hero) return null;
    const rc = d.roamCar as { group?: THREE.Object3D } | null | undefined;
    const x = rc?.group ? rc.group.position.x : hero.x;
    const z = rc?.group ? rc.group.position.z : hero.z;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const own = d.village?.props?.garageCar as THREE.Object3D | undefined;
    const taken = own && (rc?.group === own || ((d.parkedCars ?? []) as { group: THREE.Object3D }[]).some((c) => c.group === own));
    return {
      v: 1,
      savedAt: Date.now(),
      x,
      z,
      yaw: Number.isFinite(d.yaw) ? d.yaw : 0,
      hour: typeof d.hour === 'number' && Number.isFinite(d.hour) ? d.hour : null,
      cash: Number(d.world?.cash) || 0,
      stars: Number(d.world?.stars) || 0,
      car: taken && own ? { x: own.position.x, z: own.position.z, h: own.rotation.y } : null,
      ...(this.storyJob !== null ? { story: { job: this.storyJob, flags: { ...this.flags } } } : {}),
    };
  }

  /** Remembers a saved game; it is put back by `update()` as soon as the free-roam world (cash, wanted stars) exists. */
  public queueSave(save: SavedGame) {
    this.pendingSave = save;
  }

  private applyPendingSave() {
    const s = this.pendingSave;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!s || !d.world || !this.controlling) return; // the free-roam world is created when the `roam` beat starts
    this.pendingSave = null;
    d.world.cash = s.cash;
    d.world.stars = s.stars;
    d.yaw = s.yaw;
    const own = d.village?.props?.garageCar as THREE.Object3D | undefined;
    if (s.car && own && Array.isArray(d.parkedCars) && !d.parkedCars.some((c: { group: THREE.Object3D }) => c.group === own)) {
      // the player's own car stands where he left it (the same way a car he parks is kept)
      own.position.set(s.car.x, own.position.y, s.car.z);
      own.rotation.y = s.car.h;
      own.visible = true;
      d.parkedCars.push({ group: own, x: s.car.x, z: s.car.z, h: s.car.h, style: getCarChoice().style });
    }
  }

  public override update(delta: number) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    this.reportAirHeights();
    this.pushHeroOutOfCars();
    this.steerByGarageCamera();
    // the hero's speed is 3.6 m/s x walkMul (StoryDirector.moveHero): scale walkMul for this frame only
    const base: number = d.walkMul;
    const boosted = this.sprinting && this.controlling && !d.driving && !d.battling ? base * SPRINT_MUL : base;
    d.walkMul = boosted;
    super.update(delta);
    if (d.walkMul === boosted) d.walkMul = base; // (a beat that set its own walkMul during the frame, like `roam`, keeps it)
    this.applyPendingSave();
    this.updatePlaces();
    const aircraft = this.flyingAircraft();
    const heli = aircraft && d.roamCar.style === 'heli' ? aircraft : null;
    const dt = Math.min(delta, 0.05);
    this.updateAviation(dt);

    this.applyGarageCamera(dt);
    this.applyHelicopterCamera(heli, dt);

    // plane height: camera and look-at point go up with the plane
    const lift = aircraft && !heli ? Math.max(0, aircraft.position.y) : 0;
    if (lift > 0.01) {
      const look: THREE.Vector3 | undefined = d.camLook;
      this.camera.position.y += lift;
      if (look) this.camera.lookAt(look.x, look.y + lift, look.z);
    }

    // roll: stick right = bank right = the horizon tilts the other way (rotateZ with a negative angle)
    const stick = aircraft ? Math.max(-1, Math.min(1, Number(d.moveX) || 0)) : 0;
    const target = -stick * MAX_ROLL;
    this.roll += (target - this.roll) * Math.min(1, dt * ROLL_RATE);
    if (Math.abs(this.roll) > 0.001) this.camera.rotateZ(this.roll);
  }

  // ---------------------------------------------------------------- jump detection

  /**
   * Tells every actor's model how high he is above the ground under him (`Actor.y`), before the frame is posed. A house door step (0.40 m) and
   * the house floor lift `root.position.y` too, but they are part of the ground (`heightAt`), so they are not in `Actor.y` and never look
   * like a jump to HumanModel.trackAir.
   */
  private reportAirHeights() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    const actors = d.actors as Map<string, { y: number; ch?: { root?: THREE.Object3D } }> | undefined;
    actors?.forEach((a) => {
      const root = a.ch?.root;
      if (root && typeof a.y === 'number') root.userData.air = a.y;
    });
  }

  // ---------------------------------------------------------------- aviation (AI planes)

  private updateAviation(dt: number) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (d.episode.scene !== 'city') return;
    // the AI planes fly their circuit around the Airport of the world in use (the island's stands elsewhere than the old city's)
    if (!this.airTraffic) this.airTraffic = new AirTraffic(this.scene, 2, airOffset(d.village?.airport));
    this.airTraffic.update(dt);
  }

  public override dispose() {
    this.airTraffic?.dispose();
    for (const c of this.extraCars) {
      c.geometries.forEach((g) => g.dispose());
      c.materials.forEach((m) => m.dispose());
    }
    this.extraCars = [];
    super.dispose();
  }

  // ---------------------------------------------------------------- helicopter camera

  /** Places the camera behind and above the flying helicopter, always HELI_CAM_DIST away from it. */
  private applyHelicopterCamera(heli: THREE.Object3D | null, dt: number) {
    if (!heli) {
      this.heliW = 0;
      this.heliReach = -1;
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    const { x, y, z } = heli.position;
    const sx = Math.sin(d.yaw);
    const sz = Math.cos(d.yaw);
    const free = this.freeReach(x, z, sx, sz, Math.cos(d.pitch) * HELI_CAM_DIST);
    if (this.heliReach < 0) this.heliReach = free;
    else this.heliReach += (free - this.heliReach) * (1 - Math.exp(-dt * (free < this.heliReach ? 12 : 3)));
    const reach = this.heliReach;
    const lookY = y + 1.5;
    this.tmpA.set(x + sx * reach, lookY + Math.sqrt(HELI_CAM_DIST * HELI_CAM_DIST - reach * reach), z + sz * reach);
    this.heliW = Math.min(1, this.heliW + dt / HELI_CAM_BLEND_TIME);
    const w = this.heliW * this.heliW * (3 - 2 * this.heliW); // smoothstep
    this.camera.position.y += Math.max(0, y) * (1 - w);
    this.camera.position.lerp(this.tmpA, w);
    const look: THREE.Vector3 | undefined = d.camLook;
    this.tmpB.set(x, lookY, z);
    if (look && w < 1) this.tmpB.lerp(this.tmpA.set(look.x, look.y + Math.max(0, y), look.z), 1 - w);
    this.camera.lookAt(this.tmpB);
  }

  /** How far (horizontally, up to `want`) the camera can sit from (x, z) in direction (sx, sz) before it meets a building. */
  private freeReach(x: number, z: number, sx: number, sz: number, want: number): number {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    const dx = sx * want;
    const dz = sz * want;
    let hit = 1;
    for (const c of d.village?.colliders ?? []) {
      if (c.top !== undefined || (c.maxX - c.minX < HELI_CAM_THIN && c.maxZ - c.minZ < HELI_CAM_THIN)) continue;
      const x0 = c.minX - 0.5;
      const x1 = c.maxX + 0.5;
      const z0 = c.minZ - 0.5;
      const z1 = c.maxZ + 0.5;
      if (x > x0 && x < x1 && z > z0 && z < z1) continue; // the helicopter is above this one
      let t0 = 0;
      let t1 = hit;
      if (Math.abs(dx) < 1e-9) {
        if (x <= x0 || x >= x1) continue;
      } else {
        t0 = Math.max(t0, Math.min((x0 - x) / dx, (x1 - x) / dx));
        t1 = Math.min(t1, Math.max((x0 - x) / dx, (x1 - x) / dx));
      }
      if (Math.abs(dz) < 1e-9) {
        if (z <= z0 || z >= z1) continue;
      } else {
        t0 = Math.max(t0, Math.min((z0 - z) / dz, (z1 - z) / dz));
        t1 = Math.min(t1, Math.max((z0 - z) / dz, (z1 - z) / dz));
      }
      if (t0 <= t1 && t0 < hit) hit = t0;
    }
    return Math.max(HELI_CAM_MIN_REACH, want * hit);
  }

  // ---------------------------------------------------------------- indoor camera (garage and houses)

  /**
   * The room the player steers the hero in right now: the Car Garage (hero or his car inside the walls) or the ground floor of a house
   * (hero on foot), with its fixed camera points. Null outdoors.
   */
  private indoorRoom(): { key: string; cams: RoomCam[]; rel: boolean } | null {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!this.controlling) return null;
    const hero = d.actors?.get('hero') as { x: number; z: number } | undefined;
    if (!hero) return null;
    if (insideGarage(hero.x, hero.z)) return { key: 'garage', cams: GARAGE_CAMS, rel: false };
    if (d.driving) return null;
    const h = findHouseAt(d.village?.group, hero.x, hero.z);
    return h ? { key: `house ${Math.round(h.x)},${Math.round(h.z)}`, cams: houseCams(h.x, h.z, h.yaw), rel: true } : null;
  }

  /** On foot indoors the stick is steered relative to the fixed camera (set before the hero moves this frame). */
  private steerByGarageCamera() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!this.garageStarted || d.driving || !this.indoorRoom()) return;
    const hero = d.actors.get('hero') as { x: number; z: number };
    const dx = hero.x - this.garagePos.x;
    const dz = hero.z - this.garagePos.z;
    if (Math.abs(dx) + Math.abs(dz) > 1e-3) d.yaw = Math.atan2(-dx, -dz); // forward = (-sin yaw, -cos yaw) = away from the camera
  }

  /** After the normal camera was built: blend it toward the fixed indoor point while the hero is inside. */
  private applyGarageCamera(dt: number) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    const room = this.indoorRoom();
    const inside = room !== null;
    const step = dt / GARAGE_BLEND_TIME;
    this.garageW = inside ? Math.min(1, this.garageW + step) : Math.max(0, this.garageW - step);
    if (!inside && this.garageW <= 0) {
      this.garageStarted = false;
      this.garageIdx = -1;
      this.roomKey = '';
      return;
    }
    const hero = d.actors?.get('hero') as { x: number; z: number; y: number; ground: number } | undefined;
    if (!hero) return;
    const look: THREE.Vector3 | undefined = d.camLook;
    if (!this.garageStarted) {
      // start from where the normal camera is, so the blend has no jump
      this.garagePos.copy(this.camera.position);
      if (look) this.garageLook.copy(look);
      this.garageStarted = true;
    }
    if (room) {
      if (room.key !== this.roomKey) {
        // a different room (or the first frame indoors): choose its camera point afresh
        this.roomKey = room.key;
        this.garageIdx = -1;
      }
      this.roomCams = room.cams;
      this.roomRel = room.rel;
      this.garageIdx = room.rel ? pickRoomCam(room.cams, hero.x, hero.z, this.garageIdx, HOUSE_CAM_DISTANCE) : pickGarageCam(hero.x, hero.z, this.garageIdx);
    }
    const cam = this.roomCams[Math.max(0, Math.min(this.garageIdx, this.roomCams.length - 1))];
    const camY = this.roomRel ? hero.ground + (hero.y > HOUSE_UPPER_RISE / 2 ? HOUSE_UPPER_RISE : 0) + cam.y : cam.y; // house points are measured from the floor the hero stands on (ground floor or first floor)
    const k = 1 - Math.exp(-dt * GARAGE_GLIDE);
    this.tmpA.set(cam.x, camY, cam.z);
    this.garagePos.lerp(this.tmpA, k);
    this.tmpB.set(hero.x, hero.ground + hero.y + 1.1, hero.z);
    this.garageLook.lerp(this.tmpB, Math.min(1, k * 2));
    const w = this.garageW * this.garageW * (3 - 2 * this.garageW); // smoothstep
    this.camera.position.lerp(this.garagePos, w);
    this.tmpA.copy(look ?? this.garageLook).lerp(this.garageLook, w);
    this.camera.lookAt(this.tmpA);
  }

  // ---------------------------------------------------------------- solid cars

  /** The hero on foot is pushed out of every car body (traffic cars and cars he parked), so no car drives through him and he does not walk into one. */
  private pushHeroOutOfCars() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!d.controlling || d.driving) return;
    const hero = d.actors?.get('hero') as { x: number; z: number; y: number } | undefined;
    if (!hero) return;
    const cars: { x: number; z: number; h: number }[] = [];
    for (const c of (d.village?.traffic?.() ?? []) as { x: number; z: number; h: number; live: boolean }[]) if (c.live) cars.push(c);
    for (const c of (d.parkedCars ?? []) as { x: number; z: number; h: number; style?: string }[]) if (c.style !== 'heli') cars.push(c);
    for (const c of cars) {
      if (hero.y > 1.7) continue; // high enough to be above the roof
      const dx = hero.x - c.x;
      const dz = hero.z - c.z;
      // the car's own axes: forward = (-sin h, -cos h), right = (cos h, -sin h)
      const lf = dx * -Math.sin(c.h) + dz * -Math.cos(c.h);
      const lr = dx * Math.cos(c.h) + dz * -Math.sin(c.h);
      if (Math.abs(lf) >= CAR_HALF_LEN || Math.abs(lr) >= CAR_HALF_WID) continue;
      // push out along the shallower axis
      const penF = CAR_HALF_LEN - Math.abs(lf);
      const penR = CAR_HALF_WID - Math.abs(lr);
      if (penR <= penF) {
        const s = lr >= 0 ? 1 : -1;
        hero.x += Math.cos(c.h) * s * penR;
        hero.z += -Math.sin(c.h) * s * penR;
      } else {
        const s = lf >= 0 ? 1 : -1;
        hero.x += -Math.sin(c.h) * s * penF;
        hero.z += -Math.cos(c.h) * s * penF;
      }
    }
  }

  /** The aircraft (helicopter or plane) the player is flying right now, or null (on foot, or in a car). */
  private flyingAircraft(): THREE.Object3D | null {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = this as any;
    if (!d.driving) return null;
    const v = d.roamCar as { group?: THREE.Object3D; style?: string } | null | undefined;
    if (!v || (v.style !== 'heli' && v.style !== 'plane') || !v.group) return null;
    return v.group;
  }
}
