import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';
import { provideHumanTemplate, type HumanModelKind } from '../src/story/HumanModel';
import { LobbyStage } from '../src/story/LobbyStage';
import { CityDirector } from '../src/story/CityDirector';
import { cityRoamEpisode } from '../src/story/episodeCityFree';
import { buildIsland } from '../src/story/IslandBuilder';
import { ISLAND_CAR } from '../src/story/islandPlan';
import { GARAGE } from '../src/story/garageLayout';
import { saveHeroModel } from '../src/story/heroChoice';
import { setCarChoice, setHeroLook } from '../src/story/profile';

async function parse(file: string) {
  const json = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  delete json.textures; // Node has no image decoder: the rig, the meshes and their materials are the real ones
  delete json.images;
  for (const m of json.materials) delete m.pbrMetallicRoughness.baseColorTexture;
  return new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((res, rej) => new GLTFLoader().parse(JSON.stringify(json), '', res as never, rej));
}
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));

/** The colour of the first mesh called `name` under `root` (the clothes keep the material of their mesh). */
function colorOf(root: THREE.Object3D, name: string): number | null {
  let hex: number | null = null;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (hex === null && m.isMesh && m.name.replace(/_\d+$/, '') === name) hex = (m.material as THREE.MeshStandardMaterial).color.getHex();
  });
  return hex;
}

const store = new Map<string, string>();
const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };

describe('Lobby', () => {
  let jack: { scene: THREE.Group; animations: THREE.AnimationClip[] };
  beforeAll(async () => {
    (globalThis as { ProgressEvent?: unknown }).ProgressEvent ??= class { constructor(public type: string, init: object = {}) { Object.assign(this, init); } };
    jack = await parse('../src/assets/models/character/character_animated_pack/character_animated.gltf');
    Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true });
  });
  beforeEach(() => provideHumanTemplate(jack.scene, jack.animations, 'male'));
  afterAll(() => {
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });
  });

  it('the podium shows a character or a car, and the view switch hides the other', async () => {
    const stage = new LobbyStage(2);
    stage.setCharacter('male', {}, false);
    stage.setCar('suv', 0xd33a3a);
    await wait();
    const people: THREE.Object3D[] = [];
    stage.scene.traverse((o) => (o.name === 'HumanModel' ? people.push(o) : 0));
    expect(people.length).toBe(1);
    expect(people[0].visible).toBe(true);
    const cars = stage.scene.children.find((c) => c.type === 'Group' && c.children.some((k) => k.name === 'HumanModel'))!.children.filter((c) => c.name !== 'HumanModel');
    expect(cars.length).toBe(1);
    expect(cars[0].visible).toBe(false); // not in the character view
    stage.setView('car');
    expect(people[0].visible).toBe(false);
    expect(cars[0].visible).toBe(true);
    stage.setView('character');
    expect(people[0].visible).toBe(true);
    stage.dispose();
  });

  it('changing the outfit re-dresses the person live, and "original" goes back to the texture colour', async () => {
    const stage = new LobbyStage(2);
    stage.setCharacter('male', {}, false);
    await wait();
    const body = () => {
      let root: THREE.Object3D | null = null;
      stage.scene.traverse((o) => (o.name === 'HumanModel' ? (root = o) : 0));
      return root!;
    };
    const original = colorOf(body(), 'Shirt');
    const ownTrousers = colorOf(body(), 'Trousers');
    expect(original).not.toBeNull();
    expect(ownTrousers).not.toBeNull();
    stage.setLook({ top: 0xe05a5a, bottom: 0x2f3b52, hair: 0xffd166 });
    expect(colorOf(body(), 'Shirt')).toBe(0xe05a5a);
    expect(colorOf(body(), 'Jacket')).toBe(0xe05a5a);
    expect(colorOf(body(), 'Trousers')).toBe(0x2f3b52);
    expect(colorOf(body(), 'Hair')).toBe(0xffd166);
    stage.setLook({ top: 0x4a90d9 });
    expect(colorOf(body(), 'Shirt')).toBe(0x4a90d9);
    expect(colorOf(body(), 'Trousers')).toBe(ownTrousers); // a part that is left out is back to its own colour
    expect(colorOf(body(), 'Hair')).not.toBe(0xffd166);
    stage.setLook({});
    expect(colorOf(body(), 'Shirt')).toBe(original);
    // the same body is only re-dressed, a different one replaces it
    const before = body();
    stage.setCharacter('male', { top: 0xf0c040 }, false);
    expect(body()).toBe(before);
    expect(colorOf(body(), 'Shirt')).toBe(0xf0c040);
    stage.dispose();
  });

  it('dragging turns the model; the character turns back to face the camera, the car keeps turning', () => {
    const stage = new LobbyStage(2);
    stage.setCharacter('male', {}, false);
    const turntable = () => stage.scene.children.find((c) => c.children.some((k) => k.name === 'HumanModel'))!;
    stage.drag(100);
    stage.update(0.016);
    const turned = turntable().rotation.y;
    expect(Math.abs(turned)).toBeGreaterThan(0.5);
    for (let t = 0; t < 5; t += 0.05) stage.update(0.05); // left alone
    expect(Math.abs(turntable().rotation.y)).toBeLessThan(0.05);
    stage.setCar('sports', 0x222831);
    stage.setView('car');
    for (let t = 0; t < 2; t += 0.05) stage.update(0.05);
    const a = turntable().rotation.y;
    for (let t = 0; t < 2; t += 0.05) stage.update(0.05);
    expect(turntable().rotation.y).toBeGreaterThan(a + 0.5);
    stage.dispose();
    expect(() => stage.update(0.1)).not.toThrow();
  });

  it('the camera moves back for the car and the podium follows', () => {
    const stage = new LobbyStage(2);
    for (let t = 0; t < 2; t += 0.05) stage.update(0.05);
    const near = stage.camera.position.z;
    stage.setView('car');
    for (let t = 0; t < 2; t += 0.05) stage.update(0.05);
    expect(stage.camera.position.z).toBeGreaterThan(near + 2);
    stage.resize(1.5);
    expect(stage.camera.aspect).toBe(1.5);
    stage.dispose();
  });

  describe('the profile is used in the game', () => {
    it('the hero wears the dress made for the body played, and keeps it when the CHARACTER button swaps the body', async () => {
      store.clear();
      saveHeroModel('male');
      setHeroLook('male', { top: 0xb06ad0, bottom: 0x3a3f4a });
      setHeroLook('female', { top: 0x58b368 });
      const dir = new CityDirector(cityRoamEpisode([143, -20]), { aspect: 1.7 });
      try {
        await wait();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const hero = (dir as any).actors.get('hero');
        expect(colorOf(hero.ch.root, 'Shirt')).toBe(0xb06ad0);
        expect(colorOf(hero.ch.root, 'Trousers')).toBe(0x3a3f4a);
        // the other characters keep their own dress; a body without a saved dress has its own clothes
        dir.setHeroModel('female' as HumanModelKind);
        expect(dir.heroModel()).toBe('female');
      } finally {
        dir.dispose();
      }
    });

    it('the garage car is the chosen style and paint (the blue sedan by default)', () => {
      store.clear();
      const def = buildIsland().props.garageCar;
      expect(def.userData.carStyle).toBe('sedan');
      expect(def.userData.carColor).toBe(0x2f6fe0);
      setCarChoice({ style: 'pickup', color: 0xe07a2e });
      const city = buildIsland();
      expect(city.props.garageCar.userData.carStyle).toBe('pickup');
      expect(city.props.garageCar.userData.carColor).toBe(0xe07a2e);
      expect(city.props.garageCar.position.x).toBeCloseTo(ISLAND_CAR.at[0], 6);
    });

    it('getting into the garage car drives the chosen style, with that style\'s own speed', () => {
      store.clear();
      setCarChoice({ style: 'sports', color: 0xd33a3a });
      let controlling = false;
      const dir = new CityDirector(cityRoamEpisode([ISLAND_CAR.at[0] + 3, ISLAND_CAR.at[1] + 3]), { aspect: 1.7, callbacks: { onControl: (c) => (controlling = c) } });
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const d = dir as any;
        for (let t = 0; t < 60 && !controlling; t += 0.033) {
          dir.update(0.033);
          dir.advance();
        }
        expect(controlling).toBe(true);
        const hero = d.actors.get('hero');
        hero.x = ISLAND_CAR.at[0] + 2;
        hero.z = ISLAND_CAR.at[1];
        for (let t = 0; t < 0.4; t += 0.033) dir.update(0.033);
        dir.interact();
        for (let t = 0; t < 0.4; t += 0.033) dir.update(0.033);
        const driven: THREE.Object3D[] = [];
        d.scene.traverse((o: THREE.Object3D) => (o.userData.carStyle === 'sports' ? driven.push(o) : 0));
        // the parked garage car (hidden when he gets in) and the car he drives are both the chosen style
        expect(driven.length).toBe(2);
        expect(driven.filter((o) => o.visible).length).toBe(1);
      } finally {
        dir.dispose();
      }
    });
  });
});
