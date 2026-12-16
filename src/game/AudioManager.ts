/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SOUNDS, SoundName } from './Sounds';

/** Plays the bundled story sounds: one-shot effects, a looping footstep track and crossfading music. */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();

  private music: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private musicName: string | null = null;
  private steps: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private stepsWanted = false;
  private engine: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private engineWanted: number | null = null;

  private soundVolume = 0.8;
  private musicVolume = 0.6;
  private isMuted = false;

  private initContext() {
    if (this.ctx) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.masterGain);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.soundVolume;
      this.sfxGain.connect(this.masterGain);
    } catch {
      // audio unsupported or blocked
    }
  }

  public ensureContext() {
    if (!this.ctx) this.initContext();
    else if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  public setVolumes(sound: number, music: number, muted: boolean) {
    this.soundVolume = Math.max(0, Math.min(1, sound));
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.isMuted = muted;
    if (this.ctx && this.masterGain && this.sfxGain && this.musicGain) {
      const t = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 1, t, 0.05);
      this.sfxGain.gain.setTargetAtTime(this.soundVolume, t, 0.05);
      this.musicGain.gain.setTargetAtTime(this.musicVolume, t, 0.05);
    }
  }

  private load(name: SoundName): Promise<AudioBuffer | null> {
    let p = this.buffers.get(name);
    if (!p) {
      p = (async () => {
        try {
          if (!this.ctx) return null;
          const res = await fetch(SOUNDS[name]);
          const data = await res.arrayBuffer();
          return await this.ctx.decodeAudioData(data);
        } catch {
          return null;
        }
      })();
      this.buffers.set(name, p);
    }
    return p;
  }

  /** One-shot effect. `volume` is 0-1 on top of the sound-effects setting. */
  public playSfx(name: string, volume = 1) {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || !(name in SOUNDS)) return;
    const ctx = this.ctx;
    const out = this.sfxGain;
    void this.load(name as SoundName).then((buf) => {
      if (!buf) return;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = volume;
      src.buffer = buf;
      src.connect(g);
      g.connect(out);
      src.start();
    });
  }

  /** Starts a music track (crossfading from the current one); `null` fades the music out. */
  public playMusic(name: string | null, volume = 0.6, loop = true) {
    this.ensureContext();
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const out = this.musicGain;
    const old = this.music;
    this.music = null;
    this.musicName = name;
    if (old) {
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
      window.setTimeout(() => {
        try {
          old.src.stop();
        } catch {
          // already stopped
        }
      }, 1500);
    }
    if (!name || !(name in SOUNDS)) return;
    void this.load(name as SoundName).then((buf) => {
      if (!buf || this.musicName !== name) return;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(volume, ctx.currentTime, 0.4);
      src.buffer = buf;
      src.loop = loop;
      src.connect(g);
      g.connect(out);
      src.start();
      this.music = { src, gain: g };
    });
  }

  /** Looping footsteps while the hero is on the move. */
  public setFootsteps(active: boolean) {
    this.stepsWanted = active;
    if (!this.ctx || !this.sfxGain) {
      if (active) this.ensureContext();
      if (!this.ctx || !this.sfxGain) return;
    }
    const ctx = this.ctx;
    if (!active) {
      const s = this.steps;
      this.steps = null;
      if (s) {
        s.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        window.setTimeout(() => {
          try {
            s.src.stop();
          } catch {
            // already stopped
          }
        }, 300);
      }
      return;
    }
    if (this.steps) return;
    const out = this.sfxGain!;
    // (the footsteps file was deleted: an unregistered name loads nothing, so walking is silent until a new file is added in Sounds.ts)
    void this.load('walking-on-grass' as Parameters<AudioManager['load']>[0]).then((buf) => {
      if (!buf || !this.stepsWanted || this.steps) return;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = 0.55;
      src.buffer = buf;
      src.loop = true;
      src.connect(g);
      g.connect(out);
      src.start();
      this.steps = { src, gain: g };
    });
  }

  /**
   * The car's engine while the hero drives: a loop of `car-engine-speeding` whose pitch and loudness follow `speed` (0 = idle .. 1 = full
   * speed). `null` switches the engine off (fades out). Safe to call every frame.
   */
  public setEngine(speed: number | null) {
    this.engineWanted = speed;
    if (speed === null) {
      const e = this.engine;
      this.engine = null;
      if (e && this.ctx) {
        e.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
        window.setTimeout(() => {
          try {
            e.src.stop();
          } catch {
            // already stopped
          }
        }, 600);
      }
      return;
    }
    if (!this.ctx || !this.sfxGain) {
      this.ensureContext();
      if (!this.ctx || !this.sfxGain) return;
    }
    const ctx = this.ctx;
    const tune = (e: { src: AudioBufferSourceNode; gain: GainNode }, s: number) => {
      const k = Math.max(0, Math.min(1, s));
      e.src.playbackRate.setTargetAtTime(0.75 + k * 0.9, ctx.currentTime, 0.1);
      e.gain.gain.setTargetAtTime(0.12 + k * 0.38, ctx.currentTime, 0.1);
    };
    if (this.engine) {
      tune(this.engine, speed);
      return;
    }
    const out = this.sfxGain;
    void this.load('car-engine-speeding').then((buf) => {
      if (!buf || this.engineWanted === null || this.engine) return;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = 0;
      src.buffer = buf;
      src.loop = true;
      src.connect(g);
      g.connect(out);
      src.start();
      this.engine = { src, gain: g };
      tune(this.engine, this.engineWanted);
    });
  }

  public playUIClick() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.04);
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  public dispose() {
    this.setFootsteps(false);
    this.setEngine(null);
    this.playMusic(null);
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close();
  }
}
