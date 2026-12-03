/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PlayerCharacter } from '../game/PlayerCharacter';
import type { Body } from './Mobs';
import humansUrl from '../assets/models/character/character_animated_pack/character_animated.glb?url';

/**
 * A realistic rigged human ("Jack", src/assets/models/character/character_animated_pack/character_animated.glb: 9 skinned meshes,
 * 31 bones, 12 baked animation clips) that drives exactly like the blocky PlayerCharacter (the `Body` interface), so the story can
 * use it for any actor. Used where an actor says `kind: 'human_3d'` (the City Courier hero, see episodeCityFree.ts).
 *
 * Animation: one THREE.AnimationMixer per actor plays the clips of the pack (Idle, Walk, Run, Jump, Crouch_Idle, Sit,
 * Attack_Punch_Combo, Attack_Kick, Attack_Heavy_Swing, Hit_React, Death, Wave). The base clip (Idle / Walk / Run / Crouch_Idle) follows the
 * movement every frame and crossfades; one-shot clips (attack, wave, jump, hit) play over it and blend back. While the glTF is still
 * loading (or if it cannot load) a blocky PlayerCharacter stands in, so the actor is never missing.
 */

export type HumanClip =
  | 'Idle' | 'Walk' | 'Run' | 'Jump' | 'Crouch_Idle' | 'Sit' | 'Attack_Punch_Combo' | 'Attack_Kick' | 'Attack_Heavy_Swing'
  | 'Hit_React' | 'Death' | 'Wave'
  // locomotion clips designed in Prisma 3D and retargeted onto Jack (in place, one gait cycle each); optional in the file
  | 'Stroll' | 'Walk_Natural' | 'Jog' | 'Run_InPlace' | 'Sprint';

/** Colours multiplied into the clothes / hair textures, so one model can play many different people. Skin and eyes never change. */
export interface HumanLook {
  /** Shirt and jacket. */
  top?: number;
  /** Trousers. */
  bottom?: number;
  hair?: number;
}

export interface HumanOptions {
  look?: HumanLook;
  /** Show the blocky stand-in while the glTF loads (default true). Crowd NPCs pass false, so no blocky figure is ever seen. */
  standIn?: boolean;
}

/** The human body: a `Body` plus direct access to the animation clips. */
export interface HumanBody extends Body {
  /** Name of the clip playing now (a one-shot if one is active, else the base clip); '' until the glTF has loaded. */
  readonly clip: string;
  /** Plays a clip once over the base animation (Death stays on its last frame until `revive`). */
  play(name: HumanClip): void;
  /** Gets up after Death. */
  revive(): void;
}

const FADE = 0.2; // crossfade between base clips (seconds)
const FADE_ONCE = 0.1; // blend into / out of a one-shot clip
const WALK_SPEED = 1.5; // m/s the Walk clip's feet match
const RUN_SPEED = 4.5; // m/s the Run clip's feet match
/** Ground speed (m/s) each locomotion clip was authored for, slowest first: the clip closest to the real speed is played. */
const LOCOMOTION: { clip: HumanClip; speed: number }[] = [
  { clip: 'Stroll', speed: 0.7 },
  { clip: 'Walk', speed: WALK_SPEED },
  { clip: 'Jog', speed: 2.4 },
  { clip: 'Run', speed: RUN_SPEED },
];
const SPRINT_SPEED = 5.5; // the Sprint clip (sprinting falls back to Run when the file has no Sprint)
const EMOTES: HumanClip[] = ['Wave', 'Jump']; // emote 0 = wave, 1 = a cheer hop
const JUMP_RISE = 0.22; // metres above the ground that count as a jump (the kerb is 0.14)
const ATTACK_SCALE: Partial<Record<HumanClip, number>> = { Attack_Punch_Combo: 1.6, Attack_Kick: 1.5, Attack_Heavy_Swing: 1.5 };

/** Which texture-tinted mesh follows which `HumanLook` colour. */
const LOOK_PARTS: Record<string, keyof HumanLook> = { Shirt: 'top', Jacket: 'top', Trousers: 'bottom', Hair: 'hair' };

/** GLTFLoader renames the meshes "Shirt_1", "Eyes_1" ... (the file has the same names twice): drop that suffix. */
const baseName = (n: string) => n.replace(/_\d+$/, '');
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------- shared template (loaded once, cloned per actor)

