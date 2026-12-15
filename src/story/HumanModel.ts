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
import { buildClip, WALK_CLIP, RUN_CLIP } from './walkRunClips';
import { retargetClips } from './humanRetarget';
import { loadNpcClips, NPC_SPEED, type NpcClipName } from './npcAnimations';
import type { NpcMood } from './npcMind';

/**
 * A realistic rigged human ("Jack", src/assets/models/character/character_animated_pack/character_animated.glb: 9 skinned meshes,
 * 31 bones, 12 baked animation clips) that drives exactly like the blocky PlayerCharacter (the `Body` interface), so the story can
 * use it for any actor. Used where an actor says `kind: 'human_3d'` (the City Courier hero, see episodeCityFree.ts).
 *
 * Animation: one THREE.AnimationMixer per actor plays the clips of the pack (Idle, Walk, Run, Jump, Crouch_Idle, Sit,
 * Attack_Punch_Combo, Attack_Kick, Attack_Heavy_Swing, Hit_React, Death, Wave). The base clip (Idle / Walk / Run / Crouch_Idle) follows the
 * movement every frame and crossfades; one-shot clips (attack, wave, jump, hit) play over it and blend back. While the glTF is still
 * loading (or if it cannot load) a blocky PlayerCharacter stands in, so the actor is never missing.
 *
 * FEMALE: `model: 'female'` is "Lena" (a Prisma3D character with the same 31-bone rig), loaded from the repo's models folder
 * (src/assets/models/character/<any folder>/running.gltf, female.glb ... see FEMALE_FILES). She has no clips of her own, so she plays
 * the clips of Jack, retargeted (humanRetarget.ts). If her file is not in the repo (or fails to load) a female actor is simply the
 * male model, so nothing breaks.
 */

export type HumanClip =
  | 'Idle' | 'Walk' | 'Run' | 'Jump' | 'Crouch_Idle' | 'Sit' | 'Attack_Punch_Combo' | 'Attack_Kick' | 'Attack_Heavy_Swing'
  | 'Hit_React' | 'Death' | 'Wave'
  // locomotion clips designed in Prisma 3D and retargeted onto Jack (in place, one gait cycle each); optional in the file
  | 'Stroll' | 'Walk_Natural' | 'Jog' | 'Run_InPlace' | 'Sprint'
  // the NPC animations (npcAnimations.ts); available once npc_animations.glb has been added to the repo
  | NpcClipName;

/** Colours multiplied into the clothes / hair textures, so one model can play many different people. Skin and eyes never change. */
export interface HumanLook {
  /** Shirt and jacket. */
  top?: number;
  /** Trousers. */
  bottom?: number;
  hair?: number;
}

/** Which body: the male "Jack" (default), the female "Lena", or Lena in her beach outfit (a bikini; same rig, her own model file). */
export type HumanModelKind = 'male' | 'female' | 'bikini';

export interface HumanOptions {
  model?: HumanModelKind;
  look?: HumanLook;
  /** Show the blocky stand-in while the glTF loads (default true). Crowd NPCs pass false, so no blocky figure is ever seen. */
  standIn?: boolean;
}

/** The human body: a `Body` plus direct access to the animation clips. */
export interface HumanBody extends Body {
  /** Name of the clip playing now (a one-shot if one is active, else the base clip); '' until the glTF has loaded. */
  readonly clip: string;
  /** Plays a clip once over the base animation (Death stays on its last frame until `revive`). `seconds` cuts a long clip short. */
  play(name: HumanClip, seconds?: number): void;
  /**
   * How this person moves and stands (see npcMind.ts): 'happy' strolls cheerfully, 'panic' and 'flee' run in fear, 'wait' stands waiting,
   * 'defend' crouches. 'calm' (the default) is the normal Idle / Walk / Run. A mood whose clip is not loaded plays the normal clip.
   */
  setMood(mood: NpcMood): void;
  /** Gets up after Death. */
  revive(): void;
  /** Dresses this person in another look (colours of the top, bottom and hair; a part left out goes back to its own colour). */
  setLook(look: HumanLook): void;
}

