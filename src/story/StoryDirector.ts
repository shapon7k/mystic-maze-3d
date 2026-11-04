/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { PlayerCharacter, CharacterPalette } from '../game/PlayerCharacter';
import { getSkinTexture, getWeaponTexture, getMobTexture, getArrowTexture, getPearlTexture, WEAPONS } from '../game/Skins';
import { CameraDirector, ActorPose } from './CameraDirector';
import { buildVillage, Village } from './VillageBuilder';
import { buildWild } from './WildBuilder';
import { buildCastle } from './CastleBuilder';
import { buildKingdom } from './KingdomBuilder';
import { buildMountain } from './MountainBuilder';
import { buildDarkCastle } from './DarkCastleBuilder';
import { buildForest } from './ForestBuilder';
import { buildAbandonedVillage } from './AbandonedVillageBuilder';
import { buildTower } from './TowerBuilder';
import { buildMansion } from './MansionBuilder';
import { buildTrial } from './TrialBuilder';
import { buildTemple } from './TempleBuilder';
import { buildCrystal } from './CrystalBuilder';
import { Moon } from './Moon';
import { Body, createMob, isQuadMob } from './Mobs';
import { skyAtHour, clockLabel } from './Atmosphere';
import { CheatBlocks, CheatId, CHEAT_CLUSTER_HALF } from './CheatBlocks';
import { Beat, Episode, Shot, Vec2 } from './types';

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
  onEnd?: (e: { text: string; sub?: string }) => void;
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
}

type Runner = (dt: number) => boolean;

