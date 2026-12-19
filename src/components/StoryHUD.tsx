/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { drawRoadsOnMap } from '../story/islandMiniMap';
import WorldMap from '../map/WorldMap';
import { getWaypoint, subscribeWaypoint, type Waypoint } from '../map/mapController';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SkipForward, X } from 'lucide-react';
import { VirtualJoystick } from './VirtualJoystick';
import { ITEM_ICONS, WEAPONS } from '../game/Skins';
import { CombatUi } from '../story/Combat';
import type { MapUi } from '../story/StoryDirector';
import type { WorldUi } from '../story/OpenWorld';

export interface StoryUiState {
  dialogue: { name: string; text: string; done: boolean } | null;
  objective: string | null;
  controlling: boolean;
  title: { text: string; sub?: string } | null;
  toast: { text: string; icon?: string } | null;
  clock: string | null;
  end: { text: string; sub?: string } | null;
  combat: CombatUi | null;
  map: MapUi | null;
  roam: { inCar: boolean; canEnter: boolean } | null;
  world: WorldUi | null;
  choice?: { prompt: string; options: string[] } | null;
}

/** Side of the small minimap: it never grows past 150 px and shrinks on short screens so it stays above the joystick. */
const MAP_SIZE = 'min(26vw, 34vh, 150px)';

/**
 * GTA-style minimap (square, top-left above the joystick): roads and buildings of the city, the player (arrow, always pointing up),
 * the mission markers and the landmarks (School, Car Garage). Tap it to open the whole city; tap again to close.
 */