let templatePromise: Promise<THREE.Object3D | null> | null = null;
let template: THREE.Object3D | null = null;
let templateClips: THREE.AnimationClip[] = [];
let live = 0;

/** Matte, alpha-tested materials (the file ships mirror-shiny, opaque ones) and no frustum culling (the bounds are those of the rest pose). */
function prepare(scene: THREE.Object3D) {
  scene.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats as THREE.MeshStandardMaterial[]) {
      m.roughness = 0.85;
      m.metalness = 0;
      if (m.map && baseName(mesh.name) !== 'Eyes') m.alphaTest = 0.5; // texture atlas padding is transparent
      m.needsUpdate = true;
    }
  });
}

function loadTemplate(): Promise<THREE.Object3D | null> {
  if (!templatePromise) {
    if (typeof window === 'undefined') {
      templatePromise = Promise.resolve(null); // tests / no browser: the blocky stand-in stays
    } else {
      templatePromise = new GLTFLoader()
        .loadAsync(humansUrl)
        .then((g) => {
          prepare(g.scene);
          template = g.scene;
          templateClips = g.animations;
          return g.scene;
        })
        .catch((e) => {
          console.warn('character_animated.glb could not be loaded; using the blocky character', e);
          templatePromise = null; // try again next time
          return null;
        });
    }
  }
  return templatePromise;
}

/** Test / preload hook: hands over an already parsed glTF scene (and its clips) instead of fetching the file. */
export function provideHumanTemplate(scene: THREE.Object3D, clips: THREE.AnimationClip[] = []) {
  prepare(scene);
  template = scene;
  templateClips = clips;
  templatePromise = Promise.resolve(scene);
}

/** Frees the shared geometry / materials / textures once the last human is gone. */
function releaseTemplate() {
  if (live > 0 || !template) return;
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  template.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    geos.add(mesh.geometry);
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      mats.add(m);
      const map = (m as THREE.MeshStandardMaterial).map;
      if (map) texs.add(map);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  texs.forEach((t) => t.dispose());
  template = null;
  templateClips = [];
  templatePromise = null;
}

// ---------------------------------------------------------------- the actor

class HumanModel implements HumanBody {
  public readonly root = new THREE.Group();
  /** Held-item hook used by `hold` beats; belongs to the blocky stand-in, so it is never seen on the glTF human. */
  public readonly sword: THREE.Object3D;

  private readonly stand = new PlayerCharacter();
  private readonly look: HumanLook;
  private holder: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly ownMats: THREE.Material[] = [];
  private ready = false;
  private disposed = false;

  private yaw = 0;
  private targetYaw = 0;

  /** The looping clip that follows the movement (null while a one-shot clip plays). */
  private base: THREE.AnimationAction | null = null;
  private oneShot: THREE.AnimationAction | null = null;
  private oneShotKind: 'emote' | 'attack' | 'air' | 'hit' | 'death' | null = null;
  private dead = false;
  private defending = false;
  private hasWeapon = false;
  private emoteIndex = -1;
  private punchNext = true;

  // jump detection: the director lifts `root.position.y` for jumps and kerbs, so we watch it
  private ground = 0;
  private prevLift = 0;
  private still = 0;
  private airborne = false;

  constructor(opts: HumanOptions = {}) {
    this.look = opts.look ?? {};
    this.sword = this.stand.sword;
    this.root.name = 'HumanModel';
    this.root.add(this.stand.root);
    if (opts.standIn === false) this.stand.root.visible = false;
    void loadTemplate().then((t) => {
      if (t && !this.disposed) this.attach(t);
    });
  }

  private attach(tpl: THREE.Object3D) {
    const holder = cloneSkinned(tpl);
    holder.position.y = 0.012; // the soles of the shoes sit a hair below y = 0
    const hip = holder.getObjectByName('hip') as THREE.Bone | undefined;
    if (!hip || !(hip as THREE.Bone).isBone) return; // not the expected rig: keep the stand-in
    this.applyLook(holder);
    this.holder = holder;
    this.root.add(holder);
    this.stand.root.visible = false;
    const mixer = new THREE.AnimationMixer(holder);
    mixer.addEventListener('finished', ((e: { action: THREE.AnimationAction }) => {
      if (e.action === this.oneShot && this.oneShotKind !== 'death') this.endOneShot();
    }) as never);
    for (const c of templateClips) this.actions.set(c.name, mixer.clipAction(c));
    this.mixer = mixer;
    live++;
    this.ready = true;
    this.mixer.update(0);
  }

