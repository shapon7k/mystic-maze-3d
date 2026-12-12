/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Car, Info, Play, RotateCcw, ShieldAlert, Settings as SettingsIcon, User, X } from 'lucide-react';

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
  onOpenLobby: () => void;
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

/** "New Game" asks twice (it deletes the saved game): the first tap arms the button for 3 seconds, the second one starts over. */
const NewGameButton: React.FC<{ onConfirm: () => void }> = ({ onConfirm }) => {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 3000);
    return () => window.clearTimeout(t);
  }, [armed]);

  return (
    <button type="button" className="mm-btn" onClick={() => (armed ? onConfirm() : setArmed(true))}>
      <RotateCcw />
      <span>{armed ? 'Tap again to delete the save' : 'New Game'}</span>
    </button>
  );
};

/** Screen 2: main menu. Game mode: Play (first time) or Continue / New Game (a saved game exists), Lobby, Settings, About. */
const MainMenuScreen: React.FC<{
  hasSave: boolean;
  onPlay: () => void;
  onContinue: () => void;
  onNewGame: () => void;
  onLobby: () => void;
  onSettings: () => void;
  onAbout: () => void;
  onStory?: () => void;
}> = ({ hasSave, onPlay, onContinue, onNewGame, onLobby, onSettings, onAbout, onStory }) => (
  <div className="mm-screen" style={{ alignItems: 'center', gap: '5cqw' }}>
    <div style={{ flex: 1.15 }}>
      <Emblem small />
      <h1 className="mm-title" style={{ marginTop: '1.2cqw' }}>{GAME_NAME}</h1>
      <p className="mm-tagline">
        An open-world blocky city: walk, drive and explore anywhere.
      </p>
      <div className="mm-badge">
        <ShieldAlert style={{ width: '1.9cqw', height: '1.9cqw' }} />
        <span>Open world · Cars · Saves itself · Plays offline</span>
      </div>
    </div>

    <div style={{ flex: 0.85, display: 'flex', flexDirection: 'column', gap: '1.3cqw' }}>
      {hasSave ? (
        <>
          <button type="button" className="mm-btn mm-primary" onClick={onContinue}>
            <Play fill="currentColor" />
            <span>Continue</span>
          </button>
          <NewGameButton onConfirm={onNewGame} />
        </>
      ) : (
        <button type="button" className="mm-btn mm-primary" onClick={onPlay}>
          <Car />
          <span>Play</span>
        </button>
      )}
      {onStory && (
        <button type="button" className="mm-btn" onClick={onStory}>
          <Play />
          <span>Story: Dead Drop</span>
        </button>
      )}
      <button type="button" className="mm-btn" onClick={onLobby}>
        <User />
        <span>Lobby</span>
      </button>
      <button type="button" className="mm-btn" onClick={onSettings}>
        <SettingsIcon />
        <span>Settings</span>
      </button>
      <button type="button" className="mm-btn" onClick={onAbout}>
        <Info />
        <span>About</span>
      </button>
    </div>

    <div className="mm-footer" style={{ position: 'absolute', left: '5.5cqw', bottom: '2.2cqw' }}>
      v1.0 · Your game is saved automatically
    </div>
  </div>
);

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
        <li>Lobby: choose your character, dress it and pick your car. New Game deletes the saved game and starts again. The game works fully offline.</li>
      </ul>
    </div>
  </div>
);

export const MenuFlow: React.FC<MenuFlowProps> = ({ hasSave, onPlay, onContinue, onNewGame, onOpenSettings, onOpenLobby, onStory }) => {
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
            onLobby={onOpenLobby}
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