const MiniMap: React.FC<{ map: MapUi; big: boolean; onToggle: () => void }> = ({ map, big, onToggle }) => {
  const [wp, setWp] = useState<Waypoint | null>(getWaypoint());
  useEffect(() => subscribeWaypoint(setWp), []);
  const ref = useRef<HTMLCanvasElement>(null);
  const size = big ? 420 : 150;
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const S = c.width;
    const view = big ? map.bounds * 1.04 : 60; // metres from the centre to an edge
    const k = S / 2 / view;
    const heading = big ? 0 : map.heading; // the big map keeps north up, the small one turns so "forward" is up
    const cx = big ? 0 : map.x;
    const cz = big ? 0 : map.z;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const project = (wx: number, wz: number): [number, number] => {
      const dx = (wx - cx) * k;
      const dz = (wz - cz) * k;
      return [S / 2 + dx * cos - dz * sin, S / 2 + dx * sin + dz * cos];
    };
    /** Keeps a marker on the map edge when it is off the map. */
    const clamp = (x: number, y: number, pad: number): [number, number, boolean] => {
      const dx = x - S / 2;
      const dy = y - S / 2;
      const m = Math.max(Math.abs(dx), Math.abs(dy));
      const lim = S / 2 - pad;
      return m <= lim ? [x, y, false] : [S / 2 + (dx / m) * lim, S / 2 + (dy / m) * lim, true];
    };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.fillStyle = '#1b2430';
    g.fillRect(0, 0, S, S);
    g.save();
    g.translate(S / 2, S / 2);
    g.rotate(heading);
    g.translate(-cx * k, -cz * k);
    if (map.land) {
      // the island: the sea around, the land in green (the same colours as the ground)
      g.fillStyle = '#2a6f9c';
      g.fillRect(-9999, -9999, 19998, 19998);
      g.fillStyle = '#5c9a55';
      for (const poly of map.land) {
        g.beginPath();
        poly.forEach(([wx, wz], i) => (i ? g.lineTo(wx * k, wz * k) : g.moveTo(wx * k, wz * k)));
        g.closePath();
        g.fill();
      }
      if (map.water) {
        g.fillStyle = '#2a6f9c';
        g.strokeStyle = '#2a6f9c';
        g.lineJoin = 'round';
        g.lineCap = 'butt';
        for (const r of map.water.rivers) {
          g.lineWidth = Math.max(2, r.width * k);
          g.beginPath();
          r.points.forEach(([wx, wz], i) => (i ? g.lineTo(wx * k, wz * k) : g.moveTo(wx * k, wz * k)));
          g.stroke();
        }
        for (const l of map.water.lakes) {
          g.beginPath();
          g.arc(l.x * k, l.z * k, Math.max(2, l.r * k), 0, Math.PI * 2);
          g.fill();
        }
      }
      if (map.roadEdges) {
        const r = view * 1.5; // metres around the centre that can be on screen (the map may be turned)
        drawRoadsOnMap(g, map.roadEdges, { toPx: (wx, wz) => [wx * k, wz * k], scale: k, bounds: { minX: cx - r, maxX: cx + r, minZ: cz - r, maxZ: cz + r } });
      }
    }
    g.fillStyle = '#3a4352';
    for (const r of map.roads) g.fillRect(r[0] * k, r[1] * k, (r[2] - r[0]) * k, (r[3] - r[1]) * k);
    g.fillStyle = '#2b3442';
    for (const b of map.buildings) g.fillRect(b[0] * k, b[1] * k, (b[2] - b[0]) * k, (b[3] - b[1]) * k);
    g.restore();

    // mission markers
    for (const m of map.goals) {
      if (m.done) continue;
      const [px, py, off] = clamp(...project(m.x, m.z), 6);
      g.fillStyle = m.current ? '#facc15' : '#8a7a2a';
      g.beginPath();
      g.arc(px, py, (m.current ? 7 : 4) * (big ? 1.2 : 1) * (off ? 0.8 : 1), 0, Math.PI * 2);
      g.fill();
    }

    // the waypoint the player set on the full map (S10): a red pin; on the edge of the minimap when it is off the map
    if (wp) {
      const [px, py, off] = clamp(...project(wp.x, wp.z), 7);
      g.fillStyle = '#ef4444';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px, py, (big ? 9 : 7) * (off ? 0.8 : 1), 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // landmarks: a round badge with the icon; the name under it when it is on the map
    const r = big ? 15 : 11;
    map.landmarks.forEach((l, li) => {
      const [px, py, off] = clamp(...project(l.x, l.z), r + 1);
      g.fillStyle = '#0f172a';
      g.strokeStyle = off ? '#94a3b8' : '#fde68a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px, py, off ? r * 0.82 : r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.font = `${Math.round(off ? r * 1.05 : r * 1.25)}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText(l.icon, px, py + 1);
      if (!off) {
        const above = li % 2 === 1; // neighbouring landmarks put their names on opposite sides so they do not overlap
        g.font = `bold ${big ? 13 : 10}px sans-serif`;
        g.textBaseline = above ? 'bottom' : 'top';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(0,0,0,0.85)';
        const ty = above ? py - r - 1 : py + r + 1;
        g.strokeText(l.label, px, ty);
        g.fillStyle = '#fef3c7';
        g.fillText(l.label, px, ty);
      }
    });

    // the player (or the car): a white arrow
    const [ax, ay] = big ? project(map.x, map.z) : [S / 2, S / 2];
    g.save();
    g.translate(ax, ay);
    g.rotate(big ? -map.heading : 0);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#0f172a';
    g.lineWidth = 1.5;
    const u = big ? 1.3 : 1;
    g.beginPath();
    g.moveTo(0, -9 * u);
    g.lineTo(6 * u, 7 * u);
    g.lineTo(0, 3 * u);
    g.lineTo(-6 * u, 7 * u);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }, [map, big, wp]);
  const cur = map.goals.find((m) => m.current && !m.done);
  const dist = cur ? Math.round(Math.hypot(cur.x - map.x, cur.z - map.z)) : 0;
  const info = [map.inCar ? `${Math.round(Math.abs(map.speed) * 3.6)} km/h` : '', cur ? `${dist} m` : ''].filter(Boolean).join(' · ');
  if (big) {
    return (
      <div className="absolute inset-0 z-40 bg-black/60 flex flex-col items-center justify-center gap-2 pointer-events-auto" onPointerDown={onToggle}>
        <canvas ref={ref} width={size} height={size} className="rounded-xl border-2 border-slate-300/70 shadow-2xl" style={{ width: 'min(86vh, 86vw, 420px)', height: 'min(86vh, 86vw, 420px)' }} />
        <div className="text-xs font-bold text-white bg-black/50 rounded px-3 py-1">
          {map.land ? 'Island' : <>{'\u{1F3EB}'} School · {'\u{1F697}'} Car Garage</>}{info ? ` · ${info}` : ''} · tap to close
        </div>
      </div>
    );
  }
  return (
    <div className="absolute left-2 top-2 sm:left-3 sm:top-3 z-30 flex flex-col items-start gap-1 pointer-events-auto cursor-pointer" onPointerDown={(e) => { e.stopPropagation(); onToggle(); }}>
      <canvas ref={ref} width={size} height={size} aria-label="Map (tap to open the whole city)" className="rounded-lg border-2 border-slate-300/70 shadow-lg" style={{ width: MAP_SIZE, height: MAP_SIZE }} />
      {info && <div className="text-[11px] sm:text-xs font-bold text-white drop-shadow bg-black/50 rounded px-2 py-0.5">{info}</div>}
    </div>
  );
};

