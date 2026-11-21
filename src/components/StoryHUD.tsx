/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SkipForward, X } from 'lucide-react';
import { VirtualJoystick } from './VirtualJoystick';
import { ITEM_ICONS, WEAPONS } from '../game/Skins';
import { CombatUi } from '../story/Combat';
import type { MapUi, GarageUi } from '../story/StoryDirector';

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
  garage: GarageUi | null;
  roam: { inCar: boolean; canEnter: boolean } | null;
}

/** GTA-style minimap: roads and buildings of the city, the car (arrow, always pointing up) and the mission markers. */
const MiniMap: React.FC<{ map: MapUi }> = ({ map }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const S = c.width;
    const view = 60; // metres shown from the centre to an edge
    const k = S / 2 / view;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#1b2430';
    g.fillRect(0, 0, S, S);
    // rotate so the car's forward direction points up the screen
    g.translate(S / 2, S / 2);
    g.rotate(map.heading);
    g.translate(-map.x * k, -map.z * k);
    g.fillStyle = '#3a4352';
    for (const r of map.roads) g.fillRect(r[0] * k, r[1] * k, (r[2] - r[0]) * k, (r[3] - r[1]) * k);
    g.fillStyle = '#2b3442';
    for (const b of map.buildings) g.fillRect(b[0] * k, b[1] * k, (b[2] - b[0]) * k, (b[3] - b[1]) * k);
    for (const m of map.goals) {
      if (m.done) continue;
      g.fillStyle = m.current ? '#facc15' : '#8a7a2a';
      g.beginPath();
      g.arc(m.x * k, m.z * k, m.current ? 7 : 4, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // the car
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(S / 2, S / 2 - 9);
    g.lineTo(S / 2 + 6, S / 2 + 7);
    g.lineTo(S / 2, S / 2 + 3);
    g.lineTo(S / 2 - 6, S / 2 + 7);
    g.closePath();
    g.fill();
    // pointer to the current goal when it is off the map
    const cur = map.goals.find((m) => m.current);
    if (cur) {
      const dx = cur.x - map.x;
      const dz = cur.z - map.z;
      const rx = dx * Math.cos(map.heading) - dz * Math.sin(map.heading);
      const rz = dx * Math.sin(map.heading) + dz * Math.cos(map.heading);
      if (Math.hypot(rx, rz) * k > S / 2 - 8) {
        const a = Math.atan2(rz, rx);
        g.fillStyle = '#facc15';
        g.beginPath();
        g.arc(S / 2 + Math.cos(a) * (S / 2 - 8), S / 2 + Math.sin(a) * (S / 2 - 8), 5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }, [map]);
  const cur = map.goals.find((m) => m.current);
  const dist = cur ? Math.round(Math.hypot(cur.x - map.x, cur.z - map.z)) : 0;
  return (
    <div className="absolute right-2 top-14 sm:top-16 pointer-events-none flex flex-col items-center gap-1">
      <canvas ref={ref} width={150} height={150} className="rounded-full border-2 border-slate-300/70 shadow-lg" style={{ width: 'min(30vw, 150px)', height: 'min(30vw, 150px)' }} />
      <div className="text-[11px] sm:text-xs font-bold text-white drop-shadow bg-black/50 rounded px-2 py-0.5">{Math.round(Math.abs(map.speed) * 3.6)} km/h{cur ? ` · ${dist} m` : ''}</div>
    </div>
  );
};

interface StoryHUDProps {
  ui: StoryUiState;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onAdvance: () => void;
  onAttack: () => void;
  onDodge: () => void;
  onWeapon: (index: number) => void;
  onGaragePaint: (colorIndex: number) => void;
  onGarageChoose: () => void;
  onInteract: () => void;
  onSkip: () => void;
  onExit: () => void;
  onReplay: () => void;
  /** Title of the next story episode (end card shows a Next Story button when set). */
  nextTitle?: string;
  onNext?: () => void;
}

/** Overlay for story mode: letterbox bars, dialogue box, objective, joystick + look zone while the player steers. */
export const StoryHUD: React.FC<StoryHUDProps> = ({ ui, onMove, onLook, onAdvance, onAttack, onDodge, onWeapon, onGaragePaint, onGarageChoose, onInteract, onSkip, onExit, onReplay, nextTitle, onNext }) => {
  const lookId = useRef<number | null>(null);
  const last = useRef({ x: 0, y: 0 });
  const keys = useRef(new Set<string>());
  const [weaponsOpen, setWeaponsOpen] = useState(false);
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
      if (e.code === 'KeyE' || e.code === 'KeyF') onInteract();
      if (inFight) {
        if (e.code === 'KeyJ') onAttack();
        else if (e.code === 'KeyK' || e.code === 'ShiftLeft') onDodge();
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
  }, [ui.controlling, inFight, onMove, onAdvance, onInteract, onAttack, onDodge, onWeapon]);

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
          <button type="button" aria-label="Exit story" onClick={onExit} className="w-9 h-9 rounded bg-slate-900/80 border border-slate-600/60 text-slate-200 flex items-center justify-center cursor-pointer active:scale-95">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Time of day */}
      {ui.clock && (
        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 px-3 py-1.5 rounded bg-slate-900/80 border border-amber-300/50 text-amber-200 font-mono text-xs sm:text-sm">
          🕗 {ui.clock}
        </div>
      )}

      {/* Objective banner */}
      {ui.map && <MiniMap map={ui.map} />}
      {ui.roam && (ui.roam.inCar || ui.roam.canEnter) && (
        <button onClick={onInteract} className="absolute bottom-4 right-3 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold text-sm sm:text-base shadow-lg pointer-events-auto">
          {ui.roam.inCar ? 'Get out' : 'Get in car'}
        </button>
      )}
      {ui.garage && (
        <div className="absolute bottom-3 right-2 w-[min(46vw,260px)] rounded-lg bg-slate-900/85 border border-amber-400/60 p-2 sm:p-3 text-white pointer-events-auto select-none">
          {ui.garage.near === null ? (
            <div className="text-xs sm:text-sm text-slate-200">Walk up to a car to look at it, repaint it and choose it.</div>
          ) : (
            <>
              <div className="font-bold text-amber-200 text-sm sm:text-base">{ui.garage.name}</div>
              <div className="text-[11px] sm:text-xs text-slate-300 mb-2">{ui.garage.desc}</div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {ui.garage.colors.map((c, i) => (
                  <button
                    key={c}
                    aria-label={'Paint colour ' + (i + 1)}
                    onClick={() => onGaragePaint(i)}
                    className={'w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 ' + (ui.garage!.color === c ? 'border-white scale-110' : 'border-slate-500')}
                    style={{ backgroundColor: '#' + c.toString(16).padStart(6, '0') }}
                  />
                ))}
              </div>
              <button onClick={onGarageChoose} className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold text-xs sm:text-sm">
                Choose this car
              </button>
            </>
          )}
        </div>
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

      {/* Dialogue */}
      {ui.dialogue && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[13%] w-[88%] max-w-3xl rounded-lg bg-slate-950/85 border border-slate-500/60 px-4 py-3 sm:px-6 sm:py-4 shadow-xl">
          <div className="text-cyan-300 font-bold text-xs sm:text-sm tracking-widest uppercase mb-1">{ui.dialogue.name}</div>
          <div className="text-slate-100 text-sm sm:text-xl leading-snug min-h-[2.6em] whitespace-pre-line">{ui.dialogue.text}</div>
          {ui.dialogue.done && <div className="text-right text-slate-400 text-xs animate-pulse">tap ▶</div>}
        </div>
      )}

      {/* Player control */}
      {ui.controlling && (
        <div className="absolute bottom-3 left-3 sm:bottom-6 sm:left-6 pointer-events-auto touch-none">
          <VirtualJoystick onMove={onMove} />
        </div>
      )}


      {/* Combat HUD */}
      {ui.combat && (
        <>
          <style>{'@keyframes mmHurt{from{opacity:.55}to{opacity:0}}'}</style>
          {ui.combat.hurt > 0 && <div key={ui.combat.hurt} className="absolute inset-0 bg-red-600 pointer-events-none" style={{ opacity: 0, animation: 'mmHurt .4s ease-out' }} />}
          {/* hero health */}
          <div className="absolute top-12 left-2 sm:top-14 sm:left-3 w-40 sm:w-56">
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
          {/* attack + dodge */}
          <div className="absolute right-3 bottom-4 sm:right-6 sm:bottom-6 z-30 flex items-end gap-3 pointer-events-auto touch-none">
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
              <span className="absolute left-0 right-0 bottom-0 bg-black/55" style={{ height: `${ui.combat.atk * 100}%` }} />
              <span className="relative">ATTACK</span>
            </button>
          </div>
        </>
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