const ZOMBIE: CharacterPalette = { skin: 0x5f9e4c, hair: 0x3d6b2f, shirt: 0x2a7ab0, pants: 0x3a3a8a, shoe: 0x2b2b2b };
const SKELETON: CharacterPalette = { skin: 0xdcdcd2, hair: 0xdcdcd2, shirt: 0xcfcfc4, pants: 0xbdbdb2, shoe: 0xa8a89e };
/** How far the camera keeps away from a wall face (the near plane would otherwise show the wall's inside). */
const CAM_WALL_MARGIN = 0.35;
const HERO_RADIUS = 0.45;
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
    this.cb = opts.callbacks ?? {};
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
    this.moon = new Moon(episode.moonPhase ?? 0.5);
    this.scene.add(this.moon.sprite);

    this.village =
      episode.scene === 'wild' ? buildWild() : episode.scene === 'castle' ? buildCastle() : episode.scene === 'kingdom' ? buildKingdom() : episode.scene === 'mountain' ? buildMountain() : episode.scene === 'darkcastle' ? buildDarkCastle() : episode.scene === 'forest' ? buildForest() : episode.scene === 'abandoned' ? buildAbandonedVillage() : episode.scene === 'tower' ? buildTower() : episode.scene === 'mansion' ? buildMansion() : episode.scene === 'trial' ? buildTrial() : episode.scene === 'temple' ? buildTemple() : episode.scene === 'crystal' ? buildCrystal() : buildVillage();
    this.scene.add(this.village.group);

    this.cheats = new CheatBlocks((id) => this.triggerCheat(id));
    this.scene.add(this.cheats.group);
    this.village.colliders.push(...this.cheats.colliders);

    const markerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45, depthWrite: false });
    this.marker = new THREE.Mesh(new THREE.BoxGeometry(0.5, 14, 0.5), markerMat);
    this.marker.visible = false;
    this.scene.add(this.marker);

    for (const def of episode.actors) {
      let ch: Body;
      const kind = def.kind ?? 'human';
      if (isQuadMob(kind)) {
        ch = createMob(kind);
      } else if (kind === 'zombie' || kind === 'skeleton' || kind === 'ice_skeleton' || kind === 'vindicator' || kind === 'evoker' || kind === 'pillager' || kind === 'bogged' || kind === 'husk') {
        const zt = getMobTexture(kind);
        const pc = zt ? new PlayerCharacter(undefined, zt) : new PlayerCharacter(kind === 'zombie' || kind === 'husk' ? ZOMBIE : SKELETON);
        if (kind === 'vindicator') this.applyWeapon(pc, 5);
        else if (kind === 'pillager') this.applyWeapon(pc, 3);
        else if (kind === 'evoker') pc.setWeapon(null);
        else if (kind !== 'zombie' && kind !== 'husk') this.applyWeapon(pc, 3);
        else pc.setWeapon(null);
        if (kind === 'zombie' || kind === 'husk') pc.sword.visible = false;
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
      this.actors.set(def.id, { id: def.id, name: def.name, ch, x: def.pos[0], z: def.pos[1], walk: null, turnDir: null, turnTimer: 0, moveSpeed: 3.6, y: 0, pitch: 0, wings: null, fall: 0, ground: this.village.heightAt?.(def.pos[0], def.pos[1]) ?? 0, wander: !!def.wander, home: def.pos, wanderTimer: Math.random() * 3 });
    }
    if (typeof episode.startHour === 'number') {
      this.hour = this.hourFrom = this.hourTo = episode.startHour;
      this.applyHour(episode.startHour);
    }
    this.poseAll(0);
  }

  // ---------------------------------------------------------------- public API

  public setMove(x: number, y: number) {
    this.moveX = Math.max(-1, Math.min(1, x));
    this.moveY = Math.max(-1, Math.min(1, y));
  }

  public addLook(dx: number, dy: number) {
    if (!this.controlling) return;
    this.yaw -= dx * 0.005 * this.lookSensitivity;
    this.pitch = Math.max(-0.6, Math.min(0.45, this.pitch + dy * 0.004 * this.lookSensitivity));
  }

  /** Tap: finish typing the current line, or move on to the next. */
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
    this.village.update(this.time);
    const hero = this.actors.get('hero');
    if (hero) this.cheats.update(this.time, hero.x, hero.z, this.controlling);
    this.moon.update(this.hour, this.camera);
    this.updateSky(dt);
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
    this.hemi.intensity = p.hemi;
    this.sun.intensity = p.sun;
    this.sun.color.setHex(p.sunColor);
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
          if (beat.sfx) this.cb.onSfx?.(beat.sfx);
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
        if (!this.skipping) this.cb.onSfx?.(beat.name, beat.volume);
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
                this.cb.onSfx?.('character-Taking-damage', 0.5);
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
        if (beat.toast) this.cb.onToast?.(beat.toast, beat.icon);
        let t = beat.toast ? 0 : 99;
        return (dt) => {
          t += this.skipping ? 9 : dt;
          return t >= 1.6;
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
    if (!this.episode.noCheats) this.showCheats(hero, beat.target);
    return (dt) => {
      this.moveHero(hero, dt);
      if (Math.hypot(hero.x - beat.target[0], hero.z - beat.target[1]) <= beat.radius) {
        this.curTarget = null;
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
    a.x += ux * step;
    a.z += uz * step;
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

  private moveHero(hero: Actor, dt: number) {
    const mx = this.moveX;
    const my = this.moveY;
    const mag = Math.hypot(mx, my);
    if (mag < 0.05) {
      hero.walk = null;
      return;
    }
    const speed = 3.6 * this.speedMul * Math.min(1, mag);
    // forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const dirX = (fx * my + rx * mx) / mag;
    const dirZ = (fz * my + rz * mx) / mag;
    hero.x += dirX * speed * dt;
    hero.z += dirZ * speed * dt;
    this.resolveHero(hero);
    hero.turnDir = [dirX, dirZ];
    hero.turnTimer = 0.2;
    hero.walk = null;
    hero.moveSpeed = speed;
  }

  /** Pushes an actor out of every collider (trees, walls, houses) so it slides around them. */
  private pushOut(a: Actor, radius: number) {
    for (const c of this.village.colliders) {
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
    this.pushOut(hero, HERO_RADIUS);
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
      const walking = a.walk !== null || (a.id === 'hero' && this.controlling && Math.hypot(this.moveX, this.moveY) > 0.05);
      const speed = a.walk ? a.walk.speed : a.moveSpeed;
      if (a.turnTimer > 0 && a.turnDir) {
        a.turnTimer -= dt;
        const len = Math.hypot(a.turnDir[0], a.turnDir[1]) || 1;
        // isMoving with speed 0 turns the body toward the direction while keeping the idle pose
        a.ch.update(dt, a.x, a.z, 0, walking ? speed : 0, true, false, a.turnDir[0] / len, a.turnDir[1] / len, false);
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
        this.orbitLook.set(hero.x, 1.35 + hero.ground, hero.z);
        this.orbitPos.set(
          hero.x + Math.sin(this.yaw) * cp * CAM_DIST,
          hero.ground + Math.max(0.5, 1.35 + Math.sin(this.pitch) * CAM_DIST),
          hero.z + Math.cos(this.yaw) * cp * CAM_DIST
        );
        this.blend = Math.min(1, this.blend + dt / 0.8);
        const k = this.blend * this.blend * (3 - 2 * this.blend);
        this.tmpPos.lerp(this.orbitPos, k);
        this.tmpLook.lerp(this.orbitLook, k);
      }
    }
    this.keepCameraOutOfWalls(this.tmpPos, this.tmpLook);
    this.camPos.copy(this.tmpPos);
    this.camLook.copy(this.tmpLook);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (this.marker.visible) this.marker.position.y = this.markerBase + Math.sin(this.time * 2.4) * 0.3;
  }
}
