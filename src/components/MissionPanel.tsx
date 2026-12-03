/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export interface MissionItem {
  id: string;
  title: string;
  sub: string;
}

interface MissionPanelProps {
  /** Text of the current objective (shown on the banner while a mission is on). */
  objective: string | null;
  /** True while the player is in free roam (no mission): the banner is hidden then. */
  freeRoam: boolean;
  /** The panel only shows while the player steers the hero (not in cut-scenes or on the end card). */
  controlling: boolean;
  missions: MissionItem[];
  /** Episode id of the mission that was picked (highlighted in the list), or null. */
  currentId: string | null;
  /** The player picked a mission in "Choose a mission". */
  onChoose: (id: string) => void;
  /** "Close mission": give the mission up and go back to free roam. */
  onCloseMission: () => void;
}

/**
 * City missions are optional: this draws the mission banner with a "Close mission" cross, and a "Missions" button that opens
 * "Choose a mission". It replaces the old fixed objective banner of StoryHUD (App.tsx passes `objective: null` to the HUD).
 */
export const MissionPanel: React.FC<MissionPanelProps> = ({ objective, freeRoam, controlling, missions, currentId, onChoose, onCloseMission }) => {
  const [open, setOpen] = useState(false);

  // a cut-scene or the end card must never leave the list open
  useEffect(() => {
    if (!controlling) setOpen(false);
  }, [controlling]);

  if (!controlling) return null;
  const showBanner = !!objective && !freeRoam;

  return (
    <div className="absolute inset-0 z-30 pointer-events-none">
      {/* Mission banner (with Close mission) and the Missions button */}
      <div className="absolute top-12 sm:top-3 left-1/2 -translate-x-1/2 max-w-[70%] flex items-center gap-2 pointer-events-auto">
        {showBanner && (
          <div className="flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded bg-slate-900/80 border border-amber-400/60 text-amber-200 text-xs sm:text-sm font-semibold tracking-wide">
            <span className="text-center">★ {objective}</span>
            <button
              type="button"
              aria-label="Close mission"
              title="Close mission"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onCloseMission();
              }}
              className="shrink-0 w-7 h-7 rounded bg-slate-700/90 border border-slate-400/70 text-slate-100 flex items-center justify-center cursor-pointer active:scale-90"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <button
          type="button"
          aria-label="Choose a mission"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setOpen(true);
          }}
          className="shrink-0 h-9 px-3 rounded bg-amber-500/90 border border-amber-200 text-slate-900 text-xs sm:text-sm font-extrabold cursor-pointer active:scale-95"
        >
          Missions
        </button>
      </div>

      {/* Choose a mission */}
      {open && (
        <div className="absolute inset-0 z-40 bg-black/60 flex items-center justify-center pointer-events-auto" onPointerDown={() => setOpen(false)}>
          <div className="w-[88%] max-w-sm max-h-[92%] overflow-y-auto bg-slate-900 border border-slate-500 rounded-xl px-5 py-4" onPointerDown={(e) => e.stopPropagation()}>
            <div className="text-white text-lg font-bold text-center mb-3">Choose a mission</div>
            <div className="flex flex-col gap-2">
              {missions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setOpen(false);
                    onChoose(m.id);
                  }}
                  className={`px-4 py-2.5 rounded text-left cursor-pointer active:scale-95 border ${m.id === currentId ? 'bg-amber-500/90 border-amber-200 text-slate-900' : 'bg-slate-800 border-slate-600 text-slate-100'}`}
                >
                  <div className="text-xs font-bold tracking-widest uppercase opacity-80">{m.title}</div>
                  <div className="text-sm sm:text-base font-bold">{m.sub}</div>
                </button>
              ))}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setOpen(false);
                  onCloseMission();
                }}
                className="px-4 py-2.5 rounded text-left cursor-pointer active:scale-95 border bg-emerald-700/90 border-emerald-300 text-white"
              >
                <div className="text-xs font-bold tracking-widest uppercase opacity-80">No mission</div>
                <div className="text-sm sm:text-base font-bold">Free roam</div>
              </button>
            </div>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setOpen(false);
              }}
              className="mt-3 w-full px-4 py-2 rounded bg-slate-700 border border-slate-500 text-slate-100 font-bold cursor-pointer active:scale-95"
            >
              Back
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