interface StoryHUDProps {
  ui: StoryUiState;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onAdvance: () => void;
  onAttack: () => void;
  onJump: () => void;
  onDodge: () => void;
  onWeapon: (index: number) => void;
  onInteract: () => void;
  /** RUN: on = the hero sprints while he walks (City). */
  onSprint: (on: boolean) => void;
  /** Helicopter UP / DOWN buttons: +1 climb, -1 descend, 0 hover. */
  onLift: (v: number) => void;
  /** Helicopter LAND button. */
  onLand: () => void;
  onSkip: () => void;
  onChoose?: (i: number) => void;
  onExit: () => void;
  /** CHARACTER button (City): swap the hero between Jay and Lena; returns the body now in use. */
  onCharacter?: () => 'male' | 'female' | 'bikini';
  /** The body in use when the HUD appears. */
  heroModel?: 'male' | 'female' | 'bikini';
  onReplay: () => void;
  /** Title of the next story episode (end card shows a Next Story button when set). */
  nextTitle?: string;
  onNext?: () => void;
}

/** Overlay for story mode: letterbox bars, dialogue box, objective, joystick + look zone while the player steers. */
/** One held-down on-screen button (multi-touch safe: each button tracks its own pointer). */
const HoldButton: React.FC<{ label: string; sub: string; className: string; onHold: (down: boolean) => void }> = ({ label, sub, className, onHold }) => {
  const [down, setDown] = useState(false);
  const id = useRef<number | null>(null);
  const set = (d: boolean) => {
    setDown(d);
    onHold(d);
  };
  return (
    <button
      type="button"
      aria-label={sub}
      onPointerDown={(e) => {
        e.preventDefault();
        id.current = e.pointerId;
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        set(true);
      }}
      onPointerUp={(e) => {
        if (id.current === e.pointerId) set(false);
      }}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
      className={`select-none touch-none rounded-2xl border-2 font-extrabold flex flex-col items-center justify-center shadow-lg ${down ? 'scale-95 brightness-125' : ''} ${className}`}
    >
      <span className="text-3xl sm:text-4xl leading-none">{label}</span>
      <span className="text-[10px] sm:text-xs tracking-widest uppercase mt-1">{sub}</span>
    </button>
  );
};

/** Driving pads: LEFT / RIGHT on the left, BRAKE and GAS on the right (they feed the same stick values as the joystick). */
const DrivePads: React.FC<{ onMove: (x: number, y: number) => void }> = ({ onMove }) => {
  const moveRef = useRef(onMove);
  moveRef.current = onMove; // the parent passes a new function every render; the pads must not reset on that
  const pad = useRef({ l: false, r: false, gas: false, brake: false });
  const push = () => {
    const p = pad.current;
    moveRef.current((p.r ? 1 : 0) - (p.l ? 1 : 0), (p.gas ? 1 : 0) - (p.brake ? 1 : 0));
  };
  const hold = (k: 'l' | 'r' | 'gas' | 'brake') => (d: boolean) => {
    pad.current[k] = d;
    push();
  };
  useEffect(() => () => moveRef.current(0, 0), []);
  return (
    <>
      <div className="absolute bottom-4 left-4 sm:bottom-8 sm:left-8 flex gap-3 pointer-events-auto touch-none z-20">
        <HoldButton label={'\u25C0'} sub="Left" onHold={hold('l')} className="w-24 h-24 sm:w-28 sm:h-28 bg-slate-800/80 border-slate-400/70 text-white" />
        <HoldButton label={'\u25B6'} sub="Right" onHold={hold('r')} className="w-24 h-24 sm:w-28 sm:h-28 bg-slate-800/80 border-slate-400/70 text-white" />
      </div>
      <div className="absolute bottom-4 right-4 sm:bottom-8 sm:right-8 flex items-end gap-3 pointer-events-auto touch-none z-20">
        <HoldButton label={'\u25A0'} sub="Brake" onHold={hold('brake')} className="w-20 h-24 sm:w-24 sm:h-28 bg-red-700/80 border-red-300/80 text-white" />
        <HoldButton label={'\u25B2'} sub="Gas" onHold={hold('gas')} className="w-24 h-32 sm:w-28 sm:h-36 bg-emerald-600/80 border-emerald-200/80 text-white" />
      </div>
    </>
  );
};

