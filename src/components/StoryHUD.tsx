/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { SkipForward, X } from 'lucide-react';
import { VirtualJoystick } from './VirtualJoystick';
import { ITEM_ICONS } from '../game/Skins';

export interface StoryUiState {
  dialogue: { name: string; text: string; done: boolean } | null;
  objective: string | null;
  controlling: boolean;
  title: { text: string; sub?: string } | null;
  toast: { text: string; icon?: string } | null;
  clock: string | null;
  end: { text: string; sub?: string } | null;
}

interface StoryHUDProps {
  ui: StoryUiState;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onAdvance: () => void;
  onSkip: () => void;
  onExit: () => void;
  onReplay: () => void;
  /** Title of the next story episode (end card shows a Next Story button when set). */
  nextTitle?: string;
  onNext?: () => void;
}

/** Overlay for story mode: letterbox bars, dialogue box, objective, joystick + look zone while the player steers. */
export const StoryHUD: React.FC<StoryHUDProps> = ({ ui, onMove, onLook, onAdvance, onSkip, onExit, onReplay, nextTitle, onNext }) => {
  const lookId = useRef<number | null>(null);
  const last = useRef({ x: 0, y: 0 });
  const keys = useRef(new Set<string>());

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
  }, [ui.controlling, onMove, onAdvance]);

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