  /** Gives this actor its own copies of the clothes / hair materials, tinted with the look colours. */
  private applyLook(holder: THREE.Object3D) {
    holder.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const part = LOOK_PARTS[baseName(mesh.name)];
      const color = part ? this.look[part] : undefined;
      if (color === undefined) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const own = mats.map((m) => {
        const c = (m as THREE.MeshStandardMaterial).clone();
        c.color.set(color);
        this.ownMats.push(c);
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? own : own[0];
    });
  }

  // ---------------------------------------------------------------- Body API

  public get clip(): string {
    const a = this.oneShot ?? this.base;
    return a ? a.getClip().name : '';
  }

  public setFacing(yaw: number) {
    this.yaw = this.targetYaw = yaw;
    this.root.rotation.y = yaw;
  }

  public setWeapon(w: { texture: THREE.Texture; size: number; grip: number } | null) {
    this.hasWeapon = w !== null; // a weapon in hand: attacks use the two-handed swing
    if (!this.ready) this.stand.setWeapon(w);
  }

  public triggerAttack() {
    this.stand.triggerAttack();
    if (!this.ready || this.dead || this.oneShotKind === 'attack') return;
    const name: HumanClip = this.hasWeapon ? 'Attack_Heavy_Swing' : this.punchNext ? 'Attack_Punch_Combo' : 'Attack_Kick';
    if (!this.hasWeapon) this.punchNext = !this.punchNext;
    this.playOnce(name, 'attack');
  }

  public setDefending(b: boolean) {
    this.defending = b;
    this.stand.setDefending(b);
  }

  public triggerEmote(i?: number) {
    this.emoteIndex = i !== undefined ? ((i % EMOTES.length) + EMOTES.length) % EMOTES.length : (this.emoteIndex + 1) % EMOTES.length;
    this.stand.triggerEmote(this.emoteIndex);
    if (!this.ready || this.dead || this.oneShotKind === 'attack') return;
    this.playOnce(EMOTES[this.emoteIndex], 'emote');
  }

  public play(name: HumanClip) {
    if (!this.ready) return;
    if (name === 'Death') {
      this.dead = true;
      this.playOnce('Death', 'death');
    } else {
      this.playOnce(name, name === 'Hit_React' ? 'hit' : 'emote');
    }
  }

  public revive() {
    if (!this.dead) return;
    this.dead = false;
    this.endOneShot();
  }

  public update(
    delta: number, x: number, z: number, _cameraYaw: number, speed: number, isMoving: boolean,
    isSprinting: boolean, dirX: number, dirZ: number, _isFirstPerson: boolean
  ) {
    const lift = this.root.position.y; // the director's jump / kerb height from the last frame
    this.root.position.set(x, 0, z);
    if (isMoving && (Math.abs(dirX) > 0.01 || Math.abs(dirZ) > 0.01)) this.targetYaw = Math.atan2(dirX, dirZ);
    let d = this.targetYaw - this.yaw;
    while (d < -Math.PI) d += Math.PI * 2;
    while (d > Math.PI) d -= Math.PI * 2;
    this.yaw += d * Math.min(1, delta * 12);
    this.root.rotation.y = this.yaw;

    const walking = isMoving && speed > 0.1;
    if (!this.ready || !this.mixer) {
      // blocky stand-in: it only animates its limbs; this wrapper does the placing and turning
      this.stand.update(delta, 0, 0, 0, speed, isMoving, isSprinting, dirX, dirZ, false);
      this.stand.root.position.set(0, 0, 0);
      this.stand.root.rotation.y = 0;
      return;
    }

    if (!this.dead) {
      this.trackAir(lift, delta);
      if (this.oneShotKind === 'emote' && walking) this.endOneShot(); // walking away cancels a wave
      if (!this.oneShot) this.pickBase(walking, speed, isSprinting);
    }
    this.mixer.update(delta);
  }

