/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Activity, ArrowLeft, Car, Play, RotateCcw, Shirt, Square, User } from 'lucide-react';
import type { LobbyStage } from '../story/LobbyStage';
import type { HumanLook, HumanModelKind } from '../story/HumanModel';
import { CAR_STYLES, type CarStyle } from '../story/CarModels';
import { HERO_MODELS, HERO_ORDER, getHeroModel, saveHeroModel } from '../story/heroChoice';
import { LOBBY_ANIMS, LOBBY_ANIM_GROUPS, type LobbyAnim } from '../story/lobbyAnimations';
import { BOTTOM_COLORS, CAR_COLORS, HAIR_COLORS, TOP_COLORS, getCarChoice, getHeroLook, setCarChoice, setHeroLook, type CarChoice } from '../story/profile';

/**
 * The Lobby, like the profile screen of a battle-royale game: the player's character stands on a podium (3D, LobbyStage) and the panel
 * on the right changes it. CHARACTER picks who is played (Jay, Lena, Lena in her beach outfit), OUTFIT dresses that character (top,
 * bottom, hair), ANIM shows the character's animations (walk, run, fight moves and the NPC animations: tap one and it plays on the
 * podium until you tap STOP), CAR picks the player's own car (style and paint). Every change is shown at once and saved (profile.ts);
 * PLAY starts the City with it. Drag anywhere on the podium side to turn the model.
 */

type Tab = 'character' | 'outfit' | 'anim' | 'car';

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
const CAR_NAMES: Record<CarStyle, string> = { sedan: 'Sedan', sports: 'Sports', suv: 'SUV', pickup: 'Pickup' };
const WHO_COLOR: Record<HumanModelKind, string> = { male: '#38bdf8', female: '#f472b6', bikini: '#fb923c' };

/** A colour dot. `color` undefined = the model's own colour (drawn crossed out). */
const Swatch: React.FC<{ color?: number; selected: boolean; label: string; onPick: () => void }> = ({ color, selected, label, onPick }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onPick}
    className={`h-6 w-6 shrink-0 rounded-full border-2 transition-transform lg:h-8 lg:w-8 ${selected ? 'scale-110 border-white ring-2 ring-cyan-300' : 'border-slate-600'}`}
    style={{ background: color === undefined ? 'linear-gradient(135deg, #1e293b 45%, #ef4444 45%, #ef4444 55%, #1e293b 55%)' : hex(color) }}
  />
);

const Row: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="mb-1.5">
    <div className="mb-0.5 text-[10px] font-extrabold tracking-[0.18em] text-cyan-300 lg:text-xs">{title}</div>
    <div className="flex flex-wrap gap-1">{children}</div>
  </div>
);

