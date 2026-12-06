/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Car, ChevronDown, ChevronRight, Info, Play, ShieldAlert, Settings as SettingsIcon, User, X } from 'lucide-react';
import { EPISODES } from '../story/episodes';
import type { Episode } from '../story/types';

type MenuScreen = 'splash' | 'menu' | 'story';

/** The game's name, shown on the splash screen, the main menu and in About. */
const GAME_NAME = 'GTA 6 in Blocks world';

interface MenuFlowProps {
  onStartStory: (episodeId: string) => void;
  onOpenSettings: () => void;
  onOpenLobby: () => void;
}

// The splash screen is shown once per app launch, not every time the player returns to the menu
let splashAlreadyShown = false;
// Story groups the player has expanded stay open when returning to the Story menu
const expandedGroups = new Set<string>();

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

/** Screen 2: main menu */
const MainMenuScreen: React.FC<{
  onCity: () => void;
  onLobby: () => void;
  onSettings: () => void;
  onAbout: () => void;
}> = ({ onCity, onLobby, onSettings, onAbout }) => (
  <div className="mm-screen" style={{ alignItems: 'center', gap: '5cqw' }}>
    <div style={{ flex: 1.15 }}>
      <Emblem small />
      <h1 className="mm-title" style={{ marginTop: '1.2cqw' }}>{GAME_NAME}</h1>
      <p className="mm-tagline">
        An open-world blocky city: walk, drive and explore anywhere.
      </p>
      <div className="mm-badge">
        <ShieldAlert style={{ width: '1.9cqw', height: '1.9cqw' }} />
        <span>Open world · Cars · Plays offline</span>
      </div>
    </div>

    <div style={{ flex: 0.85, display: 'flex', flexDirection: 'column', gap: '1.3cqw' }}>
      <button type="button" className="mm-btn mm-primary" onClick={onCity}>
        <Car />
        <span>Play City</span>
      </button>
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
      v1.0 · Plays fully offline
    </div>
  </div>
);

/** Story: pick an episode. Episodes are grouped by story; every group is collapsed until tapped. */
const StorySelectScreen: React.FC<{ onBack: () => void; onStart: (id: string) => void }> = ({ onBack, onStart }) => {
  const [open, setOpen] = useState<Set<string>>(() => new Set(expandedGroups));
  const groups = useMemo(() => {
    const map = new Map<string, Episode[]>();
    for (const ep of EPISODES) {
      if (ep.standalone) continue;
      const g = ep.group ?? ep.title;
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(ep);
    }
    return [...map.entries()];
  }, []);
  const toggle = (g: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(g)) next.delete(g);
      else next.add(g);
      expandedGroups.clear();
      next.forEach((x) => expandedGroups.add(x));
      return next;
    });

  return (
    <div className="mm-screen" style={{ flexDirection: 'column', justifyContent: 'flex-start', gap: '2cqw' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '2cqw' }}>
        <button type="button" className="mm-btn mm-ghost" onClick={onBack}>
          <ArrowLeft />
          <span>Back</span>
        </button>
        <h2 className="mm-title" style={{ fontSize: '3.6cqw', margin: 0 }}>Story</h2>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4cqw', overflowY: 'auto' }}>
        {groups.map(([name, eps]) => {
          const isOpen = open.has(name);
          return (
            <div key={name} style={{ display: 'flex', flexDirection: 'column', gap: '1.2cqw' }}>
              <button
                type="button"
                className="mm-card"
                aria-expanded={isOpen}
                onClick={() => toggle(name)}
                style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: '2cqw', textAlign: 'left', padding: '1.8cqw 2.6cqw', cursor: 'pointer', width: '100%' }}
              >
                <div>
                  <div style={{ fontSize: '2.8cqw', fontWeight: 800, color: '#f1f5f9' }}>{name}</div>
                  <div style={{ fontSize: '1.6cqw', letterSpacing: '0.12em', color: '#67e8f9', fontWeight: 700 }}>
                    {eps.length} {eps.length === 1 ? 'EPISODE' : 'EPISODES'}
                  </div>
                </div>
                {isOpen ? <ChevronDown style={{ width: '3cqw', height: '3cqw', flexShrink: 0 }} /> : <ChevronRight style={{ width: '3cqw', height: '3cqw', flexShrink: 0 }} />}
              </button>
              {isOpen &&
                eps.map((ep) => (
                  <div
                    key={ep.id}
                    className="mm-card"
                    style={{ flexDirection: 'row', justifyContent: 'space-between', gap: '2cqw', textAlign: 'left', padding: '2cqw 2.6cqw', cursor: 'default', marginLeft: '3cqw' }}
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
            </div>
          );
        })}
        <div className="mm-footer" style={{ textAlign: 'center' }}>More episodes coming soon</div>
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

export const MenuFlow: React.FC<MenuFlowProps> = ({ onStartStory, onOpenSettings, onOpenLobby }) => {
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
            onCity={() => onStartStory('city-free')}
            onLobby={onOpenLobby}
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
