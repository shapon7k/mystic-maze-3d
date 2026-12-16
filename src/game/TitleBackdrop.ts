/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The live picture behind the main menu: a blocky city skyline at dusk (lit windows, streets with moving car lights) that the camera
 * slowly circles, like the title screen of a big open-world game. It is its own small scene (a few hundred boxes merged into ONE mesh
 * and one instanced mesh for the car lights, so it is cheap on a phone). GameEngine renders it while the game state is TITLE.
 * Everything is made in code (no files): the sky is a gradient texture, the windows are a small generated texture.
 */

/** A small deterministic random generator (the skyline is the same every launch). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface TitleBuilding {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** Streets every `BLOCK` metres; the blocks between them hold the towers. */
export const BACKDROP = { block: 30, road: 10, half: 5, camRadius: 190, camHeight: 64, period: 90 };

/** The towers of the skyline (pure data: tall in the middle, low at the edge, none on a street). */
export function skyline(seed = 7): TitleBuilding[] {
  const rnd = seeded(seed);
  const out: TitleBuilding[] = [];
  const { block, road, half } = BACKDROP;
  for (let i = -half; i < half; i++) {
    for (let j = -half; j < half; j++) {
      const cx = i * block + block / 2;
      const cz = j * block + block / 2;
      const room = block - road - 2; // the free square of the block
      const near = 1 - Math.min(1, Math.hypot(cx, cz) / (half * block * 1.1)); // 1 in the middle, 0 at the edge
      const n = rnd() < 0.5 ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const w = n === 1 ? room * (0.55 + rnd() * 0.4) : room * (0.38 + rnd() * 0.12);
        const d = n === 1 ? room * (0.55 + rnd() * 0.4) : room * (0.38 + rnd() * 0.12);
        const ox = n === 1 ? 0 : (k === 0 ? -1 : 1) * room * 0.25;
        const oz = n === 1 ? 0 : (rnd() - 0.5) * room * 0.2;
        out.push({ x: cx + ox, z: cz + oz, w, d, h: 8 + rnd() * rnd() * 70 * (0.35 + near * 0.9) + near * 14 });
      }
    }
  }
  return out;
}

function windowTextures(): { map: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const n = 64;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = n;
    c.height = n;
    return c;
  };
  const wall = mk();
  const glow = mk();
  const a = wall.getContext('2d')!;
  const b = glow.getContext('2d')!;
  a.fillStyle = '#7d86a6';
  a.fillRect(0, 0, n, n);
  b.fillStyle = '#000';
  b.fillRect(0, 0, n, n);
  const rnd = seeded(21);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const lit = rnd() < 0.42;
      a.fillStyle = lit ? '#ffe9b0' : '#2a3150';
      a.fillRect(x * 8 + 1.5, y * 8 + 1.5, 5, 5);
      if (lit) {
        b.fillStyle = rnd() < 0.8 ? '#ffc766' : '#9fd8ff';
        b.fillRect(x * 8 + 1.5, y * 8 + 1.5, 5, 5);
      }
    }
  }
  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: tex(wall, true), glow: tex(glow, true) };
}

function skyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0b1030');
  grad.addColorStop(0.45, '#3a2a6b');
  grad.addColorStop(0.72, '#c2527a');
  grad.addColorStop(0.88, '#ff9a5a');
  grad.addColorStop(1, '#ffd08a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class TitleBackdrop {
  public readonly scene = new THREE.Scene();
  private readonly owned: { dispose(): void }[] = [];
  private readonly lights: THREE.InstancedMesh;
  private readonly lanes: { axis: 'x' | 'z'; at: number; speed: number; offset: number; dir: number }[] = [];
  private readonly dummy = new THREE.Object3D();
  private time = 0;

  constructor() {
    const own = <T extends { dispose(): void }>(o: T) => {
      this.owned.push(o);
      return o;
    };
    const { block, road, half } = BACKDROP;
    const sky = own(skyTexture());
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(0xe0866a, 170, 430);

    this.scene.add(new THREE.HemisphereLight(0xffc8a0, 0x2a2450, 1.5));
    const sun = new THREE.DirectionalLight(0xffa066, 2.2);
    sun.position.set(-120, 22, -90); // low, behind the skyline: long orange light
    this.scene.add(sun);

    // ground and streets
    const extent = half * block;
    const ground = new THREE.Mesh(own(new THREE.PlaneGeometry(extent * 6, extent * 6)), own(new THREE.MeshStandardMaterial({ color: 0x1a1d2c, roughness: 1 })));
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);
    const streets: THREE.BufferGeometry[] = [];
    for (let i = -half; i <= half; i++) {
      const a = new THREE.PlaneGeometry(road, extent * 2 + road);
      a.rotateX(-Math.PI / 2);
      a.translate(i * block, 0.05, 0);
      const b = new THREE.PlaneGeometry(extent * 2 + road, road);
      b.rotateX(-Math.PI / 2);
      b.translate(0, 0.06, i * block);
      streets.push(a, b);
      // dashed centre line
      for (let k = -extent; k < extent; k += 8) {
        const l1 = new THREE.PlaneGeometry(0.4, 3.5);
        l1.rotateX(-Math.PI / 2);
        l1.translate(i * block, 0.08, k + 2);
        const l2 = new THREE.PlaneGeometry(3.5, 0.4);
        l2.rotateX(-Math.PI / 2);
        l2.translate(k + 2, 0.09, i * block);
        streets.push(l1, l2);
      }
    }
    // (the road and the line are told apart by vertex colour)
    const paint = (g: THREE.BufferGeometry, hex: number) => {
      const col = new THREE.Color(hex);
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return g;
    };
    streets.forEach((g) => {
      const pg = g as THREE.PlaneGeometry;
      paint(g, pg.parameters.width < 1 || pg.parameters.height < 1 ? 0xe9d28a : 0x2b2f44);
    });
    const streetMesh = new THREE.Mesh(own(mergeGeometries(streets.map((g) => g.toNonIndexed()))!), own(new THREE.MeshBasicMaterial({ vertexColors: true })));
    streets.forEach((g) => g.dispose());
    this.scene.add(streetMesh);

    // the towers: one merged mesh, the window texture is tiled to the size of each wall
    const { map, glow } = windowTextures();
    own(map);
    own(glow);
    const rnd = seeded(99);
    const tints = [0xffffff, 0xd7def5, 0xf1d9d0, 0xcfe4ee, 0xe6e0f5];
    const boxes: THREE.BufferGeometry[] = [];
    for (const t of skyline()) {
      const g = new THREE.BoxGeometry(t.w, t.h, t.d).toNonIndexed();
      g.translate(t.x, t.h / 2, t.z);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const nrm = g.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        const side = Math.abs(nrm.getX(i)) > 0.5 ? t.d : t.w;
        const up = Math.abs(nrm.getY(i)) > 0.5;
        uv.setXY(i, up ? 0.02 : (uv.getX(i) * side) / 24, up ? 0.02 : (uv.getY(i) * t.h) / 24);
      }
      paint(g, tints[Math.floor(rnd() * tints.length)]);
      boxes.push(g);
    }
    const towers = new THREE.Mesh(
      own(mergeGeometries(boxes)!),
      own(new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 1.25, vertexColors: true, roughness: 0.85 })),
    );
    boxes.forEach((g) => g.dispose());
    this.scene.add(towers);

    // car lights driving along the streets (white one way, red the other)
    const count = 56;
    this.lights = new THREE.InstancedMesh(own(new THREE.BoxGeometry(1.6, 0.9, 3.2)), own(new THREE.MeshBasicMaterial({ color: 0xffffff })), count);
    const lr = seeded(5);
    for (let i = 0; i < count; i++) {
      const dir = i % 2 ? 1 : -1;
      const axis = lr() < 0.5 ? 'x' : 'z';
      const line = Math.floor(lr() * (half * 2 + 1)) - half;
      this.lanes.push({ axis, at: line * block + dir * 1.8, speed: 8 + lr() * 10, offset: lr() * extent * 2, dir });
      this.lights.setColorAt(i, new THREE.Color(dir > 0 ? 0xfff2c4 : 0xff3b30));
    }
    this.lights.instanceColor!.needsUpdate = true;
    this.scene.add(this.lights);
    this.place(0);
  }

  private place(t: number) {
    const { block, half } = BACKDROP;
    const extent = half * block;
    this.lanes.forEach((l, i) => {
      const pos = ((((l.offset + t * l.speed * l.dir) % (extent * 2)) + extent * 2) % (extent * 2)) - extent;
      if (l.axis === 'x') {
        this.dummy.position.set(pos, 0.7, l.at);
        this.dummy.rotation.y = Math.PI / 2;
      } else {
        this.dummy.position.set(l.at, 0.7, pos);
        this.dummy.rotation.y = 0;
      }
      this.dummy.updateMatrix();
      this.lights.setMatrixAt(i, this.dummy.matrix);
    });
    this.lights.instanceMatrix.needsUpdate = true;
  }

  /** Moves the cars and swings `camera` slowly around the skyline (one lap every BACKDROP.period seconds). */
  public update(dt: number, camera: THREE.PerspectiveCamera) {
    this.time += dt;
    this.place(this.time);
    const a = 2.2 + (this.time / BACKDROP.period) * Math.PI * 2;
    const r = BACKDROP.camRadius + Math.sin(this.time * 0.11) * 12;
    camera.position.set(Math.cos(a) * r, BACKDROP.camHeight + Math.sin(this.time * 0.17) * 6, Math.sin(a) * r);
    camera.lookAt(0, 20, 0);
  }

  public dispose() {
    this.owned.forEach((o) => o.dispose());
    this.owned.length = 0;
    this.lights.dispose();
  }
}
