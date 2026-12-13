/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import type { PlaceUi } from '../story/CityDirector';

/**
 * The USE button of a City place (Hospital, Police Station, Clothing Store, Safe House; cityPlaces.ts). It shows while the hero stands in the
 * glowing ring in front of the door: the name of the place and what tapping does ("Treatment $30", "Pay the fine $200" ...). When the action
 * would do nothing (already healthy, not wanted, not enough cash) the button is grey and `why` says why; tapping it still shows that message.
 */
export const PlaceButton: React.FC<{ place: PlaceUi | null; onUse: () => void }> = ({ place, onUse }) => {
  if (!place) return null;
  return (
    <div className="pointer-events-none absolute bottom-24 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1 sm:bottom-28">
      <div className="rounded bg-slate-900/80 px-3 py-0.5 text-[11px] font-extrabold tracking-[0.2em] text-cyan-200 sm:text-xs">{place.label.toUpperCase()}</div>
      <button
        type="button"
        aria-label={place.text}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onUse();
        }}
        className={`pointer-events-auto rounded-xl border-2 px-6 py-3 text-sm font-extrabold shadow-lg active:scale-95 sm:text-base ${place.ok ? 'border-amber-200 bg-amber-500 text-slate-900' : 'border-slate-500 bg-slate-700/90 text-slate-300'}`}
      >
        {place.text}
      </button>
      {!place.ok && place.why && <div className="rounded bg-slate-900/80 px-2 py-0.5 text-[11px] text-rose-300 sm:text-xs">{place.why}</div>}
    </div>
  );
};