  public dispose() {
    this.disposed = true;
    this.stand.dispose();
    if (this.mixer && this.holder) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.holder);
    }
    this.mixer = null;
    this.actions.clear();
    this.base = this.oneShot = null;
    if (this.holder) {
      this.root.remove(this.holder);
      this.holder = null;
      live = Math.max(0, live - 1);
      releaseTemplate();
    }
    this.ownMats.forEach((m) => m.dispose());
    this.ownMats.length = 0;
    this.ready = false;
  }

  // ---------------------------------------------------------------- animation control

  /** Chooses Idle / Stroll / Walk / Jog / Run / Sprint / Crouch_Idle from the movement and crossfades to it. */
  private pickBase(walking: boolean, speed: number, sprinting: boolean) {
    let name: HumanClip;
    let scale = 1;
    if (this.defending) {
      name = 'Crouch_Idle';
    } else if (!walking) {
      name = 'Idle';
    } else if (sprinting) {
      const fast = this.actions.has('Sprint');
      name = fast ? 'Sprint' : 'Run';
      scale = clamp(speed / (fast ? SPRINT_SPEED : RUN_SPEED), 0.7, 1.5);
    } else {
      // the authored speed closest to the real one (log scale), playback speed matched so the feet do not slide
      let nat = WALK_SPEED;
      name = 'Walk';
      let best = Infinity;
      for (const l of LOCOMOTION) {
        if (!this.actions.has(l.clip)) continue;
        const d = Math.abs(Math.log(Math.max(speed, 0.05) / l.speed));
        if (d < best) {
          best = d;
          name = l.clip;
          nat = l.speed;
        }
      }
      scale = clamp(speed / nat, 0.6, 1.6);
    }
    const next = this.actions.get(name);
    if (!next) return;
    if (this.base !== next) {
      next.reset().setEffectiveWeight(1).fadeIn(FADE).play();
      if (this.base) this.base.fadeOut(FADE);
      this.base = next;
    }
    next.setEffectiveTimeScale(scale);
  }

  private playOnce(name: HumanClip, kind: 'emote' | 'attack' | 'air' | 'hit' | 'death') {
    const a = this.actions.get(name);
    if (!a) return;
    if (this.oneShot && this.oneShot !== a) this.oneShot.fadeOut(FADE_ONCE);
    a.reset();
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.setEffectiveTimeScale(ATTACK_SCALE[name] ?? 1);
    a.setEffectiveWeight(1);
    a.fadeIn(FADE_ONCE).play();
    if (this.base) {
      this.base.fadeOut(FADE_ONCE);
      this.base = null;
    }
    this.oneShot = a;
    this.oneShotKind = kind;
  }

  private endOneShot() {
    if (this.oneShot) this.oneShot.fadeOut(FADE);
    this.oneShot = null;
    this.oneShotKind = null; // the base clip is chosen again on the next update
  }

  /**
   * Starts the Jump clip when the director lifts the actor off the ground (a jump), but not for a kerb step or a house door step.
   *
   * `root.userData.air`: the City director (CityDirector.update) writes there how high the actor is ABOVE THE GROUND UNDER HIM (a jump, a desk
   * top). A kerb (0.14 m) or a door step (0.40 m) raises `root.position.y` too, but he is only walking up it, so it must not play Jump
   * (the door step is higher than JUMP_RISE). When `air` is a number it is used instead of the raw `root.position.y`; actors the director
   * does not set it for (the pedestrians, the tests) keep the old behaviour.
   */
  private trackAir(rawLift: number, delta: number) {
    const air = this.root.userData.air as number | undefined;
    const lift = typeof air === 'number' ? air : rawLift;
    const dy = Math.abs(lift - this.prevLift);
    this.prevLift = lift;
    if (!this.airborne) {
      if (lift - this.ground > JUMP_RISE) {
        this.airborne = true;
        this.still = 0;
        if (this.oneShotKind !== 'attack') this.playOnce('Jump', 'air');
      } else if (dy < 0.01) {
        this.ground = lift; // not moving vertically: this is the ground (road 0, kerb 0.14, a desk top ...)
      }
    } else {
      this.still = dy < 0.004 ? this.still + delta : 0;
      if (this.still > 0.12 || lift - this.ground < 0.08) {
        this.airborne = false; // landed (on the ground or on something)
        this.ground = lift;
      }
    }
  }
}

/** A realistic animated human (blocky stand-in until the glTF has loaded). `look` tints clothes and hair so every clone is a different person. */
export function createHumanModel(opts: HumanOptions = {}): HumanBody {
  return new HumanModel(opts);
}
