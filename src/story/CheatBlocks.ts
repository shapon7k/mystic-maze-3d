/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { imageTile, AabbCollider } from './VillageBuilder';
import commandBlockUrl from '../assets/blocks/extra/command_block.png';

export type CheatId = 'speed' | 'skip' | 'time' | 'weapon';

export interface CheatDef {
  id: CheatId;
  title: string;
  hint: string;
}

/** The four cheats (one block each). Order = position in the 2x2 cluster. */
export const CHEATS: CheatDef[] = [
  { id: 'speed', title: 'SPEED', hint: 'Run 2x faster' },
  { id: 'skip', title: 'SKIP', hint: 'Jump to the objective' },
  { id: 'time', title: 'DAY / NIGHT', hint: 'Change the time' },
  { id: 'weapon', title: 'WEAPON', hint: 'Next weapon' },
];

/** Half the size of the cluster footprint, used to find a free spot. */
export const CHEAT_CLUSTER_HALF = 3.2;

const SPACING = 3.6; // far enough apart that standing between blocks triggers none of them
const TRIGGER = 1.9; // metres from a block centre
const REARM = 2.7;
const BLOCK = 1.3;
const FAR = 1e5; // collider parked out of the world while the blocks are hidden

interface Slot {
  def: CheatDef;
  mesh: THREE.Group;
  cube: THREE.Mesh;
  label: THREE.Sprite;
  labelTex: THREE.CanvasTexture | null;
  canvas: HTMLCanvasElement | null;
  collider: AabbCollider;
  armed: boolean;
  on: boolean;
  status: string;
  x: number;
  z: number;
}

/**
 * Command-block "Cheat Blocks". Four solid blocks stand in a 2x2 cluster near the hero during player-controlled
 * sections; walking up to one fires its cheat (the story decides what each cheat does). The blocks glow green
 * while their cheat is ON and carry a floating label.
 */
export class CheatBlocks {
  public readonly group = new THREE.Group();
  public readonly colliders: AabbCollider[] = [];
  private readonly slots: Slot[] = [];
  private readonly disposables: { dispose(): void }[] = [];
  private visible = false;

  constructor(private readonly onTrigger: (id: CheatId) => { on: boolean; status: string } | null) {
    this.group.name = 'CheatBlocks';
    this.group.visible = false;
    const tex = imageTile(commandBlockUrl);
    if (tex) this.disposables.push(tex);
    const geo = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK);
    this.disposables.push(geo);

