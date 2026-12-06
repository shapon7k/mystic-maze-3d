/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { createHumanModel, type HumanBody, type HumanClip, type HumanLook, type HumanModelKind } from './HumanModel';
import { createVehicle, hasCarModel, preloadCarModels } from './CityModels';
import type { CarParts, CarStyle } from './CarModels';
import type { LobbyAnim } from './lobbyAnimations';

/**
 * The 3D part of the Lobby: a lit podium on which the chosen character stands (Idle animation, waves when picked) or the chosen car turns,
 * like the profile screen of a battle-royale game. The Lobby UI (components/Lobby.tsx) changes it live; the player drags to turn it and,
 * left alone, the character slowly turns back to face the camera while the car keeps turning like in a showroom.
 * It lives in its own scene, rendered by GameEngine while the game state is LOBBY.
 *
 * ANIMATIONS: `playAnimation(anim)` shows one of the animations of lobbyAnimations.ts on the character (the ANIM tab of the Lobby) and keeps
 * it going (a one-shot clip is repeated, a walk or run plays in place) until `stopAnimation()`.
 */

export type LobbyView = 'character' | 'car';

/** Camera and podium position for each view (the model stands left of the middle: the options panel is on the right). */
const VIEWS: Record<LobbyView, { cam: THREE.Vector3; look: THREE.Vector3; x: number }> = {
  character: { cam: new THREE.Vector3(0, 1.4, 5.6), look: new THREE.Vector3(0, 0.95, 0), x: -1.15 },
  car: { cam: new THREE.Vector3(0, 2.4, 12.5), look: new THREE.Vector3(0, 0.7, 0), x: -2.5 },
};

/** A pause (seconds) between two repeats of a one-shot animation that has finished. */
const REPEAT_PAUSE = 0.6;

/** The NPC mood hook of the human body (npcMind.ts); it only exists once the NPC animation patch has been applied. */
type MoodBody = HumanBody & { setMood?: (mood: string) => void };

export class LobbyStage {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  private readonly pivot = new THREE.Group(); // the turntable: the character or the car
  private readonly camLook = new THREE.Vector3();
  private readonly owned: { dispose(): void }[] = [];
  private hero: HumanBody | null = null;
  private heroModel: HumanModelKind | null = null;
  private car: CarParts | null = null;
  private carStyle: CarStyle | null = null;
  private carColor = 0;
  private carIsModel = false;
  private view: LobbyView = 'character';
  private spin = 0;
  private idle = 10; // seconds since the player last dragged
  private waveIn = -1;
  private time = 0;
  private disposed = false;
  /** The animation that is being shown (null = the character just stands there), when it last started and how long its clip has been over. */
  private anim: LobbyAnim | null = null;
  private animAt = 0;
  private animPause = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(32, aspect, 0.1, 80);
    this.scene.background = new THREE.Color(0x0b1226);
    this.scene.fog = new THREE.Fog(0x0b1226, 14, 34);

