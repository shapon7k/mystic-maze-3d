/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PlayerCharacter } from '../game/PlayerCharacter';
import type { Body } from './Mobs';
import humansUrl from '../../Docs/humans.gltf?url';

/**
 * A realistic rigged human ("Jack", Docs/humans.gltf: 9 skinned meshes, 31 bones, no baked animation) that drives
 * exactly like the blocky PlayerCharacter (the `Body` interface), so the story can use it for any actor.
 * Used only where an actor says `kind: 'human_3d'` (the City Courier hero, see episodeCity.ts); every other map keeps the blocky skins.
 *
 * The file is an A-pose with Blender-style bone axes, so poses are written in CHARACTER space (x = his left, y up,
 * z = forward) as rotations relative to the parent bone, and converted to each bone's local quaternion every frame.
 * While the glTF is still loading (or if it cannot load) a blocky PlayerCharacter stands in, so the actor is never missing.
 */

const EMOTE_DURATION = 2.4;
const EMOTE_COUNT = 3; // 0 = wave, 1 = cheer, 2 = dance
const ATTACK_DURATION = 0.42;
/**
 * The file's rest pose is an A-pose: the arms already point ~57 deg below horizontal. This extra drop (radians) makes them
 * hang almost straight down, a little away from the body. Raising an arm overhead is about -2.45 from the rest pose.
 */
const ARM_REST_DROP = 0.3;
const ARM_UP = -2.45;

const mix = (a: number, b: number, w: number) => a + (b - a) * w;
const AX = new THREE.Vector3(1, 0, 0);
const AY = new THREE.Vector3(0, 1, 0);
const AZ = new THREE.Vector3(0, 0, 1);

// ---------------------------------------------------------------- shared template (loaded once, cloned per actor)

let templatePromise: Promise<THREE.Object3D | null> | null = null;
let template: THREE.Object3D | null = null;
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
      if (m.map && mesh.name !== 'Eyes') m.alphaTest = 0.5; // texture atlas padding is transparent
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
          return g.scene;
        })
        .catch((e) => {
          console.warn('humans.gltf could not be loaded; using the blocky character', e);
          templatePromise = null; // try again next time
          return null;
        });
    }
  }
  return templatePromise;
}

/** Test / preload hook: hands over an already parsed glTF scene instead of fetching the file. */
export function provideHumanTemplate(scene: THREE.Object3D) {
  prepare(scene);
  template = scene;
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
  templatePromise = null;
}

// ---------------------------------------------------------------- rig

type Role = 'hip' | 'waist' | 'chest' | 'head' | 'lThigh' | 'rThigh' | 'lCalf' | 'rCalf' | 'lFoot' | 'rFoot' | 'lArm' | 'rArm' | 'lFore' | 'rFore' | 'other';

const ROLE_OF: Record<string, Role> = {
  hip: 'hip',
  waist: 'waist',
  chest: 'chest',
  head: 'head',
  leftThigh: 'lThigh',
  rightThigh: 'rThigh',
  leftCalf: 'lCalf',
  rightCalf: 'rCalf',
  leftFoot: 'lFoot',
  rightFoot: 'rFoot',
  leftUpperArm: 'lArm',
  rightUpperArm: 'rArm',
  leftForearm: 'lFore',
  rightForearm: 'rFore',
};

interface Rec {
  bone: THREE.Bone;
  role: Role;
  parent: Rec | null;
  /** Rest orientation in model space. */
  rest: THREE.Quaternion;
  /** Animated orientation in model space (this frame). */
  world: THREE.Quaternion;
  /** Accumulated character-space rotation from the root down to this bone (this frame). */
  acc: THREE.Quaternion;
  restY: number;
}

/** Pose parameters. Angles in radians; swings are positive FORWARD, knee/elbow flex positive bends the joint. */
interface Pose {
  lSwing: number; rSwing: number;
  lKnee: number; rKnee: number;
  lArm: number; rArm: number;
  lElbow: number; rElbow: number;
  /** Extra arm drop from the file's A-pose (ARM_REST_DROP = hanging at the side); ARM_UP raises it overhead. */
  lDrop: number; rDrop: number;
  /** Forearm side-to-side sway (waving). */
  lWave: number; rWave: number;
  lean: number;
  hipYaw: number;
  hipY: number;
  spineYaw: number;
  headTilt: number;
}

