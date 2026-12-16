/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { BookOpen, Car, ChevronRight, Home, Info, Play, RotateCcw, ShieldAlert, Settings as SettingsIcon, X } from 'lucide-react';

type MenuScreen = 'splash' | 'menu';

/** The game's name, shown on the splash screen, the main menu and in About. */
const GAME_NAME = 'GTA 6 in Blocks world';

interface MenuFlowProps {
  /** True when a saved game exists: the menu then offers Continue (where the player stopped) and New Game. */
  hasSave: boolean;
  /** Play a new game (no saved game yet). */
  onPlay: () => void;
  /** Continue the saved game where the player stopped. */
  onContinue: () => void;
  /** Delete the saved game and start again. */
  onNewGame: () => void;
  onOpenSettings: () => void;
  /** Story: Dead Drop, Act 1 (episode 'dead-drop-1'). */
  onStory?: () => void;
}

// The splash screen is shown once per app launch, not every time the player returns to the menu
let splashAlreadyShown = false;

const Emblem: React.FC<{ small?: boolean }> = ({ small }) => (
  <svg viewBox="0 0 100 100" className={`mm-emblem${small ? ' mm-emblem-sm' : ''}`}>
    <rect x="6" y="6" width="88" height="88" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="6 3" />
    <rect x="16" y="16" width="68" height="68" fill="none" stroke="#a855f7" strokeWidth="2" strokeDasharray="4 4" />
    <rect x="28" y="28" width="44" height="44" fill="none" stroke="#818cf8" strokeWidth="2" />
    <polygon points="50,18 64,50 50,82 36,50" fill="rgba(56, 189, 248, 0.25)" stroke="#38bdf8" strokeWidth="2" />
    <circle cx="50" cy="50" r="4" fill="#ffffff" />
  </svg>
);

/** Screen 1: splash with loading bar. Tap anywhere to continue. */
const SplashScreen: React.FC<{ onContinue: () => void }> = ({ onContinue }) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 2400);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div
      className="mm-screen"
      style={{ flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', cursor: 'pointer' }}
      onClick={onContinue}
    >
      <Emblem />
      <h1 className="mm-title" style={{ marginTop: '1.6cqw' }}>{GAME_NAME}</h1>
      <p className="mm-tagline">Explore. Observe. Remember. Navigate. Escape.</p>
      <div style={{ marginTop: '4cqw', height: '4.4cqw', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        {ready ? (
          <span className="mm-label mm-pulse">Tap to continue</span>
        ) : (
          <div className="mm-bar"><span /></div>
        )}
      </div>
    </div>
  );
};

/** One row of the main menu. */
interface MenuItem {
  id: string;
  label: string;
  /** Small grey line under the label. */
  sub?: string;
  icon: React.ReactNode;
  /** The main action (Continue / Play): drawn with the accent colour. */
  primary?: boolean;
  onPick: () => void;
}

/**
 * Screen 2: the main menu, laid out like the title screen of a big open-world game: the logo at the top left, a list of big rows under it
 * (one is always selected: hover / tap it, or use the arrow keys and Enter) and the live skyline of the city behind it (TitleBackdrop.ts).
 * Game mode: Play (first time) or Continue / New Game (a saved game exists), Story, Settings, About. The Lobby is NOT here: it opens from
 * the door of My Apartment inside the city, the way a wardrobe / safehouse works in GTA.
 */
const MainMenuScreen: React.FC<{
  hasSave: boolean;
  onPlay: () => void;
  onContinue: () => void;
  onNewGame: () => void;
  onSettings: () => void;
  onAbout: () => void;
  onStory?: () => void;
}> = ({ hasSave, onPlay, onContinue, onNewGame, onSettings, onAbout, onStory }) => {
  const [selected, setSelected] = useState(0);
  // "New Game" asks twice (it deletes the saved game): the first pick arms the row for 3 seconds, the second one starts over
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 3000);
    return () => window.clearTimeout(t);
  }, [armed]);

  const items: MenuItem[] = [
    ...(hasSave
      ? [
          { id: 'continue', label: 'Continue', sub: 'Back to where you stopped', icon: <Play fill="currentColor" />, primary: true, onPick: onContinue },
          {
            id: 'new',
            label: armed ? 'Tap again to delete the save' : 'New Game',
            sub: armed ? undefined : 'Start again from the beginning',
            icon: <RotateCcw />,
            onPick: () => (armed ? onNewGame() : setArmed(true)),
          },
        ]
      : [{ id: 'play', label: 'Play', sub: 'Free roam in the open city', icon: <Car />, primary: true, onPick: onPlay }]),
    ...(onStory ? [{ id: 'story', label: 'Story: Dead Drop', sub: 'Act 1', icon: <BookOpen />, onPick: onStory }] : []),
    { id: 'settings', label: 'Settings', sub: 'Sound, controls, graphics', icon: <SettingsIcon />, onPick: onSettings },
    { id: 'about', label: 'About', sub: 'How to play', icon: <Info />, onPick: onAbout },
  ];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 's') setSelected((i) => (i + 1) % items.length);
      else if (e.key === 'ArrowUp' || e.key === 'w') setSelected((i) => (i + items.length - 1) % items.length);
      else if (e.key === 'Enter' || e.key === ' ') items[Math.min(selected, items.length - 1)]?.onPick();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const [big, small] = GAME_NAME.split(/ in /i);

  return (
    <div className="mm-screen mm2-screen">
      <div className="mm2-top">
        <Emblem small />
        <span className="mm2-edition">Open world · Blocky edition</span>
      </div>

      <div className="mm2-logo">
        <h1 className="mm2-big">{big}</h1>
        <div className="mm2-small">
          <i />
          <span>{small ? `in ${small}` : ''}</span>
          <i />
        </div>
      </div>

      <nav className="mm2-list" aria-label="Main menu">
        {items.map((it, i) => (
          <button
            key={it.id}
            type="button"
            className={`mm2-row${i === selected ? ' mm2-on' : ''}${it.primary ? ' mm2-primary' : ''}${it.id === 'new' && armed ? ' mm2-warn' : ''}`}
            onPointerEnter={() => setSelected(i)}
            onClick={it.onPick}
          >
            <span className="mm2-ico">{it.icon}</span>
            <span className="mm2-text">
              <b>{it.label}</b>
              {it.sub && <small>{it.sub}</small>}
            </span>
            <ChevronRight className="mm2-go" />
          </button>
        ))}
      </nav>

      <aside className="mm2-tip">
        <div className="mm2-tip-h">
          <Home /> Tip
        </div>
        <p>Walk into a glowing ring in front of a building and tap the button. <b>My Apartment</b> opens the Lobby: choose your character, outfit and car.</p>
      </aside>

      <div className="mm2-foot">
        <ShieldAlert />
        <span>v1.0 · Saves itself · Plays offline</span>
      </div>
    </div>
  );
};

const AboutPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="mm-overlay" onClick={onClose}>
    <div className="mm-panel" onClick={(e) => e.stopPropagation()}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <h2>About {GAME_NAME}</h2>
        <button type="button" className="mm-iconbtn" onClick={onClose} title="Close">
          <X />
        </button>
      </div>
      <p>
        An open-world city. Walk, jump, fight and drive anywhere; take the helicopter or the plane; or tap Missions at the top of the
        screen to choose a mission any time.
      </p>
      <ul>
        <li>Left thumb: joystick to move. Drag the right side of the screen to look around.</li>
        <li>Desktop: WASD to move, mouse drag to look, Space to jump, R to run.</li>
        <li>The game saves itself. Close the app any time: Continue puts you back where you stopped (your place, car, cash, wanted stars and the time of day). A mission starts again when you choose it.</li>
        <li>Lobby: walk into the glowing ring in front of <b>My Apartment</b> (the violet building one block from where the game starts) and tap Open Lobby. There you choose your character, dress it, try the animations and pick your car. The game waits for you and goes on when you leave.</li>
        <li>Other buildings: Hospital (health), Police Station (pay the fine), Clothing Store (a new top) and the Safe House (sleep until morning).</li>
        <li>New Game deletes the saved game and starts again. The game works fully offline.</li>
      </ul>
    </div>
  </div>
);

export const MenuFlow: React.FC<MenuFlowProps> = ({ hasSave, onPlay, onContinue, onNewGame, onOpenSettings, onStory }) => {
  const [screen, setScreen] = useState<MenuScreen>(splashAlreadyShown ? 'menu' : 'splash');
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <div className="mm-stage-wrap">
      <div className="mm-stage">
        {screen === 'splash' && (
          <SplashScreen
            onContinue={() => {
              splashAlreadyShown = true;
              setScreen('menu');
            }}
          />
        )}
        {screen === 'menu' && (
          <MainMenuScreen
            hasSave={hasSave}
            onPlay={onPlay}
            onContinue={onContinue}
            onNewGame={onNewGame}
            onSettings={onOpenSettings}
            onAbout={() => setAboutOpen(true)}
            onStory={onStory}
          />
        )}
        {aboutOpen && <AboutPanel onClose={() => setAboutOpen(false)} />}
      </div>
    </div>
  );
};