    CHEATS.forEach((def, i) => {
      const mat = new THREE.MeshStandardMaterial({
        map: tex ?? undefined,
        color: tex ? 0xffffff : 0xc77a2a,
        roughness: 1,
        metalness: 0,
        emissive: 0x000000,
        emissiveIntensity: 0,
      });
      this.disposables.push(mat);
      const holder = new THREE.Group();
      const cube = new THREE.Mesh(geo, mat);
      cube.position.y = BLOCK / 2;
      cube.castShadow = true;
      holder.add(cube);

      let canvas: HTMLCanvasElement | null = null;
      let labelTex: THREE.CanvasTexture | null = null;
      if (typeof document !== 'undefined') {
        try {
          canvas = document.createElement('canvas');
          canvas.width = 320;
          canvas.height = 120;
          labelTex = new THREE.CanvasTexture(canvas);
          labelTex.colorSpace = THREE.SRGBColorSpace;
          this.disposables.push(labelTex);
        } catch {
          canvas = null;
        }
      }
      const spriteMat = new THREE.SpriteMaterial({ map: labelTex ?? undefined, transparent: true, depthWrite: false, fog: false });
      this.disposables.push(spriteMat);
      const label = new THREE.Sprite(spriteMat);
      label.scale.set(2.6, 0.98, 1);
      label.position.y = BLOCK + 1.05;
      holder.add(label);
      this.group.add(holder);

      const slot: Slot = {
        def, mesh: holder, cube, label, labelTex, canvas,
        collider: { minX: FAR, maxX: FAR, minZ: FAR, maxZ: FAR },
        armed: true, on: false, status: def.hint, x: 0, z: 0,
      };
      this.slots.push(slot);
      this.colliders.push(slot.collider);
      this.paint(slot);
      void i;
    });
  }

  /** Puts the cluster centre at (cx, cz). */
  public placeAt(cx: number, cz: number, heightAt?: (x: number, z: number) => number) {
    const h = SPACING / 2;
    const offs: [number, number][] = [[-h, -h], [h, -h], [-h, h], [h, h]];
    this.slots.forEach((s, i) => {
      s.x = cx + offs[i][0];
      s.z = cz + offs[i][1];
      s.mesh.position.set(s.x, heightAt ? heightAt(s.x, s.z) : 0, s.z);
      const c = s.collider;
      s.armed = false; // must walk away and come back (also stops a trigger on the spot where the hero stands)
    });
    this.syncColliders();
  }

  /** Solid only while visible; hidden blocks must not push cutscene walkers around. */
  private syncColliders() {
    for (const s of this.slots) {
      const c = s.collider;
      if (this.visible) {
        c.minX = s.x - BLOCK / 2;
        c.maxX = s.x + BLOCK / 2;
        c.minZ = s.z - BLOCK / 2;
        c.maxZ = s.z + BLOCK / 2;
      } else {
        c.minX = c.maxX = c.minZ = c.maxZ = FAR;
      }
    }
  }

  public get center(): { x: number; z: number } {
    const n = this.slots.length;
    return { x: this.slots.reduce((a, s) => a + s.x, 0) / n, z: this.slots.reduce((a, s) => a + s.z, 0) / n };
  }

  public setVisible(v: boolean) {
    this.visible = v;
    this.group.visible = v;
    this.syncColliders();
  }

  /** Sets a block's ON / OFF look and text. */
  public setState(id: CheatId, on: boolean, status: string) {
    const s = this.slots.find((x) => x.def.id === id);
    if (!s) return;
    s.on = on;
    s.status = status;
    this.paint(s);
  }

  /** Spins / bobs the blocks and fires a cheat when the hero walks up to its block. */
  public update(time: number, heroX: number, heroZ: number, active: boolean) {
    if (!this.visible) return;
    this.slots.forEach((s, i) => {
      s.cube.rotation.y = time * 0.8 + i;
      s.cube.position.y = BLOCK / 2 + 0.12 + Math.sin(time * 2 + i * 1.7) * 0.08;
      const mat = s.cube.material as THREE.MeshStandardMaterial;
      mat.emissive.setHex(s.on ? 0x22ff66 : 0x331a00);
      mat.emissiveIntensity = s.on ? 0.55 + Math.sin(time * 4) * 0.15 : 0.35;
      const d = Math.hypot(heroX - s.x, heroZ - s.z);
      if (d > REARM) s.armed = true;
      if (active && s.armed && d < TRIGGER) {
        s.armed = false;
        const r = this.onTrigger(s.def.id);
        if (r) this.setState(s.def.id, r.on, r.status);
      }
    });
  }

  private paint(s: Slot) {
    if (!s.canvas || !s.labelTex) return;
    const g = s.canvas.getContext('2d');
    if (!g) return;
    const w = s.canvas.width;
    const h = s.canvas.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = s.on ? 'rgba(10,60,25,0.88)' : 'rgba(12,16,32,0.88)';
    g.strokeStyle = s.on ? '#4cff88' : '#f5b83d';
    g.lineWidth = 5;
    const r = 18;
    g.beginPath();
    g.moveTo(r, 4);
    g.arcTo(w - 4, 4, w - 4, h - 4, r);
    g.arcTo(w - 4, h - 4, 4, h - 4, r);
    g.arcTo(4, h - 4, 4, 4, r);
    g.arcTo(4, 4, w - 4, 4, r);
    g.closePath();
    g.fill();
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.font = 'bold 44px sans-serif';
    g.fillText(s.def.title, w / 2, 52);
    g.fillStyle = s.on ? '#8dffb0' : '#f5d98a';
    g.font = '28px sans-serif';
    g.fillText(s.status, w / 2, 92);
    s.labelTex.needsUpdate = true;
  }

  public dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