const newPose = (): Pose => ({
  lSwing: 0, rSwing: 0, lKnee: 0, rKnee: 0, lArm: 0, rArm: 0, lElbow: 0.12, rElbow: 0.12,
  lDrop: ARM_REST_DROP, rDrop: ARM_REST_DROP, lWave: 0, rWave: 0, lean: 0, hipYaw: 0, hipY: 0, spineYaw: 0, headTilt: 0,
});
const POSE_KEYS = Object.keys(newPose()) as (keyof Pose)[];

class HumanModel implements Body {
  public readonly root = new THREE.Group();
  /** Held-item hook used by `hold` beats; belongs to the blocky stand-in, so it is never seen on the glTF human. */
  public readonly sword: THREE.Object3D;

  private readonly stand = new PlayerCharacter();
  private holder: THREE.Object3D | null = null;
  private recs: Rec[] = [];
  private ready = false;
  private disposed = false;

  private yaw = 0;
  private targetYaw = 0;
  private walkPhase = 0;
  private attackT = -1;
  private emoteT = -1;
  private emoteIndex = -1;
  private defending = false;
  private defendBlend = 0;

  private readonly cur = newPose();
  private readonly tgt = newPose();
  private readonly out = newPose();
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly rel = new THREE.Quaternion();
  /** Orientation of the hip's parent (model space): the frame the hip is posed in. */
  private rootFrame = new THREE.Quaternion();

  constructor() {
    this.sword = this.stand.sword;
    this.root.name = 'HumanModel';
    this.root.add(this.stand.root);
    void loadTemplate().then((t) => {
      if (t && !this.disposed) this.attach(t);
    });
  }

  private attach(tpl: THREE.Object3D) {
    const holder = cloneSkinned(tpl);
    holder.position.y = 0.012; // the soles of the shoes sit a hair below y = 0
    const hip = holder.getObjectByName('hip') as THREE.Bone | undefined;
    if (!hip || !(hip as THREE.Bone).isBone) return; // not the expected rig: keep the stand-in
    holder.updateMatrixWorld(true);
    const rootQ = new THREE.Quaternion();
    if (hip.parent) hip.parent.getWorldQuaternion(rootQ);
    const add = (bone: THREE.Bone, parent: Rec | null) => {
      const rec: Rec = {
        bone,
        role: ROLE_OF[bone.name] ?? 'other',
        parent,
        rest: bone.getWorldQuaternion(new THREE.Quaternion()),
        world: new THREE.Quaternion(),
        acc: new THREE.Quaternion(),
        restY: bone.position.y,
      };
      this.recs.push(rec);
      bone.children.forEach((c) => {
        if ((c as THREE.Bone).isBone) add(c as THREE.Bone, rec);
      });
    };
    add(hip, null);
    this.rootFrame = rootQ;
    this.holder = holder;
    this.root.add(holder);
    this.stand.root.visible = false;
    live++;
    this.ready = true;
    this.pose();
  }

  // ---------------------------------------------------------------- Body API

  public setFacing(yaw: number) {
    this.yaw = this.targetYaw = yaw;
    this.root.rotation.y = yaw;
  }

  public setWeapon(w: { texture: THREE.Texture; size: number; grip: number } | null) {
    if (!this.ready) this.stand.setWeapon(w);
  }

  public triggerAttack() {
    if (this.attackT < 0) this.attackT = 0;
    this.stand.triggerAttack();
  }

  public setDefending(b: boolean) {
    this.defending = b;
    this.stand.setDefending(b);
  }

  public triggerEmote(i?: number) {
    this.emoteIndex = i !== undefined ? ((i % EMOTE_COUNT) + EMOTE_COUNT) % EMOTE_COUNT : (this.emoteIndex + 1) % EMOTE_COUNT;
    this.emoteT = 0;
    this.stand.triggerEmote(this.emoteIndex);
  }

