/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { EMPTY_CTX, GfxBugEntry, GfxContext, GfxKind, GfxSource, NEAR_EPS, dedupeKey, exactEps, formatReport, halton, r3, r3v, V3 } from './gfxCore';
import { auditScene } from './gfxAudit';
import { faceInfoFromHit, isSolidMaterial, materialLabel, meshMaterial, visibleTargets, worldNormal } from './gfxThree';

/** What the logger needs from the running story (StoryDirector implements this). */
export interface GfxHost {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  getDebugInfo(): GfxContext;
}

const STORE_KEY = 'mm3d-gfxlog-v1';
const MAX_ENTRIES = 300;
const MAX_THUMBS = 30;

type Pending = { type: 'pick'; x: number; y: number } | { type: 'scan' } | { type: 'audit' };

/**
 * Catches graphic bugs while the story plays: blinking (z-fighting) blocks, broken faces, WebGL errors.
 * - auto: a few rays per frame over the screen; two different surfaces on the same plane = z-fight.
 * - pick: the player taps the flickering spot; it is logged with a screenshot (even if no cause is found).
 * - scan view / scan level: dense scan of the screen / geometric audit of the whole scene.
 * The log is saved in localStorage; "Copy report" gives plain text to paste to the developer / AI.
 */
export class GfxBugLogger {
  public enabled = false;
  public autoScan = true;
  public markersOn = true;
  public entries: GfxBugEntry[] = [];
  /** Short status line for the panel ("Found 3 new", ...). */
  public status = '';

  private host: GfxHost | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private targets: THREE.Mesh[] = [];
  private targetsAt = 0;
  private readonly rc = new THREE.Raycaster();
  private seq = 0;
  private rayIndex = 1;
  private pending: Pending | null = null;
  private readonly index = new Map<string, GfxBugEntry>();
  private readonly listeners = new Set<() => void>();
  private version = 0;
  private lastNotify = 0;
  private saveTimer = 0;
  private markers: THREE.Group | null = null;
  private markersFor = -1;
  private cleanupErrors: (() => void) | null = null;

  constructor() {
    this.load();
  }

  // ---------------------------------------------------------------- wiring

  public bind(host: GfxHost, canvas: HTMLCanvasElement) {
    this.unbind();
    this.host = host;
    this.canvas = canvas;
    this.targets = [];
    this.markersFor = -1;
  }

  public unbind() {
    this.clearMarkers();
    this.host = null;
    this.canvas = null;
    this.pending = null;
  }

