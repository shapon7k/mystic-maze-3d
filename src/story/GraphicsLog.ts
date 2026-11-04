/**
 * Graphics bug log: collects what looks wrong while a story runs (blinking faces found by the geometry audit, slow
 * frames, script errors, the camera inside a wall) and lets the player add a marker by hand. Entries remember the
 * episode, beat number and positions, so a bug can be found again. Kept in localStorage (best effort) and shown in the HUD.
 */

export type GfxKind = 'blink' | 'slow' | 'error' | 'camera' | 'manual';

export interface GfxEntry {
  id: number;
  at: string;
  kind: GfxKind;
  msg: string;
  episode: string;
  beat: number;
  cam?: [number, number, number];
  hero?: [number, number];
}

const KEY = 'mm3d-gfxlog';
const MAX = 200;

type Listener = () => void;

class GraphicsLogStore {
  private entries: GfxEntry[] = [];
  private nextId = 1;
  private readonly listeners = new Set<Listener>();
  private keys = new Set<string>();
  /** Set by the running StoryDirector so global errors can say where they happened. */
  public context: () => { episode: string; beat: number; cam?: [number, number, number]; hero?: [number, number] } = () => ({ episode: '-', beat: 0 });

  constructor() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        this.entries = (JSON.parse(raw) as GfxEntry[]).slice(-MAX);
        this.nextId = (this.entries[this.entries.length - 1]?.id ?? 0) + 1;
      }
    } catch {
      this.entries = [];
    }
  }

  /** `once` de-duplicates (same key is logged a single time per session). */
  add(kind: GfxKind, msg: string, extra?: Partial<GfxEntry>, once?: string) {
    if (once) {
      if (this.keys.has(once)) return;
      this.keys.add(once);
    }
    const c = this.context();
    this.entries.push({ id: this.nextId++, at: new Date().toISOString().slice(11, 19), kind, msg, episode: c.episode, beat: c.beat, cam: c.cam, hero: c.hero, ...extra });
    if (this.entries.length > MAX) this.entries.splice(0, this.entries.length - MAX);
    this.save();
    this.listeners.forEach((l) => l());
  }

  all(): GfxEntry[] {
    return this.entries;
  }

  clear() {
    this.entries = [];
    this.keys.clear();
    this.save();
    this.listeners.forEach((l) => l());
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  toText(): string {
    const f = (a?: number[]) => (a ? a.map((x) => x.toFixed(1)).join(', ') : '-');
    return this.entries.map((e) => `#${e.id} ${e.at} [${e.kind}] ${e.episode} beat ${e.beat} cam(${f(e.cam)}) hero(${f(e.hero)}) ${e.msg}`).join('\n');
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.entries));
    } catch {
      // storage unavailable: the log lives for this session only
    }
  }
}

export const gfxLog = new GraphicsLogStore();

let installed = false;
/** Logs uncaught errors and console.error calls (once per message) from anywhere in the app. */
export function installGfxCapture() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => gfxLog.add('error', String(e.message).slice(0, 160), undefined, 'e:' + e.message));
  window.addEventListener('unhandledrejection', (e) => gfxLog.add('error', ('Promise: ' + String((e.reason as Error)?.message ?? e.reason)).slice(0, 160), undefined, 'r:' + String(e.reason)));
  const orig = console.error;
  console.error = (...args: unknown[]) => {
    orig.apply(console, args);
    try {
      const m = args.map((a) => (a instanceof Error ? a.message : String(a))).join(' ').slice(0, 160);
      gfxLog.add('error', 'console: ' + m, undefined, 'c:' + m);
    } catch {
      // never let logging break the game
    }
  };
}
