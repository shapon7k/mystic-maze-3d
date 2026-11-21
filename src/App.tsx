/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './game/GameEngine';
import { AudioManager } from './game/AudioManager';
import { GameState, GameSettings } from './types/game';
import { MenuFlow } from './components/MenuFlow';
import { StoryHUD, StoryUiState } from './components/StoryHUD';
import { SettingsModal } from './components/SettingsModal';
import { GfxBugPanel } from './components/GfxBugPanel';
import { EPISODES, getEpisode } from './story/episodes';

const DEFAULT_SETTINGS: GameSettings = {
  lookSensitivity: 1.0,
  soundVolume: 0.8,
  musicVolume: 0.6,
  quality: 'medium',
  isMuted: false,
  gfxDebug: false,
};

const EMPTY_UI: StoryUiState = { dialogue: null, objective: null, controlling: false, title: null, toast: null, clock: null, end: null, combat: null, map: null, garage: null, roam: null };

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const audioManagerRef = useRef<AudioManager | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastEpisodeRef = useRef<string>('day1');

  const [gameState, setGameState] = useState<GameState>('TITLE');
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [storyUi, setStoryUi] = useState<StoryUiState>(EMPTY_UI);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = localStorage.getItem('mystic_maze_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_SETTINGS,
          lookSensitivity: typeof parsed.lookSensitivity === 'number' ? parsed.lookSensitivity : 1,
          soundVolume: typeof parsed.soundVolume === 'number' ? parsed.soundVolume : DEFAULT_SETTINGS.soundVolume,
          musicVolume: typeof parsed.musicVolume === 'number' ? parsed.musicVolume : DEFAULT_SETTINGS.musicVolume,
          quality: ['low', 'medium', 'high'].includes(parsed.quality) ? parsed.quality : 'medium',
          isMuted: !!parsed.isMuted,
          gfxDebug: !!parsed.gfxDebug,
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

  useEffect(() => {
    if (!canvasMountRef.current) return;
    const audioMgr = new AudioManager();
    audioManagerRef.current = audioMgr;
    const engine = new GameEngine(canvasMountRef.current, audioMgr);
    engineRef.current = engine;
    engine.applySettings(settings);
    setEngine(engine);
    return () => {
      engine.dispose();
      audioMgr.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the screen awake during a story
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    if (gameState === 'STORY' && 'wakeLock' in navigator) {
      (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock
        .request('screen')
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {});
    }
    return () => {
      sentinel?.release().catch(() => {});
    };
  }, [gameState]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    try {
      localStorage.setItem('mystic_maze_settings', JSON.stringify(next));
    } catch {
      // ignore
    }
    engineRef.current?.applySettings(next);
  }, []);

  const handleStartStory = useCallback((episodeId: string) => {
    const episode = getEpisode(episodeId);
    if (!engineRef.current || !audioManagerRef.current || !episode) return;
    audioManagerRef.current.ensureContext();
    audioManagerRef.current.playUIClick();
    lastEpisodeRef.current = episodeId;
    setStoryUi(EMPTY_UI);
    engineRef.current.startStory(episode, {
      onDialogue: (dialogue) => setStoryUi((u) => ({ ...u, dialogue })),
      onObjective: (objective) => setStoryUi((u) => ({ ...u, objective })),
      onControl: (controlling) => setStoryUi((u) => ({ ...u, controlling })),
      onTitle: (title) => setStoryUi((u) => ({ ...u, title })),
      onToast: (text, icon) => {
        setStoryUi((u) => ({ ...u, toast: { text, icon } }));
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setStoryUi((u) => ({ ...u, toast: null })), 2800);
      },
      onSfx: (name, volume) => audioManagerRef.current?.playSfx(name, volume),
      onMusic: (name, volume, loop) => audioManagerRef.current?.playMusic(name, volume, loop),
      onFootsteps: (on) => audioManagerRef.current?.setFootsteps(on),
      onClock: (clock) => setStoryUi((u) => ({ ...u, clock })),
      onEnd: (end) => setStoryUi((u) => ({ ...u, end })),
      onCombat: (combat) => setStoryUi((u) => ({ ...u, combat })),
      onMap: (map) => setStoryUi((u) => ({ ...u, map })),
      onGarage: (garage) => setStoryUi((u) => ({ ...u, garage })),
      onRoam: (roam) => setStoryUi((u) => ({ ...u, roam })),
    });
    setGameState('STORY');
  }, []);

  const handleExitStory = useCallback(() => {
    audioManagerRef.current?.playUIClick();
    engineRef.current?.endStory();
    setStoryUi(EMPTY_UI);
    setGameState('TITLE');
  }, []);

  const handleReplay = useCallback(() => handleStartStory(lastEpisodeRef.current), [handleStartStory]);

  const story = () => engineRef.current?.storyDirector;
  const currentIndex = EPISODES.findIndex((e) => e.id === lastEpisodeRef.current);
  const nextEpisode = currentIndex >= 0 ? EPISODES.slice(currentIndex + 1).find((e) => !e.standalone) : undefined;

  return (
    <div className="relative w-full h-full h-[100dvh] overflow-hidden bg-slate-950 font-sans select-none touch-none">
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full h-[100dvh] z-0" />

      {gameState === 'TITLE' && (
        <MenuFlow onStartStory={handleStartStory} onOpenSettings={() => setIsSettingsOpen(true)} />
      )}

      {gameState === 'STORY' && (
        <StoryHUD
          ui={storyUi}
          onMove={(x, y) => story()?.setMove(x, y)}
          onLook={(dx, dy) => story()?.addLook(dx, dy)}
          onAdvance={() => story()?.advance()}
          onAttack={() => story()?.attack()}
          onDodge={() => story()?.dodge()}
          onWeapon={(i) => story()?.selectWeapon(i)}
          onGaragePaint={(i) => story()?.garagePaint(i)}
          onGarageChoose={() => story()?.garageChoose()}
          onInteract={() => story()?.interact()}
          onSkip={() => story()?.skip()}
          onExit={handleExitStory}
          onReplay={handleReplay}
          nextTitle={nextEpisode?.title}
          onNext={nextEpisode ? () => handleStartStory(nextEpisode.id) : undefined}
        />
      )}

      {settings.gfxDebug && engine && <GfxBugPanel logger={engine.gfx} inStory={gameState === 'STORY'} />}

      {isSettingsOpen && (
        <SettingsModal settings={settings} onUpdateSettings={handleUpdateSettings} onClose={() => setIsSettingsOpen(false)} />
      )}
    </div>
  );
}