  public update(
    delta: number, x: number, z: number, _cameraYaw: number, speed: number, isMoving: boolean,
    isSprinting: boolean, dirX: number, dirZ: number, _isFirstPerson: boolean
  ) {
    this.root.position.set(x, 0, z);
    if (isMoving && (Math.abs(dirX) > 0.01 || Math.abs(dirZ) > 0.01)) this.targetYaw = Math.atan2(dirX, dirZ);
    let d = this.targetYaw - this.yaw;
    while (d < -Math.PI) d += Math.PI * 2;
    while (d > Math.PI) d -= Math.PI * 2;
    this.yaw += d * Math.min(1, delta * 12);
    this.root.rotation.y = this.yaw;

    const walking = isMoving && speed > 0.1;
    if (!this.ready) {
      // blocky stand-in: it only animates its limbs; this wrapper does the placing and turning
      this.stand.update(delta, 0, 0, 0, speed, isMoving, isSprinting, dirX, dirZ, false);
      this.stand.root.position.set(0, 0, 0);
      this.stand.root.rotation.y = 0;
      return;
    }

    // ---- base pose: walk / sprint / idle
    const t = this.tgt;
    Object.assign(t, newPose());
    if (walking) {
      this.walkPhase += delta * (isSprinting ? 11 : 8);
      const s = Math.sin(this.walkPhase);
      const sw = isSprinting ? 0.8 : 0.55;
      const aw = isSprinting ? 0.85 : 0.5;
      t.lSwing = s * sw;
      t.rSwing = -s * sw;
      t.lKnee = Math.max(0, -s) * (isSprinting ? 1.2 : 0.75);
      t.rKnee = Math.max(0, s) * (isSprinting ? 1.2 : 0.75);
      t.lArm = -s * aw;
      t.rArm = s * aw;
      t.lElbow = 0.2 + Math.max(0, t.lArm) * (isSprinting ? 1.3 : 0.9);
      t.rElbow = 0.2 + Math.max(0, t.rArm) * (isSprinting ? 1.3 : 0.9);
      t.lean = isSprinting ? 0.2 : 0.06;
      t.hipYaw = s * 0.07;
      t.hipY = -Math.abs(s) * (isSprinting ? 0.05 : 0.03);
      t.spineYaw = -s * 0.08;
    } else {
      const breath = Math.sin(performance.now() * 0.002) * 0.012;
      t.lean = breath;
      t.lArm = t.rArm = 0.04;
    }
    const k = Math.min(1, delta * 16);
    for (const key of POSE_KEYS) this.cur[key] = mix(this.cur[key], t[key], delta > 0 ? k : 1);
    Object.assign(this.out, this.cur);
    this.applyActions(delta, walking);
    this.pose();
  }

  public dispose() {
    this.disposed = true;
    this.stand.dispose();
    if (this.holder) {
      this.root.remove(this.holder);
      this.holder = null;
      live = Math.max(0, live - 1);
      releaseTemplate();
    }
    this.recs = [];
    this.ready = false;
  }

  // ---------------------------------------------------------------- actions (defend / emote / attack overlay the base pose)

  private applyActions(delta: number, walking: boolean) {
    const o = this.out;
    this.defendBlend = THREE.MathUtils.damp(this.defendBlend, this.defending ? 1 : 0, 14, delta);
    const db = this.defendBlend;
    if (db > 0.001) {
      o.lArm = mix(o.lArm, 1.15, db);
      o.rArm = mix(o.rArm, 1.15, db);
      o.lElbow = mix(o.lElbow, 1.55, db);
      o.rElbow = mix(o.rElbow, 1.55, db);
      o.lean += 0.12 * db;
    }

    let ew = 0;
    let t = 0;
    if (this.emoteT >= 0) {
      if (walking) {
        this.emoteT = -1;
      } else {
        this.emoteT += delta;
        t = this.emoteT;
        if (t >= EMOTE_DURATION) this.emoteT = -1;
        else ew = Math.min(1, t / 0.25, (EMOTE_DURATION - t) / 0.25);
      }
    }
    if (ew > 0) {
      if (this.emoteIndex === 0) {
        // wave: right arm overhead, forearm sways
        o.rDrop = mix(o.rDrop, ARM_UP, ew);
        o.rArm = mix(o.rArm, 0, ew);
        o.rElbow = mix(o.rElbow, 0.1, ew);
        o.rWave = Math.sin(t * 13) * 0.5 * ew;
        o.headTilt = 0.1 * ew;
      } else if (this.emoteIndex === 1) {
        // cheer: both arms up, little hops
        o.lDrop = mix(o.lDrop, ARM_UP, ew);
        o.rDrop = mix(o.rDrop, ARM_UP, ew);
        o.lArm = mix(o.lArm, 0, ew);
        o.rArm = mix(o.rArm, 0, ew);
        o.lElbow = mix(o.lElbow, 0.1, ew);
        o.rElbow = mix(o.rElbow, 0.1, ew);
        o.hipY += Math.abs(Math.sin(t * 9)) * 0.1 * ew;
      } else {
        // dance: pumping arms, stepping legs, hip sway
        const s9 = Math.sin(t * 9);
        o.lArm = mix(o.lArm, 1.0 + s9 * 0.9, ew);
        o.rArm = mix(o.rArm, 1.0 - s9 * 0.9, ew);
        o.lElbow = mix(o.lElbow, 1.2, ew);
        o.rElbow = mix(o.rElbow, 1.2, ew);
        o.lSwing = mix(o.lSwing, s9 * 0.35, ew);
        o.rSwing = mix(o.rSwing, -s9 * 0.35, ew);
        o.hipY -= Math.abs(s9) * 0.04 * ew;
        o.spineYaw += Math.sin(t * 4.5) * 0.35 * ew;
        o.headTilt = Math.sin(t * 4.5) * 0.15 * ew;
      }
    }

    // attack: overhead chop with the right arm (applied last)
    if (this.attackT >= 0) {
      this.attackT += delta;
      const p = this.attackT / ATTACK_DURATION;
      if (p >= 1) {
        this.attackT = -1;
      } else {
        const aw = Math.min(1, Math.sin(p * Math.PI) * 4);
        let ang: number;
        let twist: number;
        if (p < 0.35) {
          const kk = p / 0.35; // wind-up: raise the arm up and forward
          ang = 2.4 * kk;
          twist = 0.25 * kk;
        } else {
          const kk = (p - 0.35) / 0.65; // slam down
          const e = 1 - (1 - kk) * (1 - kk);
          ang = 2.4 - 2.2 * e;
          twist = 0.25 - 0.6 * e;
        }
        o.rArm = mix(o.rArm, ang, aw);
        o.rElbow = mix(o.rElbow, 0.3, aw);
        o.spineYaw += twist * aw;
      }
    }
  }