  public setEnabled(on: boolean) {
    if (on === this.enabled) return;
    this.enabled = on;
    if (on) {
      this.cleanupErrors = this.hookErrors();
      (window as unknown as { __gfx?: GfxBugLogger }).__gfx = this;
    } else {
      this.cleanupErrors?.();
      this.cleanupErrors = null;
      this.clearMarkers();
    }
    this.notify(true);
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public getVersion() {
    return this.version;
  }

  private notify(force = false) {
    const now = performance.now();
    if (!force && now - this.lastNotify < 250) return;
    this.lastNotify = now;
    this.version++;
    this.listeners.forEach((l) => l());
  }

  // ---------------------------------------------------------------- user actions

  /** Tap on the flickering block: (x, y) in client pixels. Handled right after the next render. */
  public requestPick(clientX: number, clientY: number) {
    if (!this.canvas) return;
    const r = this.canvas.getBoundingClientRect();
    const x = ((clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    const y = -(((clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
    this.pending = { type: 'pick', x, y };
  }

  public requestScanView() {
    this.pending = { type: 'scan' };
  }

  public requestAuditLevel() {
    this.pending = { type: 'audit' };
  }

  public clear() {
    this.entries = [];
    this.index.clear();
    this.markersFor = -1;
    this.status = 'Log cleared';
    this.save();
    this.notify(true);
  }

  public setAutoScan(on: boolean) {
    this.autoScan = on;
    this.notify(true);
  }

  public setMarkers(on: boolean) {
    this.markersOn = on;
    if (!on) this.clearMarkers();
    this.markersFor = -1;
    this.notify(true);
  }

  // ---------------------------------------------------------------- frame hook

  /** Call right after `renderer.render(...)` (same task, so the canvas can still be read). */
  public afterRender(now: number) {
    if (!this.enabled || !this.host || !this.canvas) return;
    try {
      const host = this.host;
      host.camera.updateMatrixWorld();
      if (now - this.targetsAt > 400) {
        this.targets = visibleTargets(host.scene);
        this.targetsAt = now;
      }
      if (this.pending) {
        const p = this.pending;
        this.pending = null;
        if (p.type === 'pick') this.doPick(p.x, p.y);
        else if (p.type === 'scan') this.doScan();
        else this.doAudit();
      } else if (this.autoScan) {
        this.autoStep();
      }
      this.updateMarkers(now);
    } catch (err) {
      this.status = 'Logger error: ' + (err instanceof Error ? err.message : String(err));
      this.autoScan = false;
      this.notify(true);
    }
  }

  // ---------------------------------------------------------------- detection

  private probe(ndcX: number, ndcY: number): { kind: GfxKind; point: V3; gap: number; hits: [THREE.Intersection, THREE.Intersection] } | null {
    const host = this.host!;
    this.rc.setFromCamera(new THREE.Vector2(ndcX, ndcY), host.camera);
    this.rc.far = 120;
    const dir = this.rc.ray.direction;
    const hits = this.rc
      .intersectObjects(this.targets, false)
      .filter((h) => isSolidMaterial(meshMaterial(h.object as THREE.Mesh, h.face?.materialIndex ?? 0)));
    if (hits.length < 2) return null;
    const h0 = hits[0];
    const n0 = worldNormal(h0, dir);
    const exact = exactEps(h0.distance, host.camera.near);
    for (let i = 1; i < hits.length; i++) {
      const hi = hits[i];
      const gap = hi.distance - h0.distance;
      if (gap > NEAR_EPS) break;
      if (n0.dot(worldNormal(hi, dir)) < 0.99) continue;
      const m0 = meshMaterial(h0.object as THREE.Mesh, h0.face?.materialIndex ?? 0);
      const mi = meshMaterial(hi.object as THREE.Mesh, hi.face?.materialIndex ?? 0);
      const same = m0 === mi || (m0 && mi && m0.uuid === mi.uuid);
      if (same && gap > exact) continue;
      if (same && h0.object === hi.object && h0.faceIndex != null && hi.faceIndex != null && Math.floor(h0.faceIndex / 12) === Math.floor(hi.faceIndex / 12)) continue;
      const kind: GfxKind = same ? 'samemat' : gap <= exact ? 'zfight' : 'near';
      return { kind, point: [h0.point.x, h0.point.y, h0.point.z], gap, hits: [h0, hi] };
    }
    return null;
  }

  private autoStep() {
    const t0 = performance.now();
    let n = 0;
    while (n < 24 && performance.now() - t0 < 2.5) {
      const i = this.rayIndex++;
      const x = halton(i, 2) * 2 - 1;
      const y = halton(i, 3) * 2 - 1;
      n++;
      const r = this.probe(x, y);
      if (r && r.kind !== 'samemat') this.record(r, 'auto'); // same-material overlaps are only listed by Scan view / Scan level
    }
  }

  private doScan() {
    const before = this.entries.length;
    const W = 28;
    const H = 16;
    for (let i = 0; i < W; i++) {
      for (let j = 0; j < H; j++) {
        const x = ((i + 0.5 + (Math.random() - 0.5) * 0.6) / W) * 2 - 1;
        const y = ((j + 0.5 + (Math.random() - 0.5) * 0.6) / H) * 2 - 1;
        const r = this.probe(x, y);
        if (r) this.record(r, 'scan', this.shot());
      }
    }
    const added = this.entries.length - before;
    this.status = added > 0 ? `Scan view: ${added} new spot(s) found` : 'Scan view: no overlapping faces in view (nothing new)';
    this.save();
    this.notify(true);
  }

  private doPick(x: number, y: number) {
    const w = this.canvas ? this.canvas.width : 800;
    const h = this.canvas ? this.canvas.height : 400;
    const dx = (10 / Math.max(1, w)) * 2;
    const dy = (10 / Math.max(1, h)) * 2;
    const shot = this.shot();
    let found = 0;
    for (const [ox, oy] of [[0, 0], [dx, 0], [-dx, 0], [0, dy], [0, -dy], [dx, dy], [-dx, dy], [dx, -dy], [-dx, -dy]]) {
      const r = this.probe(x + ox, y + oy);
      if (r) {
        this.record(r, 'pick', shot, 'Marked by hand');
        found++;
      }
    }
    if (found === 0) {
      // No overlapping faces: still log what is under the finger so the spot can be found.
      this.rc.setFromCamera(new THREE.Vector2(x, y), this.host!.camera);
      const hit = this.rc.intersectObjects(this.targets, false)[0];
      const entry: GfxBugEntry = {
        id: this.nextId(),
        time: new Date().toISOString(),
        source: 'pick',
        kind: 'manual',
        count: 1,
        ctx: this.ctx(),
        point: hit ? r3v([hit.point.x, hit.point.y, hit.point.z]) : [0, 0, 0],
        gap: null,
        a: hit ? faceInfoFromHit(hit, this.rc.ray.direction) : undefined,
        note: 'Marked by hand. No overlapping faces here, so this is probably not z-fighting.',
        thumb: shot,
      };
      this.add(entry);
    }
    this.status = found > 0 ? `Marked: ${found} z-fight pair(s) at this spot` : 'Marked (no overlapping faces, see Fix idea)';
    this.save();
    this.notify(true);
  }

  private doAudit() {
    const host = this.host!;
    const before = this.entries.length;
    const found = auditScene(host.scene, { ctx: this.ctx(), max: 400 });
    for (const e of found) {
      const key = dedupeKey(e.point, e.a?.material ?? '', e.b?.material ?? '');
      const old = this.index.get(key);
      if (old) {
        old.count++;
        continue;
      }
      e.id = this.nextId();
      this.add(e, key);
    }
    const added = this.entries.length - before;
    this.status = `Scan level: ${found.length} overlap(s) visible, ${added} new`;
    this.save();
    this.notify(true);
  }

  private record(r: { kind: GfxKind; point: V3; gap: number; hits: [THREE.Intersection, THREE.Intersection] }, source: GfxSource, thumb?: string, note?: string) {
    const dir = this.rc.ray.direction;
    const a = faceInfoFromHit(r.hits[0], dir);
    const b = faceInfoFromHit(r.hits[1], dir);
    // Thin overlay layers on small models (items, mobs, chests) are intended: skip 'near' on them.
    if (r.kind === 'near' && a.box && b.box && Math.max(...a.box.size, ...b.box.size) < 0.7) return;
    const key = dedupeKey(r.point, a.material, b.material);
    const old = this.index.get(key);
    if (old) {
      old.count++;
      if (thumb && !old.thumb) old.thumb = thumb;
      this.notify();
      return;
    }
    this.add(
      {
        id: this.nextId(),
        time: new Date().toISOString(),
        source,
        kind: r.kind,
        count: 1,
        ctx: this.ctx(),
        point: r3v(r.point),
        gap: r3(r.gap),
        a,
        b,
        note,
        thumb,
      },
      key,
    );
    this.status = `New: ${r.kind} ${a.material} / ${b.material}`;
    this.save();
    this.notify(true);
  }

  private add(e: GfxBugEntry, key?: string) {
    this.entries.push(e);
    if (key) this.index.set(key, e);
    let thumbs = 0;
    for (let i = this.entries.length - 1; i >= 0; i--) {
      if (this.entries[i].thumb && ++thumbs > MAX_THUMBS) delete this.entries[i].thumb;
    }
    while (this.entries.length > MAX_ENTRIES) {
      const old = this.entries.shift()!;
      for (const [k, v] of this.index) if (v === old) this.index.delete(k);
    }
    this.markersFor = -1;
  }

  private nextId() {
    return `b${Date.now().toString(36)}${(this.seq++).toString(36)}`;
  }

  private ctx(): GfxContext {
    try {
      return this.host ? this.host.getDebugInfo() : EMPTY_CTX;
    } catch {
      return EMPTY_CTX;
    }
  }

  /** Small JPEG of the canvas (call right after render). */
  private shot(): string | undefined {
    try {
      if (!this.canvas) return undefined;
      const w = 480;
      const h = Math.max(1, Math.round((this.canvas.height / Math.max(1, this.canvas.width)) * w));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      if (!g) return undefined;
      g.drawImage(this.canvas, 0, 0, w, h);
      return c.toDataURL('image/jpeg', 0.6);
    } catch {
      return undefined;
    }
  }

  // ---------------------------------------------------------------- errors

  private hookErrors(): () => void {
    const onErr = (ev: ErrorEvent) => this.logError('Script error: ' + ev.message);
    const onRej = (ev: PromiseRejectionEvent) => this.logError('Unhandled promise: ' + String(ev.reason));
    const onLost = () => this.logError('WebGL context lost');
    window.addEventListener('error', onErr);
    window.addEventListener('unhandledrejection', onRej);
    window.addEventListener('webglcontextlost', onLost, true);
    const origWarn = console.warn;
    const origError = console.error;
    const pat = /webgl|three|shader|gl_|framebuffer|texture|glsl/i;
    const wrap = (orig: (...a: unknown[]) => void, label: string) =>
      (...args: unknown[]) => {
        orig.apply(console, args);
        try {
          const s = args.map((a) => (typeof a === 'string' ? a : a instanceof Error ? a.message : '')).join(' ');
          if (pat.test(s)) this.logError(`${label}: ${s.slice(0, 300)}`);
        } catch {
          // never break logging
        }
      };
    console.warn = wrap(origWarn, 'console.warn');
    console.error = wrap(origError, 'console.error');
    return () => {
      window.removeEventListener('error', onErr);
      window.removeEventListener('unhandledrejection', onRej);
      window.removeEventListener('webglcontextlost', onLost, true);
      console.warn = origWarn;
      console.error = origError;
    };
  }

  private logError(text: string) {
    const last = this.entries[this.entries.length - 1];
    if (last && last.kind === 'error' && last.note === text) {
      last.count++;
      this.notify();
      return;
    }
    this.add({ id: this.nextId(), time: new Date().toISOString(), source: 'error', kind: 'error', count: 1, ctx: this.ctx(), point: this.ctx().camera, gap: null, note: text });
    this.save();
    this.notify(true);
  }

  // ---------------------------------------------------------------- markers in the world

  private clearMarkers() {
    if (!this.markers) return;
    this.markers.parent?.remove(this.markers);
    this.markers.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | undefined;
      mat?.dispose?.();
    });
    this.markers = null;
  }

  private updateMarkers(now: number) {
    if (!this.host) return;
    if (!this.markersOn) return;
    if (this.markersFor !== this.entries.length || !this.markers) {
      this.clearMarkers();
      const g = new THREE.Group();
      g.name = 'GfxBugMarkers';
      g.userData.gfxDebug = true;
      const mine = this.entries.filter((e) => e.kind !== 'error' && e.ctx.episode === this.host!.getDebugInfo().episode).slice(-80);
      for (const e of mine) {
        const color = e.kind === 'zfight' ? 0xff2244 : e.kind === 'near' ? 0xff9a1f : e.kind === 'manual' ? 0x22d3ee : 0xa3e635;
        const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 });
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), mat);
        s.position.set(e.point[0], e.point[1], e.point[2]);
        s.renderOrder = 999;
        s.userData.gfxDebug = true;
        g.add(s);
      }
      this.host.scene.add(g);
      this.markers = g;
      this.markersFor = this.entries.length;
    }
    const k = 1 + Math.sin(now / 160) * 0.35;
    this.markers.children.forEach((c) => c.scale.setScalar(k));
  }

  // ---------------------------------------------------------------- storage / export

  private load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw) as GfxBugEntry[];
      if (!Array.isArray(arr)) return;
      this.entries = arr.slice(-MAX_ENTRIES);
      for (const e of this.entries) {
        if (e.a) this.index.set(dedupeKey(e.point, e.a.material, e.b?.material ?? ''), e);
      }
    } catch {
      // no storage
    }
  }

  private save() {
    if (this.saveTimer) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = 0;
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(this.entries.map((e) => ({ ...e, thumb: undefined }))));
      } catch {
        // quota / no storage
      }
    }, 800);
  }

  public reportText(): string {
    let gpu = '?';
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      if (gl) gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    } catch {
      // ignore
    }
    return formatReport(this.entries, { device: navigator.userAgent, gpu, generated: new Date().toISOString() });
  }

  /** JSON including the small screenshots. */
  public reportJson(): string {
    return JSON.stringify({ generated: new Date().toISOString(), entries: this.entries }, null, 1);
  }

  public describeMaterial(m: THREE.Material) {
    return materialLabel(m);
  }
}
