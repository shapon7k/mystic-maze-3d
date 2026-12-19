/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createPortal } from 'react-dom';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mapScale, mapToWorld, worldToMap, type MapView } from '../world/mapCoords';
import { WORLD } from '../world';
import { MAP_LEGEND, buildMarkers, markerAt, type MapGoal, type MapMarker } from './mapMarkers';
import { centreOn, getWaypoint, initialView, limitView, panBy, pinch, scaleBar, setWaypoint, subscribeWaypoint, toggleWaypoint, zoomAt, type Waypoint } from './mapController';
import { mapCanvasSize, renderWorldMap, type RenderCtx } from './mapRender';

/**
 * THE FULL-SCREEN 2D MAP (session S10 of Docs/city-map-plan.md). A dark overlay with the island drawn once into an offscreen picture
 * (mapRender.ts) that is panned (mouse drag, one finger) and zoomed (wheel, pinch, + / - buttons) as an image; on top of it the markers, the
 * waypoint and the live player arrow. Tap a marker or any place: its name, the distance and a "Set waypoint" / "Remove waypoint" button.
 * ESC, the X button or the "Close" button close it. The waypoint lives in mapController.ts (the minimap and the world beam read it too).
 */

export interface WorldMapProps {
  onClose: () => void;
  landmarks: readonly { id: string; label: string; x: number; z: number; icon: string }[];
  goals: readonly MapGoal[];
  /** The live position and heading (as in `MapUi`: forward = (-sin h, -cos h)). */
  player: { x: number; z: number; heading: number; inCar: boolean };
}

let picture: HTMLCanvasElement | null = null;
/** The offscreen picture of the island, drawn once per page. */
function worldPicture(): HTMLCanvasElement {
  if (picture) return picture;
  const size = mapCanvasSize();
  const c = document.createElement('canvas');
  c.width = size.width;
  c.height = size.height;
  const g = c.getContext('2d');
  if (g) renderWorldMap(g as unknown as RenderCtx, size);
  picture = c;
  return c;
}

