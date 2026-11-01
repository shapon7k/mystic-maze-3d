/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Info, Play, ShieldAlert, Settings as SettingsIcon, X } from 'lucide-react';
import { EPISODES } from '../story/episodes';

type MenuScreen = 'splash' | 'menu' | 'story';

interface MenuFlowProps {
  onStartStory: (episodeId: string) => void;
  onOpenSettings: () => void;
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
      <h1 className="mm-title" style={{ marginTop: '1.6cqw' }}>Mystic Maze 3D</h1>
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

/** Screen 2: main menu */
const MainMenuScreen: React.FC<{
  onStory: () => void;
  onSettings: () => void;
  onAbout: () => void;
}> = ({ onStory, onSettings, onAbout }) => (
  <div className="mm-screen" style={{ alignItems: 'center', gap: '5cqw' }}>
    <div style={{ flex: 1.15 }}>
      <Emblem small />
      <h1 className="mm-title" style={{ marginTop: '1.2cqw' }}>Mystic Maze 3D</h1>
      <p className="mm-tagline">
        An animated blocky adventure: watch the story unfold, then take the controls.
      </p>
      <div className="mm-badge">
        <ShieldAlert style={{ width: '1.9cqw', height: '1.9cqw' }} />
        <span>Story episodes · Cinematic camera · Plays offline</span>
      </div>
    </div>

    <div style={{ flex: 0.85, display: 'flex', flexDirection: 'column', gap: '1.3cqw' }}>
      <button type="button" className="mm-btn mm-primary" onClick={onStory}>
        <BookOpen />
        <span>Story</span>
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
      v1.0 · Plays fully offline
    </div>
  </div>
);

/** Story: pick an episode */
const StorySelectScreen: React.FC<{ onBack: () => void; onStart: (id: string) => void }> = ({ onBack, onStart }) => (
  <div className="mm-screen" style={{ flexDirection: 'column', justifyContent: 'flex-start', gap: '2cqw' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '2cqw' }}>
      <button type="button" className="mm-btn mm-ghost" onClick={onBack}>
        <ArrowLeft />
        <span>Back</span>
      </button>
      <h2 className="mm-title" style={{ fontSize: '3.6cqw', margin: 0 }}>Story</h2>
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4cqw', overflowY: 'auto' }}>
      {EPISODES.map((ep) => (
        <div
          key={ep.id}
          className="mm-card"
          style={{ flexDirection: 'row', justifyContent: 'space-between', gap: '2cqw', textAlign: 'left', padding: '2cqw 2.6cqw', cursor: 'default' }}
        >
          <div>
            <div style={{ fontSize: '1.6cqw', letterSpacing: '0.2em', color: '#67e8f9', fontWeight: 700 }}>{ep.label ?? `EPISODE ${ep.number}`}</div>
            <div style={{ fontSize: '2.8cqw', fontWeight: 800, color: '#f1f5f9' }}>{ep.title}</div>
            <div style={{ fontSize: '1.7cqw', marginTop: '0.5cqw' }}>{ep.summary}</div>
          </div>
          <button type="button" className="mm-btn mm-primary" style={{ width: 'auto', flexShrink: 0 }} onClick={() => onStart(ep.id)}>
            <Play fill="currentColor" />
            <span>Start</span>
          </button>
        </div>
      ))}
      <div className="mm-footer" style={{ textAlign: 'center' }}>More episodes coming soon</div>
    </div>
  </div>
);

const AboutPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="mm-overlay" onClick={onClose}>
    <div className="mm-panel" onClick={(e) => e.stopPropagation()}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <h2>About Mystic Maze 3D</h2>
        <button type="button" className="mm-iconbtn" onClick={onClose} title="Close">
          <X />
        </button>
      </div>
      <p>
        Story episodes play like an animated film. The camera cuts and glides on its own, and at key moments you
        take control of the hero.
      </p>
      <ul>
        <li>Tap the screen to advance dialogue. Skip jumps to the next part you control.</li>
        <li>Left thumb: joystick to move. Drag the right side of the screen to look around.</li>
        <li>Desktop: WASD to move, mouse drag to look, Space to advance dialogue.</li>
        <li>Choose your hero's skin and weapon in Settings. The game works fully offline.</li>
      </ul>
    </div>
  </div>
);

export const MenuFlow: React.FC<MenuFlowProps> = ({ onStartStory, onOpenSettings }) => {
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
            onStory={() => setScreen('story')}
            onSettings={onOpenSettings}
            onAbout={() => setAboutOpen(true)}
          />
        )}
        {screen === 'story' && <StorySelectScreen onBack={() => setScreen('menu')} onStart={onStartStory} />}
        {aboutOpen && <AboutPanel onClose={() => setAboutOpen(false)} />}
      </div>
    </div>
  );
};