/**
 * Helicopter controls. The joystick (drawn by the HUD, bottom-left) flies: up/down = forward / back, left/right = turn.
 * Here: UP and DOWN (hold) climb and descend, no button = hover, LAND settles the helicopter on the ground, and the altitude meter.
 * Keyboard: Space = up, Shift or C = down (W/S/A/D fly, handled by the HUD).
 */
const HeliPads: React.FC<{ alt: number; onMove: (x: number, y: number) => void; onLift: (v: number) => void; onLand: () => void }> = ({ alt, onMove, onLift, onLand }) => {
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  const liftRef = useRef(onLift);
  liftRef.current = onLift;
  const pad = useRef({ up: false, down: false });
  const push = () => liftRef.current((pad.current.up ? 1 : 0) - (pad.current.down ? 1 : 0));
  const hold = (k: 'up' | 'down') => (d: boolean) => {
    pad.current[k] = d;
    push();
  };
  useEffect(() => {
    const isDown = (c: string) => c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyC';
    const kd = (e: KeyboardEvent) => {
      if (e.code === 'Space') pad.current.up = true;
      else if (isDown(e.code)) pad.current.down = true;
      else return;
      push();
    };
    const ku = (e: KeyboardEvent) => {
      if (e.code === 'Space') pad.current.up = false;
      else if (isDown(e.code)) pad.current.down = false;
      else return;
      push();
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      moveRef.current(0, 0);
      liftRef.current(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <div className="absolute left-3 bottom-44 sm:bottom-52 px-3 py-1 rounded bg-slate-900/80 border border-sky-400/60 text-sky-200 font-mono font-bold text-sm pointer-events-none z-20">
        ALT {Math.round(alt)} m
      </div>
      <div className="absolute bottom-4 right-4 sm:bottom-8 sm:right-8 flex items-end gap-3 pointer-events-auto touch-none z-20">
        <button
          type="button"
          aria-label="Land"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onLand();
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="select-none touch-none w-20 h-24 sm:w-24 sm:h-28 rounded-2xl border-2 font-extrabold flex flex-col items-center justify-center shadow-lg bg-amber-600/85 border-amber-200/80 text-white active:scale-95"
        >
          <span className="text-3xl sm:text-4xl leading-none">{'\u2B07'}</span>
          <span className="text-[10px] sm:text-xs tracking-widest uppercase mt-1">Land</span>
        </button>
        <HoldButton label={'\u25BC'} sub="Down" onHold={hold('down')} className="w-20 h-24 sm:w-24 sm:h-28 bg-sky-800/85 border-sky-300/80 text-white" />
        <HoldButton label={'\u25B2'} sub="Up" onHold={hold('up')} className="w-24 h-32 sm:w-28 sm:h-36 bg-emerald-600/85 border-emerald-200/80 text-white" />
      </div>
    </>
  );
};

export const StoryHUD: React.FC<StoryHUDProps> = ({ ui, onMove, onLook, onAdvance, onAttack, onJump, onDodge, onWeapon, onInteract, onSprint, onLift, onLand, onSkip, onChoose, onExit, onCharacter, heroModel, onReplay, nextTitle, onNext }) => {
  const [who, setWho] = useState<'male' | 'female' | 'bikini'>(heroModel ?? 'male');
  const lookId = useRef<number | null>(null);
  const last = useRef({ x: 0, y: 0 });
  const keys = useRef(new Set<string>());
  const [weaponsOpen, setWeaponsOpen] = useState(false);
  const [mapBig, setMapBig] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [run, setRun] = useState(false);
  const runRef = useRef({ on: false, set: (_on: boolean) => {} });
  runRef.current = {
    on: run,
    set: (on: boolean) => {
      setRun(on);
      onSprint(on);
    },
  };
  const inFight = !!ui.combat;
  const fightRef = useRef({ weapon: 0 });
  fightRef.current.weapon = ui.combat?.weapon ?? 0;

  // Keyboard steering (WASD / arrows) while in control; Space / Enter advances dialogue
  useEffect(() => {
    const push = () => {
      const k = keys.current;
      const y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      const x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      onMove(x, y);
    };
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') onAdvance();
      if (e.code === 'Space' && ui.controlling) onJump();
      if (e.code === 'KeyE' || e.code === 'KeyF') onInteract();
      if (e.code === 'KeyR') runRef.current.set(!runRef.current.on);
      if (ui.controlling && e.code === 'KeyJ') onAttack();
      if (inFight) {
        if (e.code === 'KeyK' || e.code === 'ShiftLeft') onDodge();
        else if (e.code === 'KeyQ') onWeapon((fightRef.current.weapon + 1) % WEAPONS.length);
      }
      if (!ui.controlling) return;
      keys.current.add(e.code);
      push();
    };
    const up = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
      if (ui.controlling) push();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      keys.current.clear();
    };
  }, [ui.controlling, inFight, onMove, onAdvance, onInteract, onAttack, onJump, onDodge, onWeapon]);

  useEffect(() => {
    if (!inFight) setWeaponsOpen(false);
  }, [inFight]);

  // a finger that vanished without a pointerup (cutscene started mid-drag, system gesture...) must never block the next touch
  useEffect(() => {
    lookId.current = null;
  }, [ui.controlling]);

  const lookDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    lookId.current = e.pointerId; // the newest touch always takes over the look zone
    last.current = { x: e.clientX, y: e.clientY };
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }, []);
  const lookMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookId.current) return;
    onLook(e.clientX - last.current.x, e.clientY - last.current.y);
    last.current = { x: e.clientX, y: e.clientY };
  }, [onLook]);
  const lookUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookId.current) return;
    lookId.current = null;
  }, []);

  const cinematic = !ui.controlling && !ui.end;
  const inCar = !!ui.map?.inCar;
  const inAir = !!ui.map?.air; // flying the helicopter: joystick + UP / DOWN / LAND instead of the car pads
  const onFoot = ui.controlling && !inCar; // attack / jump buttons are for walking, not for driving
  useEffect(() => {
    if (!ui.map) setMapBig(false);
  }, [ui.map]);

  return (
    <div className="absolute inset-0 z-20 overflow-hidden select-none touch-none pointer-events-none">
      {/* Tap anywhere during a cutscene to advance dialogue */}
      {cinematic && <div className="absolute inset-0 pointer-events-auto" onPointerDown={onAdvance} />}
      {ui.controlling && (
        <div className="absolute top-0 right-0 w-1/2 h-full pointer-events-auto touch-none" onPointerDown={lookDown} onPointerMove={lookMove} onPointerUp={lookUp} onPointerCancel={lookUp} onLostPointerCapture={lookUp} />
      )}

      {/* Cinematic letterbox bars */}
      <div className="absolute left-0 right-0 top-0 bg-black transition-all duration-700" style={{ height: cinematic ? '11%' : 0 }} />
      <div className="absolute left-0 right-0 bottom-0 bg-black transition-all duration-700" style={{ height: cinematic ? '11%' : 0 }} />

      {/* Top-right buttons */}
      <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex gap-2 pointer-events-auto z-30">
        {cinematic && (
          <button type="button" onClick={onSkip} className="h-9 px-3 rounded bg-slate-900/80 border border-slate-600/60 text-slate-200 flex items-center gap-1.5 text-xs sm:text-sm cursor-pointer active:scale-95">
            <SkipForward className="w-4 h-4" />
            Skip
          </button>
        )}
        {!ui.end && (
          <button type="button" aria-label="Exit story" onClick={() => setConfirmExit(true)} className="w-9 h-9 rounded bg-slate-900/80 border border-slate-600/60 text-slate-200 flex items-center justify-center cursor-pointer active:scale-95">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Cash, wanted stars, delivery job */}
      {ui.world && (
        <div className="absolute top-14 sm:top-16 right-2 sm:right-3 flex flex-col items-end gap-1 pointer-events-none select-none">
          <div className="px-3 py-1 rounded bg-slate-900/80 border border-emerald-400/60 text-emerald-300 font-mono font-bold text-sm sm:text-base">${ui.world.cash}</div>
          <div className={`px-2 py-0.5 rounded bg-slate-900/80 text-base sm:text-lg tracking-widest ${ui.world.stars > 0 && ui.world.hot ? 'animate-pulse text-red-400' : 'text-yellow-300'}`}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={i < ui.world!.stars ? '' : 'opacity-25'}>{'\u2605'}</span>
            ))}
          </div>
          {ui.world.job && <div className="px-2 py-0.5 rounded bg-amber-500/90 text-slate-900 font-bold text-xs sm:text-sm">{ui.world.job}</div>}
          {ui.world.race && <div className="px-2 py-0.5 rounded bg-red-600/90 text-white font-bold text-xs sm:text-sm">{'\u{1F3C1}'} {ui.world.race.text}</div>}
          {ui.world.rain && <div className="px-2 py-0.5 rounded bg-slate-900/70 text-sky-200 text-xs">{'\u{1F327}'} Rain</div>}
        </div>
      )}

      {/* Street race: the countdown, GO!, lap and the result in the middle of the screen */}
      {ui.world?.race?.banner && (
        <div className="absolute top-1/4 left-0 right-0 flex justify-center pointer-events-none select-none">
          <div className="px-6 py-2 rounded-lg bg-slate-900/70 text-white font-black tracking-widest text-4xl sm:text-6xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">{ui.world.race.banner}</div>
        </div>
      )}

      {/* Time of day */}
      {ui.clock && (
        <div className="absolute top-2 sm:top-3 px-3 py-1.5 rounded bg-slate-900/80 border border-amber-300/50 text-amber-200 font-mono text-xs sm:text-sm" style={{ left: ui.map ? `calc(${MAP_SIZE} + 1.5rem)` : undefined }}>
          🕗 {ui.clock}
        </div>
      )}

      {/* Character switch: Jay <-> Lena (City, on foot) */}
      {onCharacter && ui.map && ui.controlling && !(ui.roam && ui.roam.inCar) && (
        <button
          type="button"
          onClick={() => setWho(onCharacter())}
          className="absolute top-12 sm:top-14 px-3 py-1.5 rounded bg-slate-900/80 border border-sky-300/50 text-sky-100 text-xs sm:text-sm font-bold pointer-events-auto active:scale-95"
          style={{ left: `calc(${MAP_SIZE} + 1.5rem)` }}
        >
          {'\u{1F9CD}'} {who === 'bikini' ? 'Lena (beach)' : who === 'female' ? 'Lena' : 'Jay'} {'\u21C4'}
        </button>
      )}

      {/* Objective banner */}
      {ui.map && (ui.map.land && mapBig ? (
        <WorldMap onClose={() => setMapBig(false)} landmarks={ui.map.landmarks} goals={ui.map.goals} player={{ x: ui.map.x, z: ui.map.z, heading: ui.map.heading, inCar: ui.map.inCar }} />
      ) : (
        <MiniMap map={ui.map} big={mapBig} onToggle={() => setMapBig((b) => !b)} />
      ))}
      {ui.roam && (ui.roam.inCar || ui.roam.canEnter) && (
        <button onClick={onInteract} className={`absolute right-3 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold text-sm sm:text-base shadow-lg pointer-events-auto ${ui.roam.inCar ? 'bottom-44 sm:bottom-52' : 'bottom-28 sm:bottom-32'}`}>
          {ui.roam.inCar ? 'Get out' : 'Get in car'}
        </button>
      )}
      {ui.objective && (
        <div className="absolute top-12 sm:top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded bg-slate-900/80 border border-amber-400/60 text-amber-200 text-xs sm:text-sm font-semibold tracking-wide text-center max-w-[70%]">
          ★ {ui.objective}
        </div>
      )}

      {/* Title card */}
      {ui.title && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <div className="text-cyan-200 tracking-[0.4em] text-xs sm:text-base uppercase drop-shadow-lg">{ui.title.text}</div>
          {ui.title.sub && <div className="text-white text-3xl sm:text-6xl font-extrabold mt-2 drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)]">{ui.title.sub}</div>}
        </div>
      )}

      {/* Toast */}
      {ui.toast && (
        <div className="absolute top-[18%] left-1/2 -translate-x-1/2 px-5 py-2 rounded-full bg-emerald-600/90 text-white font-bold text-sm sm:text-base shadow-lg flex items-center gap-2">
          {ui.toast.icon && ITEM_ICONS[ui.toast.icon] && (
            <img src={ITEM_ICONS[ui.toast.icon]} alt="" className="w-7 h-7 object-contain" style={{ imageRendering: 'pixelated' }} />
          )}
          <span>{ui.toast.text}</span>
        </div>
      )}

      {/* Choice (a story decision) */}
      {ui.choice && (
        <div className="absolute inset-0 flex items-end justify-center pb-[13%] pointer-events-auto z-40">
          <div className="w-[88%] max-w-3xl rounded-lg bg-slate-950/90 border border-slate-500/60 px-4 py-3 sm:px-6 sm:py-4 shadow-xl">
            <div className="text-slate-100 text-sm sm:text-xl mb-3">{ui.choice.prompt}</div>
            <div className="flex flex-col sm:flex-row gap-2">
              {ui.choice.options.map((label, i) => (
                <button key={label} type="button" onClick={() => onChoose?.(i)} className="flex-1 px-4 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold text-sm sm:text-base cursor-pointer active:scale-95">
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Dialogue */}
      {ui.dialogue && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[13%] w-[88%] max-w-3xl rounded-lg bg-slate-950/85 border border-slate-500/60 px-4 py-3 sm:px-6 sm:py-4 shadow-xl">
          <div className="text-cyan-300 font-bold text-xs sm:text-sm tracking-widest uppercase mb-1">{ui.dialogue.name}</div>
          <div className="text-slate-100 text-sm sm:text-xl leading-snug min-h-[2.6em] whitespace-pre-line">{ui.dialogue.text}</div>
          {ui.dialogue.done && <div className="text-right text-slate-400 text-xs animate-pulse">tap ▶</div>}
        </div>
      )}

      {/* Player control: the joystick on foot and in the helicopter, the car pads in a car */}
      {ui.controlling && (!inCar || inAir) && (
        <div className="absolute bottom-3 left-3 sm:bottom-6 sm:left-6 pointer-events-auto touch-none">
          <VirtualJoystick onMove={onMove} />
        </div>
      )}
      {ui.controlling && inCar && !inAir && <DrivePads onMove={onMove} />}
      {ui.controlling && inAir && <HeliPads alt={ui.map?.alt ?? 0} onMove={onMove} onLift={onLift} onLand={onLand} />}

      {/* Exit confirmation: the cross never ends the game by accident */}
      {confirmExit && (
        <div className="absolute inset-0 z-40 bg-black/60 flex items-center justify-center pointer-events-auto">
          <div className="bg-slate-900 border border-slate-500 rounded-xl px-6 py-5 text-center max-w-xs">
            <div className="text-white text-lg font-bold mb-1">Leave the game?</div>
            <div className="text-slate-300 text-sm mb-4">Your progress in this run will be lost.</div>
            <div className="flex gap-3 justify-center">
              <button type="button" onClick={() => setConfirmExit(false)} className="px-5 py-2 rounded bg-emerald-600 text-white font-bold cursor-pointer active:scale-95">Keep playing</button>
              <button type="button" onClick={() => { setConfirmExit(false); onExit(); }} className="px-5 py-2 rounded bg-slate-700 border border-slate-500 text-slate-100 font-bold cursor-pointer active:scale-95">Leave</button>
            </div>
          </div>
        </div>
      )}


      {/* Combat HUD */}
      {ui.combat && (
        <>
          <style>{'@keyframes mmHurt{from{opacity:.55}to{opacity:0}}'}</style>
          {ui.combat.hurt > 0 && <div key={ui.combat.hurt} className="absolute inset-0 bg-red-600 pointer-events-none" style={{ opacity: 0, animation: 'mmHurt .4s ease-out' }} />}
          {/* hero health */}
          <div className="absolute left-2 sm:left-3 w-40 sm:w-56" style={{ top: ui.map ? `calc(${MAP_SIZE} + 1.25rem)` : '3rem' }}>
            <div className="text-[10px] sm:text-xs font-bold text-white drop-shadow mb-0.5">❤ {Math.ceil(ui.combat.heroHp)} / {ui.combat.heroMax}</div>
            <div className="h-3 sm:h-4 rounded bg-slate-900/80 border border-slate-500/70 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-red-600 to-rose-400 transition-[width] duration-150" style={{ width: `${(100 * ui.combat.heroHp) / ui.combat.heroMax}%` }} />
            </div>
          </div>
          {/* foe health */}
          <div className="absolute top-[5.5rem] sm:top-16 left-1/2 -translate-x-1/2 w-[46%] max-w-xs flex flex-col gap-1.5">
            {ui.combat.foes.map((f, i) => (
              <div key={i} className={f.hp <= 0 ? 'opacity-40' : ''}>
                <div className="text-[10px] sm:text-xs font-bold text-white text-center drop-shadow">{f.name}</div>
                <div className="h-2.5 sm:h-3 rounded bg-slate-900/80 border border-slate-500/70 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-purple-600 to-fuchsia-400 transition-[width] duration-150" style={{ width: `${(100 * f.hp) / f.max}%` }} />
                </div>
              </div>
            ))}
          </div>
          {/* weapon picker */}
          <div className="absolute right-3 bottom-40 sm:bottom-48 z-30 flex flex-col items-end gap-1.5 pointer-events-auto">
            {weaponsOpen && (
              <div className="flex flex-col gap-1 p-1.5 rounded bg-slate-950/90 border border-slate-500/70">
                {WEAPONS.map((w, i) => (
                  <button
                    key={w.name}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onWeapon(i);
                      setWeaponsOpen(false);
                    }}
                    className={`flex items-center gap-2 px-2 py-1 rounded text-xs sm:text-sm text-left cursor-pointer ${i === ui.combat!.weapon ? 'bg-amber-500/80 text-black font-bold' : 'bg-slate-800/80 text-slate-100'}`}
                  >
                    {w.url ? <img src={w.url} alt="" className="w-5 h-5 object-contain" style={{ imageRendering: 'pixelated' }} /> : <span className="w-5 text-center">⚔</span>}
                    {w.name}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              aria-label="Choose weapon"
              onPointerDown={(e) => {
                e.stopPropagation();
                setWeaponsOpen((o) => !o);
              }}
              className="h-10 px-3 rounded bg-slate-900/85 border border-amber-400/70 text-amber-200 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer active:scale-95"
            >
              {WEAPONS[ui.combat.weapon]?.url ? <img src={WEAPONS[ui.combat.weapon].url!} alt="" className="w-5 h-5 object-contain" style={{ imageRendering: 'pixelated' }} /> : <span>⚔</span>}
              {WEAPONS[ui.combat.weapon]?.name}
            </button>
          </div>
        </>
      )}

      {/* Attack, Jump (and Dodge in a fight): whenever the player walks */}
      {onFoot && (
        <div className="absolute right-3 bottom-4 sm:right-6 sm:bottom-6 z-30 flex items-end gap-3 pointer-events-auto touch-none">
          {ui.combat && (
            <button
              type="button"
              aria-label="Dodge"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onDodge();
              }}
              className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-sky-700/85 border-2 border-sky-300 text-white text-[11px] font-bold cursor-pointer active:scale-90 overflow-hidden"
            >
              <span className="absolute left-0 right-0 bottom-0 bg-black/55" style={{ height: `${ui.combat.dodge * 100}%` }} />
              <span className="relative">DODGE</span>
            </button>
          )}
          {!ui.combat && (
            <button
              type="button"
              aria-label="Run"
              aria-pressed={run}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                runRef.current.set(!runRef.current.on);
              }}
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 text-[11px] font-extrabold cursor-pointer active:scale-90 ${run ? 'bg-amber-500 border-amber-200 text-slate-900' : 'bg-slate-700/90 border-slate-300 text-white'}`}
            >
              RUN
            </button>
          )}
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onJump();
            }}
            className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-emerald-700/90 border-2 border-emerald-300 text-white text-[11px] font-extrabold cursor-pointer active:scale-90"
          >
            JUMP
          </button>
          <button
            type="button"
            aria-label="Attack"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onAttack();
            }}
            className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-red-700/90 border-2 border-red-300 text-white text-sm font-extrabold cursor-pointer active:scale-90 overflow-hidden"
          >
            {ui.combat && <span className="absolute left-0 right-0 bottom-0 bg-black/55" style={{ height: `${ui.combat.atk * 100}%` }} />}
            <span className="relative">ATTACK</span>
          </button>
        </div>
      )}

      {/* End card */}
      {ui.end && (
        <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center gap-3 px-6 pointer-events-auto">
          <div className="text-white text-3xl sm:text-5xl font-extrabold">{ui.end.text}</div>
          {ui.end.sub && <div className="text-slate-300 text-sm sm:text-lg">{ui.end.sub}</div>}
          <div className="flex flex-col sm:flex-row gap-3 mt-4">
            {nextTitle && onNext && (
              <button type="button" onClick={onNext} className="px-6 py-3 rounded bg-gradient-to-r from-emerald-500 to-cyan-600 text-white font-bold tracking-wider uppercase cursor-pointer active:scale-95">
                Next Story
                <span className="block text-xs font-medium normal-case tracking-normal opacity-90">{nextTitle}</span>
              </button>
            )}
            <button type="button" onClick={onReplay} className="px-6 py-3 rounded bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold tracking-wider uppercase cursor-pointer active:scale-95">
              Play Again
            </button>
            <button type="button" onClick={onExit} className="px-6 py-3 rounded bg-slate-800 border border-slate-600 text-slate-200 font-bold tracking-wider uppercase cursor-pointer active:scale-95">
              Main Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
