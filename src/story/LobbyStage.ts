/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { createHumanModel, type HumanBody, type HumanLook, type HumanModelKind } from './HumanModel';
import { createVehicle, hasCarModel, preloadCarModels } from './CityModels';
import type { CarParts, CarStyle } from './CarModels';
import type { LobbyAnim } from './lobbyAnimations';

/**
 * The 3D part of the Lobby: a lit podium on which the chosen character stands (Idle animation, waves when picked) or the chosen car turns,
 * like the profile screen of a battle-royale game. The Lobby UI (components/Lobby.tsx) changes it live; the player drags to turn it and,
 * left alone, the character slowly turns back to face the camera while the car keeps turning like in a showroom.
 * The ANIM tab shows the character's animations on the podium (`showAnimation`).
 * It lives in its own scene, rendered by GameEngine while the game state is LOBBY.
 */

export type LobbyView = 'character' | 'car';

/**
 * The person on the podium as the animation viewer drives it. `setMood` only exists once HumanModel has been patched with the NPC animations
 * (tools/apply_npc_patch.py), `play`'s second argument likewise: asking for them this way compiles (and works) before and after the patch.
 */
interface ShowBody {
  setMood?: (mood: string) => void;
  play: (name: string, seconds?: number) => void;
  setDefending: (on: boolean) => void;
  revive: () => void;
}

/** Seconds a person lies on the podium after the "Fall down" animation, before he / she gets up. */
const FALL_TIME = 3;

/** Camera and podium position for each view (the model stands left of the middle: the options panel is on the right). */
const VIEWS: Record<LobbyView, { cam: THREE.Vector3; look: THREE.Vector3; x: number }> = {
  character: { cam: new THREE.Vector3(0, 1.4, 5.6), look: new THREE.Vector3(0, 0.95, 0), x: -1.15 },
  car: { cam: new THREE.Vector3(0, 2.4, 12.5), look: new THREE.Vector3(0, 0.7, 0), x: -2.5 },
};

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
  private moveSpeed = 0; // ground speed (m/s) of the looping animation being shown (0 = standing); the person walks IN PLACE
  private reviveIn = -1; // seconds until a person who "fell down" gets up again
  private time = 0;
  private disposed = false;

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
    if (this.hero) {
      this.pivot.remove(this.hero.root);
      this.hero.dispose();
    }
    this.hero = createHumanModel({ model, look, standIn: false }); // no blocky figure is ever seen on the podium
    this.heroModel = model;
    this.moveSpeed = 0; // a new body starts standing
    this.reviveIn = -1;
    this.pivot.add(this.hero.root);
    this.hero.root.visible = this.view === 'character';
    if (wave) this.waveIn = 0.6;
  }

  public setLook(look: HumanLook) {
    this.hero?.setLook(look);
  }

  // ---------------------------------------------------------------- the animation viewer (Lobby ANIM tab)

  private showBody(): ShowBody | null {
    return this.hero as unknown as ShowBody | null;
  }

  /** True when the person on the podium can play the NPC moods (HumanModel was patched with tools/apply_npc_patch.py). */
  public supportsNpc(): boolean {
    return typeof this.showBody()?.setMood === 'function';
  }

  /**
   * Shows one animation on the podium: a loop (walk, run, a pedestrian's panic run ...) is played IN PLACE until `stopAnimation` or another
   * animation is chosen, anything else is played once and the person stands again. False when it cannot be shown (no person yet, or an NPC
   * animation without the NPC patch).
   */
  public showAnimation(a: LobbyAnim): boolean {
    const h = this.showBody();
    if (!h) return false;
    if (a.npc && typeof h.setMood !== 'function') return false;
    this.stopAnimation();
    this.waveIn = -1; // the welcome wave must not cut it off
    if (a.loop) {
      h.setMood?.(a.loop.mood ?? 'calm');
      h.setDefending(!!a.loop.crouch);
      this.moveSpeed = a.loop.speed;
    } else {
      h.play(a.clip, a.seconds);
      if (a.clip === 'Death') this.reviveIn = FALL_TIME;
    }
    return true;
  }

  /** Back to standing: no loop, normal mood, no crouch, and up again if the person had fallen. */
  public stopAnimation() {
    const h = this.showBody();
    this.moveSpeed = 0;
    this.reviveIn = -1;
    if (!h) return;
    h.setMood?.('calm');
    h.setDefending(false);
    h.revive();
  }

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
      // a looping animation walks / runs IN PLACE (the model stays at the middle of the podium, facing the camera)
      const moving = this.moveSpeed > 0;
      this.hero.update(delta, 0, 0, 0, this.moveSpeed, moving, false, 0, moving ? 1 : 0, false);
      if (this.reviveIn >= 0 && (this.reviveIn -= delta) < 0) {
        this.hero.revive(); // up again after "Fall down"
        this.reviveIn = -1;
      }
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