    const track = <T extends { dispose(): void }>(o: T) => {
      this.owned.push(o);
      return o;
    };
    // light: soft sky, a warm key light from the front left, a cold rim light from behind
    this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a1f33, 1.25));
    const key = new THREE.DirectionalLight(0xfff0d8, 2.4);
    key.position.set(-3, 5, 5);
    const rim = new THREE.DirectionalLight(0x6aa8ff, 1.8);
    rim.position.set(3, 3, -5);
    this.scene.add(key, rim);

    // the floor, the podium and its glowing rings
    const floor = new THREE.Mesh(track(new THREE.CircleGeometry(16, 48)), track(new THREE.MeshStandardMaterial({ color: 0x131a2e, roughness: 0.9 })));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.pivot.position.set(VIEWS.character.x, 0, 0);
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(1.25, 1.4, 0.16, 48)), track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.3 })));
    base.position.y = 0.08;
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.33, 0.025, 8, 64)), track(new THREE.MeshBasicMaterial({ color: 0x22d3ee })));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.17;
    const ring2 = new THREE.Mesh(track(new THREE.TorusGeometry(1.9, 0.015, 8, 64)), track(new THREE.MeshBasicMaterial({ color: 0xa855f7 })));
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.02;
    const stage = new THREE.Group(); // does not turn: only the model on it does
    stage.position.copy(this.pivot.position);
    stage.add(base, ring, ring2);
    this.stageGroup = stage;
    this.scene.add(stage, this.pivot);
    this.pivot.position.y = 0.16;

    this.camera.position.copy(VIEWS.character.cam);
    this.camLook.copy(VIEWS.character.look);
    this.camera.lookAt(this.camLook);
    void preloadCarModels(); // the glTF cars are shown as soon as they have arrived
  }

  private readonly stageGroup: THREE.Group;

  /** Who stands on the podium and how she / he is dressed. The same body is only re-dressed. */
  public setCharacter(model: HumanModelKind, look: HumanLook, wave = true) {
    if (this.heroModel === model && this.hero) {
      this.hero.setLook(look);
      return;
    }
    this.anim = null; // a new body starts without an animation
    if (this.hero) {
      this.pivot.remove(this.hero.root);
      this.hero.dispose();
    }
    this.hero = createHumanModel({ model, look, standIn: false }); // no blocky figure is ever seen on the podium
    this.heroModel = model;
    this.pivot.add(this.hero.root);
    this.hero.root.visible = this.view === 'character';
    if (wave) this.waveIn = 0.6;
  }

  public setLook(look: HumanLook) {
    this.hero?.setLook(look);
  }

  // ---------------------------------------------------------------- animations

  /**
   * Shows `anim` on the character and keeps it going until `stopAnimation()` or another animation. Returns false when it cannot be shown
   * (the character has not finished loading, or the animation is not in the game yet, like the NPC ones before npc_animations.glb is added).
   */
  public playAnimation(anim: LobbyAnim): boolean {
    const hero = this.hero as MoodBody | null;
    if (!hero) return false;
    this.stopAnimation();
    if (anim.mood && typeof hero.setMood !== 'function') return false; // the NPC mood code has not been added yet
    this.waveIn = -1; // no welcome wave on top of it
    if (anim.kind === 'once') {
      if (!anim.clip) return false;
      hero.play(anim.clip as HumanClip);
      if (hero.clip !== anim.clip && anim.fallback) {
        hero.play(anim.fallback as HumanClip); // the NPC clip is not loaded: show the character pack's own clip instead
        if (hero.clip === anim.fallback) {
          this.anim = { ...anim, clip: anim.fallback, fallback: undefined };
          this.animAt = this.time;
          this.animPause = 0;
          return true;
        }
      }
      if (hero.clip !== anim.clip) return false; // the clip is not loaded (an NPC clip before the file exists, or the body is still loading)
    } else if (anim.mood) {
      hero.setMood?.(anim.mood);
    }
    if (anim.kind === 'stand' && anim.crouch) hero.setDefending(true);
    this.anim = anim;
    this.animAt = this.time;
    this.animPause = 0;
    return true;
  }

  /** Back to just standing there. */
  public stopAnimation() {
    const hero = this.hero as MoodBody | null;
    this.anim = null;
    if (!hero) return;
    hero.setDefending(false);
    hero.setMood?.('calm');
    hero.revive(); // (after Death)
  }

  /** The animation that is playing now, or null. */
  public get animation(): LobbyAnim | null {
    return this.anim;
  }

  /** The people-in-place movement and the repeating of a one-shot clip, once per frame. */
  private animate(hero: HumanBody, delta: number) {
    const a = this.anim;
    let speed = 0;
    let moving = false;
    let dz = 0;
    if (a?.kind === 'move') {
      speed = a.speed ?? 1.4;
      moving = true;
      dz = 1; // toward the camera: the character faces the way it already faces, so it turns on the spot
    }
    hero.update(delta, 0, 0, 0, speed, moving, false, 0, dz, false);
    if (a?.kind !== 'once' || !a.clip) return;
    const since = this.time - this.animAt;
    let again = false;
    if (a.every !== undefined) {
      again = since >= a.every;
    } else if (hero.clip !== a.clip) {
      this.animPause += delta; // the clip is over: wait a moment, then play it again
      again = this.animPause >= REPEAT_PAUSE;
    } else {
      this.animPause = 0;
    }
    if (again) {
      hero.revive();
      hero.play(a.clip as HumanClip);
      this.animAt = this.time;
      this.animPause = 0;
    }
  }

  // ---------------------------------------------------------------- the car

  /** The car on the podium (the glTF model when it has loaded, else the blocky one; it is swapped in once it arrives). */
  public setCar(style: CarStyle, color: number) {
    if (this.car && this.carStyle === style && this.carColor === color) return;
    this.carStyle = style;
    this.carColor = color;
    this.buildCar();
  }

  private buildCar() {
    if (this.car) {
      this.pivot.remove(this.car.group);
      this.car.geometries.forEach((g) => g.dispose());
      this.car.materials.forEach((m) => m.dispose());
    }
    const parts = createVehicle(this.carColor, this.carStyle!);
    this.car = parts;
    this.carIsModel = hasCarModel(this.carStyle!);
    parts.group.visible = this.view === 'car';
    parts.group.position.y = 0.04;
    this.pivot.add(parts.group);
  }

  public get currentView(): LobbyView {
    return this.view;
  }

  /** 'character' shows the person on the podium, 'car' the car (the camera moves back). */
  public setView(view: LobbyView) {
    this.view = view;
    if (this.hero) this.hero.root.visible = view === 'character';
    if (this.car) this.car.group.visible = view === 'car';
    this.stageGroup.scale.setScalar(view === 'car' ? 1.5 : 1);
    if (view === 'car') this.spin = 0.6; // a three-quarter view
  }

  /** The player drags: `dx` pixels turn the model. */
  public drag(dx: number) {
    this.spin += dx * 0.012;
    this.idle = 0;
  }

  public resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public update(delta: number) {
    if (this.disposed) return;
    this.time += delta;
    this.idle += delta;
    if (this.view === 'car') {
      if (this.idle > 1.5) this.spin += delta * 0.5; // the showroom turntable
      if (!this.carIsModel && this.car && this.carStyle && hasCarModel(this.carStyle)) this.buildCar(); // the glTF car has arrived
    } else if (this.idle > 2) {
      // the character slowly turns back to face the camera (by the shortest way)
      const k = Math.PI * 2;
      const back = Math.round(this.spin / k) * k;
      this.spin += (back - this.spin) * Math.min(1, delta * 2);
    }
    this.pivot.rotation.y = this.spin;
    // the camera and the podium glide to the view
    const v = VIEWS[this.view];
    const k = Math.min(1, delta * 5);
    this.camera.position.lerp(v.cam, k);
    this.camLook.lerp(v.look, k);
    this.camera.lookAt(this.camLook);
    this.pivot.position.x += (v.x - this.pivot.position.x) * k;
    this.stageGroup.position.x = this.pivot.position.x;
    if (this.hero) {
      this.animate(this.hero, delta);
      if (this.waveIn >= 0 && (this.waveIn -= delta) < 0) {
        this.hero.triggerEmote(0); // a wave when she / he has been chosen
        this.waveIn = -1;
      }
    }
  }

  public render(renderer: THREE.WebGLRenderer) {
    renderer.render(this.scene, this.camera);
  }

  public dispose() {
    this.disposed = true;
    if (this.hero) this.hero.dispose();
    if (this.car) {
      this.car.geometries.forEach((g) => g.dispose());
      this.car.materials.forEach((m) => m.dispose());
    }
    this.owned.forEach((o) => o.dispose());
    this.hero = null;
    this.car = null;
  }
}