const FADE = 0.2; // crossfade between base clips (seconds)
const FADE_ONCE = 0.1; // blend into / out of a one-shot clip
const WALK_SPEED = WALK_CLIP.speed; // m/s the Walk clip's feet match
const RUN_SPEED = RUN_CLIP.speed; // m/s the Run clip's feet match
/** Ground speed (m/s) each locomotion clip was authored for, slowest first: the clip closest to the real speed is played. */
const LOCOMOTION: { clip: HumanClip; speed: number }[] = [
  { clip: 'Walk', speed: WALK_SPEED },
  { clip: 'Run', speed: RUN_SPEED },
];
/** Old locomotion clips of the glb: not used any more, Walk and Run come from walkRunClips.ts. */
const OLD_CLIPS = new Set(['Walk', 'Run', 'Stroll', 'Walk_Natural', 'Jog', 'Run_InPlace', 'Sprint']);
const EMOTES: HumanClip[] = ['Wave', 'Jump']; // emote 0 = wave, 1 = a cheer hop
const JUMP_RISE = 0.22; // metres above the ground that count as a jump (the kerb is 0.14)
const ATTACK_SCALE: Partial<Record<HumanClip, number>> = { Attack_Punch_Combo: 1.6, Attack_Kick: 1.5, Attack_Heavy_Swing: 1.5 };

/** Which texture-tinted mesh follows which `HumanLook` colour. */
const LOOK_PARTS: Record<string, keyof HumanLook> = {
  Shirt: 'top', Jacket: 'top', Trousers: 'bottom', Hair: 'hair', // Jack
  Tshirt: 'top', Pants: 'bottom', Belt: 'bottom', Eyebrow: 'hair', Eyelash: 'hair', // Lena (her Hair mesh is also 'Hair')
};

/** GLTFLoader renames the meshes "Shirt_1", "Eyes_1" ... (the file has the same names twice): drop that suffix. */
const baseName = (n: string) => n.replace(/_\d+$/, '');
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------- shared templates (one per body, loaded once, cloned per actor)

/**
 * Where the female model is. Found by file NAME anywhere under src/assets/models/character/ (so any upload folder works): the file must be
 * called running.gltf / running.glb, female.gltf / female.glb or lena.gltf / lena.glb. Only these files are bundled; if none exists,
 * `FEMALE_URL` is undefined and female actors are male. The glb is preferred when both exist.
 */