  // ---------------------------------------------------------------- pose -> bones

  /** Writes the relative character-space rotation of one bone into `this.rel`. */
  private relFor(r: Rec) {
    const o = this.out;
    const rel = this.rel.identity();
    const q1 = this.q1;
    const q2 = this.q2;
    switch (r.role) {
      case 'hip':
        rel.setFromAxisAngle(AY, o.hipYaw);
        r.bone.position.y = r.restY + o.hipY;
        break;
      case 'waist':
        q1.setFromAxisAngle(AY, o.spineYaw * 0.5);
        q2.setFromAxisAngle(AX, o.lean * 0.5);
        rel.copy(q1).multiply(q2);
        break;
      case 'chest':
        q1.setFromAxisAngle(AY, o.spineYaw * 0.5);
        q2.setFromAxisAngle(AX, o.lean * 0.5);
        rel.copy(q1).multiply(q2);
        break;
      case 'head':
        rel.setFromAxisAngle(AZ, o.headTilt);
        break;
      case 'lThigh':
        rel.setFromAxisAngle(AX, -o.lSwing);
        break;
      case 'rThigh':
        rel.setFromAxisAngle(AX, -o.rSwing);
        break;
      case 'lCalf':
        rel.setFromAxisAngle(AX, o.lKnee);
        break;
      case 'rCalf':
        rel.setFromAxisAngle(AX, o.rKnee);
        break;
      case 'lFoot':
        rel.setFromAxisAngle(AX, (o.lSwing - o.lKnee) * 0.8);
        break;
      case 'rFoot':
        rel.setFromAxisAngle(AX, (o.rSwing - o.rKnee) * 0.8);
        break;
      case 'rArm': // his right arm is on the -x side: +Z lowers it
        q1.setFromAxisAngle(AX, -o.rArm);
        q2.setFromAxisAngle(AZ, o.rDrop);
        rel.copy(q1).multiply(q2);
        break;
      case 'lArm':
        q1.setFromAxisAngle(AX, -o.lArm);
        q2.setFromAxisAngle(AZ, -o.lDrop);
        rel.copy(q1).multiply(q2);
        break;
      case 'rFore':
        q1.setFromAxisAngle(AZ, o.rWave);
        q2.setFromAxisAngle(AX, -o.rElbow);
        rel.copy(q1).multiply(q2);
        break;
      case 'lFore':
        q1.setFromAxisAngle(AZ, -o.lWave);
        q2.setFromAxisAngle(AX, -o.lElbow);
        rel.copy(q1).multiply(q2);
        break;
      default:
        break;
    }
  }

  private pose() {
    for (const r of this.recs) {
      this.relFor(r);
      // accumulated character-space rotation, then the bone's new model-space orientation
      if (r.parent) r.acc.copy(this.rel).multiply(r.parent.acc);
      else r.acc.copy(this.rel);
      r.world.copy(r.acc).multiply(r.rest);
      const pw = r.parent ? r.parent.world : this.rootFrame;
      r.bone.quaternion.copy(this.q1.copy(pw).invert()).multiply(r.world);
    }
  }
}

/** A realistic human built from Docs/humans.gltf (blocky stand-in until it has loaded). */
export function createHumanModel(): Body {
  return new HumanModel();
}