const fmtM = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`);

export const WorldMap: React.FC<WorldMapProps> = ({ onClose, landmarks, goals, player }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 800, h: 480 });
  const [view, setView] = useState<MapView>(() => initialView(800, 480));
  const [selected, setSelected] = useState<MapMarker | null>(null);
  const [wp, setWp] = useState<Waypoint | null>(getWaypoint());
  const pointers = useRef(new Map<number, [number, number]>());
  const moved = useRef(0);
  const markers = useMemo(() => buildMarkers(landmarks, goals, wp), [landmarks, goals, wp]);

  useEffect(() => subscribeWaypoint(setWp), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // the box follows the window; the view keeps its centre and zoom
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const apply = () => {
      const w = Math.max(200, el.clientWidth);
      const h = Math.max(200, el.clientHeight);
      setBox({ w, h });
      setView((v) => limitView({ ...v, width: w, height: h }));
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // first open: zoom on the player, as the game map does
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) return;
    first.current = false;
    setView((v) => centreOn(v, player.x, player.z, 2.2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(box.w * dpr);
    c.height = Math.round(box.h * dpr);
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b1220';
    g.fillRect(0, 0, box.w, box.h);
    const s = mapScale(view);
    const [x0, y0] = worldToMap(WORLD.minX, WORLD.minZ, view);
    g.imageSmoothingEnabled = true;
    g.drawImage(worldPicture(), x0, y0, WORLD.width * s, WORLD.depth * s);
    // markers
    const r = 13;
    const drawn = selected && selected.id === 'point' ? [...markers, selected] : markers;
    for (const m of drawn) {
      const [px, py] = worldToMap(m.x, m.z, view);
      if (px < -20 || py < -20 || px > box.w + 20 || py > box.h + 20) continue;
      const sel = selected?.id === m.id;
      g.fillStyle = m.kind === 'waypoint' ? '#ef4444' : m.kind === 'mission' ? '#facc15' : '#0f172a';
      g.strokeStyle = sel ? '#ffffff' : m.kind === 'mission' ? '#92400e' : '#fde68a';
      g.lineWidth = sel ? 3 : 2;
      g.beginPath();
      g.arc(px, py, sel ? r + 2 : r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.font = `${r + 1}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = m.kind === 'mission' ? '#422006' : '#fff';
      g.fillText(m.icon, px, py + 1);
      if (view.zoom >= 2 || sel) {
        g.font = 'bold 12px sans-serif';
        g.textBaseline = 'top';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(0,0,0,0.85)';
        g.strokeText(m.label, px, py + r + 3);
        g.fillStyle = '#fef3c7';
        g.fillText(m.label, px, py + r + 3);
      }
    }
    // the player: a white arrow
    const [ax, ay] = worldToMap(player.x, player.z, view);
    g.save();
    g.translate(ax, ay);
    g.rotate(-player.heading);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#0f172a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -13);
    g.lineTo(9, 10);
    g.lineTo(0, 5);
    g.lineTo(-9, 10);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }, [view, box, markers, selected, player]);

  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const rc = ref.current!.getBoundingClientRect();
    return [e.clientX - rc.left, e.clientY - rc.top];
  };
  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    if (pointers.current.size === 1) moved.current = 0;
    else moved.current = 99;
  };
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const now = local(e);
    if (pointers.current.size === 1) {
      moved.current += Math.abs(now[0] - prev[0]) + Math.abs(now[1] - prev[1]);
      setView((v) => panBy(v, now[0] - prev[0], now[1] - prev[1]));
    } else if (pointers.current.size === 2) {
      const others = [...pointers.current.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
      const other = others[0];
      setView((v) => pinch(v, [prev, other], [now, other]));
    }
    pointers.current.set(e.pointerId, now);
  };
  const onUp = (e: React.PointerEvent) => {
    const had = pointers.current.has(e.pointerId);
    pointers.current.delete(e.pointerId);
    if (!had || moved.current > 8 || pointers.current.size > 0) return;
    // a tap: a marker, or any place of the island
    const [mx, my] = local(e);
    const hit = markerAt(markers, mx, my, view);
    if (hit) {
      setSelected(hit);
      return;
    }
    const [wx, wz] = mapToWorld(mx, my, view);
    if (wx < WORLD.minX || wx > WORLD.maxX || wz < WORLD.minZ || wz > WORLD.maxZ) setSelected(null);
    else setSelected({ id: 'point', kind: 'place', label: 'Selected location', x: wx, z: wz, icon: '\u{1F4CD}' });
  };
  const onWheel = (e: React.WheelEvent) => {
    const [mx, my] = local(e);
    setView((v) => zoomAt(v, mx, my, e.deltaY < 0 ? 1.2 : 1 / 1.2));
  };
  const zoomBy = useCallback((f: number) => setView((v) => zoomAt(v, v.width / 2, v.height / 2, f)), []);

  const bar = scaleBar(view);
  const dist = selected ? Math.hypot(selected.x - player.x, selected.z - player.z) : 0;
  const wpHere = !!(selected && wp && Math.hypot(wp.x - selected.x, wp.z - selected.z) <= 14);
  const toggle = () => {
    if (!selected) return;
    setWaypoint(toggleWaypoint(wp, selected.x, selected.z));
  };
  const btn = 'pointer-events-auto w-11 h-11 rounded-lg bg-slate-900/85 border border-slate-400/60 text-white text-xl font-bold active:bg-slate-700 select-none';

  // a portal to <body>: the game HUD has its own stacking order and look-pad that would take the touches
  return createPortal(
    <div className="fixed inset-0 bg-slate-950/95" style={{ zIndex: 1000 }} role="dialog" aria-label="Map">
      <div ref={wrap} className="absolute inset-0">
        <canvas
          ref={ref}
          style={{ width: '100%', height: '100%', touchAction: 'none', cursor: 'grab' }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={onWheel}
        />
      </div>
      <div className="pointer-events-none absolute inset-0">
        {/* compass: north is up */}
        <div className="absolute top-3 left-3 w-11 h-11 rounded-full bg-slate-900/85 border border-slate-400/60 flex items-center justify-center text-red-400 font-bold text-lg" aria-label="North is up">N</div>
        <button className={`${btn} absolute top-3 right-3`} onClick={onClose} aria-label="Close map">✕</button>
        <div className="absolute top-3 right-16 flex flex-col gap-2">
          <button className={btn} onClick={() => zoomBy(1.5)} aria-label="Zoom in">+</button>
          <button className={btn} onClick={() => zoomBy(1 / 1.5)} aria-label="Zoom out">−</button>
          <button className={btn} onClick={() => setView((v) => centreOn(v, player.x, player.z))} aria-label="Find me">➤</button>
        </div>
        {/* legend */}
        <div className="absolute bottom-3 left-3 rounded-lg bg-slate-900/85 border border-slate-400/60 px-2.5 py-1.5 text-xs text-slate-100">
          {MAP_LEGEND.map((l) => (
            <div key={l.label} className="flex items-center gap-1.5 leading-5">
              <span className="w-5 text-center">{l.icon}</span>
              <span>{l.label}</span>
            </div>
          ))}
        </div>
        {/* scale bar */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs text-slate-100 text-center">
          <div style={{ width: bar.pixels }} className="border-b-2 border-x-2 border-slate-100 h-1.5 mx-auto" />
          <div className="mt-0.5 drop-shadow">{fmtM(bar.metres)}</div>
        </div>
        {/* selected place */}
        {selected && (
          <div className="pointer-events-auto absolute bottom-3 right-3 w-60 rounded-lg bg-slate-900/92 border border-amber-300/60 p-3 text-slate-100">
            <div className="flex items-start gap-2">
              <span className="text-xl leading-none">{selected.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-amber-200 truncate">{selected.label}</div>
                <div className="text-xs text-slate-300">{fmtM(dist)} away</div>
              </div>
              <button className="text-slate-400 text-lg leading-none" onClick={() => setSelected(null)} aria-label="Close place panel">×</button>
            </div>
            <button className="mt-2 w-full py-1.5 rounded bg-red-500/90 active:bg-red-600 font-bold text-sm" onClick={toggle}>
              {wpHere ? 'Remove waypoint' : 'Set waypoint'}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default WorldMap;