export const Lobby: React.FC<{ stage: LobbyStage; onBack: () => void; onPlay: () => void }> = ({ stage, onBack, onPlay }) => {
  const [tab, setTab] = useState<Tab>('character');
  const [model, setModel] = useState<HumanModelKind>(() => getHeroModel());
  const [look, setLook] = useState<HumanLook>(() => getHeroLook(getHeroModel()));
  const [car, setCar] = useState<CarChoice>(() => getCarChoice());
  /** The animation shown on the podium (its id), and a short message when one could not be shown. */
  const [playing, setPlaying] = useState<string | null>(null);
  const [animNote, setAnimNote] = useState('');
  const drag = useRef<number | null>(null);

  // show the saved profile on the podium
  useEffect(() => {
    stage.setCharacter(model, look, false);
    stage.setCar(car.style, car.color);
    stage.setView('character');
    return () => stage.stopAnimation(); // leaving the Lobby: no animation is left running
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const stopAnim = () => {
    stage.stopAnimation();
    setPlaying(null);
    setAnimNote('');
  };
  const changeTab = (t: Tab) => {
    if (t !== 'anim') stopAnim();
    setTab(t);
    stage.setView(t === 'car' ? 'car' : 'character');
  };
  const pickModel = (m: HumanModelKind) => {
    saveHeroModel(m);
    const l = getHeroLook(m);
    setModel(m);
    setLook(l);
    stage.setCharacter(m, l);
    setPlaying(null); // a new body starts without an animation
    setAnimNote('');
  };
  /** Sets one part of the dress (`undefined` = the model's own colour). */
  const setPart = (part: keyof HumanLook, color?: number) => {
    const next = { ...look };
    if (color === undefined) delete next[part];
    else next[part] = color;
    setLook(next);
    setHeroLook(model, next);
    stage.setLook(next);
  };
  const resetLook = () => {
    setLook({});
    setHeroLook(model, {});
    stage.setLook({});
  };
  const pickCar = (next: CarChoice) => {
    setCar(next);
    setCarChoice(next);
    stage.setCar(next.style, next.color);
  };
  /** Tapping the animation that already plays stops it; tapping another one switches to it. */
  const pickAnim = (a: LobbyAnim) => {
    if (playing === a.id) {
      stopAnim();
      return;
    }
    if (stage.playAnimation(a)) {
      setPlaying(a.id);
      setAnimNote('');
    } else {
      setPlaying(null);
      setAnimNote(a.group === 'NPC' ? `"${a.label}" is not loaded yet (the NPC animations have not been added to the game).` : `"${a.label}" could not be shown. Try again in a moment.`);
    }
  };

  const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'character', label: 'CHARACTER', icon: <User className="h-4 w-4" /> },
    { id: 'outfit', label: 'OUTFIT', icon: <Shirt className="h-4 w-4" /> },
    { id: 'anim', label: 'ANIM', icon: <Activity className="h-4 w-4" /> },
    { id: 'car', label: 'CAR', icon: <Car className="h-4 w-4" /> },
  ];
  const playingAnim = LOBBY_ANIMS.find((a) => a.id === playing) ?? null;

  return (
    <div className="absolute inset-0 z-20 text-white select-none touch-none" style={{ background: 'linear-gradient(90deg, rgba(2,6,23,0.15) 0%, rgba(2,6,23,0) 45%, rgba(2,6,23,0.55) 100%)' }}>
      {/* the podium side: drag to turn the model */}
      <div
        className="absolute inset-y-0 left-0 w-[55%] cursor-grab"
        onPointerDown={(e) => {
          drag.current = e.clientX;
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current === null) return;
          stage.drag(e.clientX - drag.current);
          drag.current = e.clientX;
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />

      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-3 lg:left-5 lg:top-5">
        <button type="button" onClick={onBack} className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-slate-500/60 bg-slate-900/70 px-3 py-1.5 text-xs font-extrabold tracking-widest lg:text-sm">
          <ArrowLeft className="h-4 w-4" /> CITY
        </button>
        <h2 className="bg-gradient-to-r from-cyan-300 to-fuchsia-400 bg-clip-text text-xl font-black tracking-[0.25em] text-transparent lg:text-3xl">MY APARTMENT</h2>
      </div>

      {/* the profile card (and the name of the animation that plays) */}
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-2xl border border-cyan-400/30 bg-slate-900/70 px-4 py-2 lg:bottom-5 lg:left-5">
        <div className="text-lg font-black leading-tight lg:text-2xl" style={{ color: WHO_COLOR[model] }}>
          {HERO_MODELS[model].name}
        </div>
        <div className="text-[10px] font-bold tracking-widest text-slate-300 lg:text-xs">
          {HERO_MODELS[model].label.toUpperCase()} · {CAR_NAMES[car.style].toUpperCase()}
        </div>
        {playingAnim && <div className="mt-0.5 text-[10px] font-extrabold tracking-widest text-amber-300 lg:text-xs">▶ {playingAnim.label.toUpperCase()}</div>}
      </div>

      {/* the options */}
      <div className="absolute inset-y-3 right-3 flex w-[44%] max-w-[430px] flex-col rounded-2xl border border-cyan-400/30 bg-slate-900/80 p-2.5 backdrop-blur lg:inset-y-5 lg:right-5 lg:p-4">
        <div className="mb-2 grid grid-cols-4 gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => changeTab(t.id)}
              className={`flex items-center justify-center gap-1 rounded-lg border px-1 py-1.5 text-[10px] font-extrabold tracking-wider lg:text-xs ${tab === t.id ? 'border-cyan-300 bg-cyan-400/20 text-cyan-100' : 'border-slate-600 bg-slate-800/70 text-slate-300'}`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {tab === 'character' && (
            <div className="flex flex-col gap-2">
              {HERO_ORDER.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => pickModel(m)}
                  className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2 text-left ${model === m ? 'border-amber-300 bg-amber-300/10' : 'border-slate-600 bg-slate-800/60'}`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-black text-slate-900" style={{ background: WHO_COLOR[m] }}>
                    {HERO_MODELS[m].name[0]}
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-extrabold">{HERO_MODELS[m].label}</span>
                    <span className="block text-[10px] tracking-wider text-slate-400">{m === 'male' ? 'MALE' : m === 'female' ? 'FEMALE' : 'FEMALE · BEACH OUTFIT'}</span>
                  </span>
                  {model === m && <span className="rounded bg-amber-300 px-1.5 py-0.5 text-[10px] font-black text-slate-900">PLAYING</span>}
                </button>
              ))}
            </div>
          )}

          {tab === 'outfit' && (
            <div>
              <div className="mb-2 text-[11px] text-slate-300">
                Dress <b style={{ color: WHO_COLOR[model] }}>{HERO_MODELS[model].label}</b>. The colours are saved for this character.
              </div>
              <Row title="TOP">
                <Swatch label="Original top" selected={look.top === undefined} onPick={() => setPart('top')} />
                {TOP_COLORS.map((c) => (
                  <Swatch key={c} color={c} label={`Top ${hex(c)}`} selected={look.top === c} onPick={() => setPart('top', c)} />
                ))}
              </Row>
              <Row title="BOTTOM">
                <Swatch label="Original bottom" selected={look.bottom === undefined} onPick={() => setPart('bottom')} />
                {BOTTOM_COLORS.map((c) => (
                  <Swatch key={c} color={c} label={`Bottom ${hex(c)}`} selected={look.bottom === c} onPick={() => setPart('bottom', c)} />
                ))}
              </Row>
              <Row title="HAIR">
                <Swatch label="Original hair" selected={look.hair === undefined} onPick={() => setPart('hair')} />
                {HAIR_COLORS.map((c) => (
                  <Swatch key={c} color={c} label={`Hair ${hex(c)}`} selected={look.hair === c} onPick={() => setPart('hair', c)} />
                ))}
              </Row>
              <button type="button" onClick={resetLook} className="mt-1 flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800/70 px-3 py-1.5 text-[11px] font-extrabold tracking-wider">
                <RotateCcw className="h-3.5 w-3.5" /> ORIGINAL OUTFIT
              </button>
            </div>
          )}

          {tab === 'anim' && (
            <div>
              <div className="mb-2 text-[11px] text-slate-300">
                Tap an animation to see <b style={{ color: WHO_COLOR[model] }}>{HERO_MODELS[model].name}</b> do it. It keeps playing until you tap it again or tap STOP.
              </div>
              {LOBBY_ANIM_GROUPS.map((g) => (
                <Row key={g} title={g === 'NPC' ? 'NPC (city people)' : g}>
                  {LOBBY_ANIMS.filter((a) => a.group === g).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => pickAnim(a)}
                      className={`rounded-lg border-2 px-2 py-1 text-[11px] font-extrabold lg:text-xs ${playing === a.id ? 'border-amber-300 bg-amber-300/15 text-amber-100' : 'border-slate-600 bg-slate-800/60 text-slate-100'}`}
                    >
                      {a.label}
                    </button>
                  ))}
                </Row>
              ))}
              <button type="button" onClick={stopAnim} className="mt-1 flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800/70 px-3 py-1.5 text-[11px] font-extrabold tracking-wider">
                <Square className="h-3.5 w-3.5" /> STOP
              </button>
              {animNote && <div className="mt-1.5 text-[11px] text-rose-300">{animNote}</div>}
            </div>
          )}

          {tab === 'car' && (
            <div>
              <Row title="STYLE">
                {CAR_STYLES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => pickCar({ ...car, style: s })}
                    className={`rounded-lg border-2 px-3 py-1.5 text-xs font-extrabold ${car.style === s ? 'border-amber-300 bg-amber-300/10' : 'border-slate-600 bg-slate-800/60'}`}
                  >
                    {CAR_NAMES[s]}
                  </button>
                ))}
              </Row>
              <Row title="PAINT">
                {CAR_COLORS.map((c) => (
                  <Swatch key={c} color={c} label={`Paint ${hex(c)}`} selected={car.color === c} onPick={() => pickCar({ ...car, color: c })} />
                ))}
              </Row>
              <div className="mt-1 text-[11px] text-slate-400">This is the car in your garage. Other cars on the street keep their own paint.</div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            stopAnim();
            onPlay();
          }}
          className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-500 to-fuchsia-500 py-2.5 text-base font-black tracking-[0.2em] shadow-lg active:scale-95 lg:text-lg"
        >
          <Play className="h-5 w-5" fill="currentColor" /> BACK TO THE CITY
        </button>
      </div>
    </div>
  );
};