const FEMALE_FILES = import.meta.glob('../assets/models/character/**/{running,female,lena}.{glb,gltf}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** Lena's beach outfit: file waiting_bikini.gltf/glb or bikini.gltf/glb anywhere under src/assets/models/character/. Missing: she is Lena in her normal clothes. */
const BIKINI_FILES = import.meta.glob('../assets/models/character/**/{waiting_bikini,bikini}.{glb,gltf}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const BIKINI_URL: string | undefined = Object.entries(BIKINI_FILES).sort(([a], [b]) => Number(b.endsWith('.glb')) - Number(a.endsWith('.glb')) || a.localeCompare(b))[0]?.[1];
const FEMALE_URL: string | undefined = Object.entries(FEMALE_FILES).sort(([a], [b]) => Number(b.endsWith('.glb')) - Number(a.endsWith('.glb')) || a.localeCompare(b))[0]?.[1];

/** A loaded body: the scene and its clips (the final list: for the female these are Jack's clips retargeted to her). */
interface Loaded {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}
interface Variant {
  promise: Promise<Loaded | null> | null;
  loaded: Loaded | null;
  live: number;
  /** Set by `preloadHumanModels`: a pinned body stays in memory even when no actor uses it, so it never has to be loaded again. */
  pinned?: boolean;
  /** The NPC clips as this body plays them (retargeted for the female); made once. */
  npc?: THREE.AnimationClip[];
}
const variants: Record<HumanModelKind, Variant> = {
  male: { promise: null, loaded: null, live: 0 },
  female: { promise: null, loaded: null, live: 0 },
  bikini: { promise: null, loaded: null, live: 0 },
};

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

/** Jack's clips as the actor uses them: the pack's clips without its old locomotion clips, plus the Walk and Run of walkRunClips.ts. */
const finalClips = (packClips: THREE.AnimationClip[]) => [...packClips.filter((c) => !OLD_CLIPS.has(c.name)), buildClip(WALK_CLIP), buildClip(RUN_CLIP)];

function loadMale(): Promise<Loaded | null> {
  const v = variants.male;
  if (!v.promise) {
    if (typeof window === 'undefined') {
      v.promise = Promise.resolve(null); // tests / no browser: the blocky stand-in stays
    } else {
      v.promise = new GLTFLoader()
        .loadAsync(humansUrl)
        .then((g) => {
          prepare(g.scene);
          v.loaded = { scene: g.scene, clips: finalClips(g.animations) };
          return v.loaded;
        })
        .catch((e) => {
          console.warn('character_animated.glb could not be loaded; using the blocky character', e);
          v.promise = null; // try again next time
          return null;
        });
    }
  }
  return v.promise;
}

/** The female needs the male's scene and clips (her clips are his, retargeted), so both are loaded. */
function loadFemale(kind: 'female' | 'bikini' = 'female'): Promise<Loaded | null> {
  const v = variants[kind];
  const url = kind === 'bikini' ? BIKINI_URL : FEMALE_URL;
  if (!v.promise) {
    if (typeof window === 'undefined' || !url) {
      v.promise = Promise.resolve(null);
    } else {
      v.promise = Promise.all([loadMale(), new GLTFLoader().loadAsync(url)])
        .then(([m, g]) => {
          if (!m) return null;
          prepare(g.scene);
          v.loaded = { scene: g.scene, clips: retargetClips(m.scene, g.scene, m.clips, ['Walk', 'Run']) };
          return v.loaded;
        })
        .catch((e) => {
          console.warn('The female model could not be loaded; using the male one', e);
          v.promise = null;
          return null;
        });
    }
  }
  return v.promise;
}

/** The NPC clips for a body: the male plays them as they are, the female (and her beach outfit) gets them retargeted onto her skeleton, once. */
function npcClipsFor(v: Variant, loaded: Loaded, npc: THREE.AnimationClip[]): THREE.AnimationClip[] {
  const male = variants.male.loaded;
  if (v === variants.male || !male || !npc.length) return npc;
  return (v.npc ??= retargetClips(male.scene, loaded.scene, npc));
}

/** The body asked for; a female that is not available is the male one. */
async function resolveBody(model: HumanModelKind): Promise<{ variant: Variant; loaded: Loaded } | null> {
  if (model === 'bikini') {
    const b = await loadFemale('bikini');
    if (b) return { variant: variants.bikini, loaded: b };
  }
  if (model === 'female' || model === 'bikini') {
    const f = await loadFemale('female');
    if (f) return { variant: variants.female, loaded: f };
  }
  const m = await loadMale();
  return m ? { variant: variants.male, loaded: m } : null;
}

/** Test / preload hook: hands over an already parsed glTF scene (and its clips) instead of fetching the file. Give the male first, then the female. */
export function provideHumanTemplate(scene: THREE.Object3D, clips: THREE.AnimationClip[] = [], model: HumanModelKind = 'male') {
  prepare(scene);
  const v = variants[model];
  if (model === 'male') {
    v.loaded = { scene, clips: finalClips(clips) };
  } else {
    const m = variants.male.loaded;
    v.loaded = { scene, clips: m ? retargetClips(m.scene, scene, m.clips, ['Walk', 'Run']) : [] };
  }
  v.promise = Promise.resolve(v.loaded);
}

/**
 * Loads and parses the bodies ahead of time (Jack and Lena by default), so the Lobby and the game find them ready and nobody waits for a
 * character. main.tsx calls it a moment after the first paint, while the menu is showing. The bodies it loads are pinned: they stay in memory
 * (a few seconds after the last actor is gone they are normally freed), so going Menu -> Lobby -> game -> Menu -> Lobby never loads them again.
 * Safe to call more than once (a body that is loaded or loading is not loaded twice) and it never rejects: a body that cannot be loaded is skipped.
 * Lena's beach outfit is a third big file and is only loaded when it is first chosen (pass 'bikini' to preload that too).
 */
export function preloadHumanModels(kinds: HumanModelKind[] = ['male', 'female']): Promise<void> {
  return Promise.all(
    kinds.map((k) =>
      resolveBody(k).then(
        (r) => {
          if (r) r.variant.pinned = true;
        },
        () => undefined
      )
    )
  ).then(() => undefined);
}

/**
 * Frees a body a few seconds after its last actor is gone: going from the Lobby into the game (or restarting a mission) reuses the loaded
 * model instead of loading and parsing the file again.
 */
function scheduleRelease(v: Variant) {
  const t = setTimeout(() => releaseVariant(v), 5000);
  (t as unknown as { unref?: () => void }).unref?.();
}

/** Frees the shared geometry / materials / textures of a body once the last actor that uses it is gone (a pinned, preloaded body is kept). */
function releaseVariant(v: Variant) {
  if (v.live > 0 || !v.loaded || v.pinned) return;
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  v.loaded.scene.traverse((o) => {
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
  v.loaded = null;
  v.promise = null;
  v.npc = undefined;
}

// ---------------------------------------------------------------- the actor

class HumanModel implements HumanBody {
  public readonly root = new THREE.Group();
  /** Held-item hook used by `hold` beats; belongs to the blocky stand-in, so it is never seen on the glTF human. */
  public readonly sword: THREE.Object3D;

  private readonly stand = new PlayerCharacter();
  private look: HumanLook;
  private readonly model: HumanModelKind;
  private variant: Variant | null = null;
  private holder: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly ownMats: THREE.Material[] = [];
  /** The meshes whose clothes are tinted: their own material copies and the colours they started with. */
  private readonly tinted = new Map<THREE.Mesh, { own: THREE.MeshStandardMaterial[]; base: THREE.Color[] }>();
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
  private mood: NpcMood = 'calm';
  /** Seconds left of a one-shot clip that was started with a time limit (null = it plays to the end). */
  private oneShotLeft: number | null = null;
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
    this.model = opts.model ?? 'male';
    this.sword = this.stand.sword;
    this.root.name = 'HumanModel';
    this.root.add(this.stand.root);
    if (opts.standIn === false) this.stand.root.visible = false;
    void Promise.all([resolveBody(this.model), loadNpcClips()]).then(([r, npc]) => {
      if (r && !this.disposed) this.attach(r.variant, r.loaded, npc);
    });
  }

  private attach(variant: Variant, loaded: Loaded, npc: THREE.AnimationClip[] = []) {
    const holder = cloneSkinned(loaded.scene);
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
    for (const c of [...loaded.clips, ...npcClipsFor(variant, loaded, npc)]) this.actions.set(c.name, mixer.clipAction(c));
    this.mixer = mixer;
    this.variant = variant;
    variant.live++;
    this.ready = true;
    // start Idle at full weight right away: a fade-in would blend from the file's own pose for 0.2 s (the female file is a stride, 10 m away)
    this.pickBase(false, 0, false, true);
    this.mixer.update(0);
  }

  /**
   * Gives this actor its own copies of the clothes / hair materials, tinted with the look colours. Can be called again with another look
   * (`setLook`): a part without a colour goes back to the colour its texture had.
   */
  private applyLook(holder: THREE.Object3D) {
    holder.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const part = LOOK_PARTS[baseName(mesh.name)];
      if (!part) return;
      const color = this.look[part];
      let t = this.tinted.get(mesh);
      if (!t) {
        if (color === undefined) return; // untinted so far and still untinted: keep sharing the model's material
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const base = mats.map((m) => (m as THREE.MeshStandardMaterial).color.clone());
        const own = mats.map((m) => (m as THREE.MeshStandardMaterial).clone());
        this.ownMats.push(...own);
        mesh.material = Array.isArray(mesh.material) ? own : own[0];
        t = { own, base };
        this.tinted.set(mesh, t);
      }
      t.own.forEach((m, i) => (color === undefined ? m.color.copy(t!.base[i]) : m.color.set(color)));
    });
  }

  /** Dresses this person in another look (the Lobby does this live; before the glTF has loaded it is used when it arrives). */
  public setLook(look: HumanLook) {
    this.look = look;
    if (this.holder) this.applyLook(this.holder);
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

  public setMood(mood: NpcMood) {
    this.mood = mood;
  }

  public play(name: HumanClip, seconds?: number) {
    if (!this.ready) return;
    if (name === 'Death') {
      this.dead = true;
      this.playOnce('Death', 'death');
    } else {
      this.playOnce(name, name === 'Hit_React' ? 'hit' : 'emote');
      if (this.oneShot && seconds !== undefined) this.oneShotLeft = seconds;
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
      if (this.oneShotLeft !== null) {
        this.oneShotLeft -= delta;
        if (this.oneShotLeft <= 0) this.endOneShot();
      }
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
    }
    if (this.variant) {
      this.variant.live = Math.max(0, this.variant.live - 1);
      scheduleRelease(this.variant);
      this.variant = null;
    }
    this.ownMats.forEach((m) => m.dispose());
    this.ownMats.length = 0;
    this.ready = false;
  }

  // ---------------------------------------------------------------- animation control

  /** Chooses Idle / Walk / Run / Crouch_Idle from the movement and crossfades to it. */
  private pickBase(walking: boolean, speed: number, sprinting: boolean, instant = false) {
    let name: HumanClip;
    let scale = 1;
    const npc = this.defending ? null : this.npcBase(walking, speed);
    if (npc) {
      name = npc.name;
      scale = npc.scale;
    } else if (this.defending) {
      name = 'Crouch_Idle';
    } else if (!walking) {
      name = 'Idle';
    } else if (sprinting) {
      name = 'Run';
      scale = clamp(speed / RUN_SPEED, 0.7, 1.5);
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
      scale = clamp(speed / nat, 0.5, 2);
    }
    const next = this.actions.get(name);
    if (!next) return;
    if (this.base !== next) {
      next.reset().setEffectiveWeight(1);
      if (!instant) next.fadeIn(FADE);
      next.play();
      if (this.base) this.base.fadeOut(FADE);
      this.base = next;
    }
    next.setEffectiveTimeScale(scale);
  }

  /** The NPC clip for the current mood, or null when the mood plays the normal Idle / Walk / Run (or that clip is not loaded). */
  private npcBase(walking: boolean, speed: number): { name: HumanClip; scale: number } | null {
    const m = this.mood;
    let pick: { name: NpcClipName; scale: number } | null = null;
    if (!walking && m === 'sit') return this.actions.has('Sit') ? { name: 'Sit', scale: 1 } : null;
    if (!walking) {
      if (m === 'wait') pick = { name: 'NPC_Waiting', scale: 1 };
      else if (m === 'panic' || m === 'defend') pick = { name: 'NPC_Defensive', scale: 1 };
    } else if (m === 'happy') {
      pick = { name: 'NPC_HappyWalk', scale: clamp(speed / NPC_SPEED.NPC_HappyWalk, 0.6, 2.2) };
    } else if (m === 'panic') {
      pick = { name: 'NPC_PanicRun', scale: clamp(speed / NPC_SPEED.NPC_PanicRun, 0.7, 1.6) };
    } else if (m === 'flee') {
      pick = { name: 'NPC_LookBackRun', scale: clamp(speed / NPC_SPEED.NPC_LookBackRun, 0.7, 1.5) };
    }
    return pick && this.actions.has(pick.name) ? pick : null;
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
    this.oneShotLeft = null;
  }

  private endOneShot() {
    if (this.oneShot) this.oneShot.fadeOut(FADE);
    this.oneShot = null;
    this.oneShotKind = null; // the base clip is chosen again on the next update
    this.oneShotLeft = null;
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
