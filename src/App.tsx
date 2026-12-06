/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './game/GameEngine';
import { getHeroModel, nextHeroModel, saveHeroModel } from './story/heroChoice';
import { AudioManager } from './game/AudioManager';
import { GameState, GameSettings } from './types/game';
import { clearSave, loadSave, resumeEpisode, SavedGame, writeSave } from './game/saveGame';
import { MenuFlow } from './components/MenuFlow';
import { StoryHUD, StoryUiState } from './components/StoryHUD';
import { MissionPanel } from './components/MissionPanel';
import { SettingsModal } from './components/SettingsModal';
import { GfxBugPanel } from './components/GfxBugPanel';
import { Lobby } from './components/Lobby';
import type { LobbyStage } from './story/LobbyStage';
import { getEpisode } from './story/episodes';
import { CITY_MISSIONS, CITY_ROAM_ID, cityRoamEpisode } from './story/episodeCityFree';
import type { Episode } from './story/types';

const DEFAULT_SETTINGS: GameSettings = {
  lookSensitivity: 1.0,
  soundVolume: 0.8,
  musicVolume: 0.6,
  quality: 'medium',
  isMuted: false,
  gfxDebug: false,
};

const EMPTY_UI: StoryUiState = { dialogue: null, objective: null, controlling: false, title: null, toast: null, clock: null, end: null, combat: null, map: null, roam: null, world: null };

/** What the game's director offers for saving (CityDirector.ts); optional so a plain director is simply not saved. */
type SaveApi = { captureSave?: () => SavedGame | null; queueSave?: (s: SavedGame) => void };

/** How often the running game is saved (ms). It is also saved when the page is hidden or closed and when the player leaves to the menu. */
const AUTOSAVE_MS = 2000;

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const audioManagerRef = useRef<AudioManager | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastEpisodeRef = useRef<string>('city-free');

  const [gameState, setGameState] = useState<GameState>('TITLE');
  const [engine, setEngine] = useState<GameEngine | null>(null);
  /** The Lobby's podium while the Lobby is open. */
  const [lobbyStage, setLobbyStage] = useState<LobbyStage | null>(null);
  const [storyUi, setStoryUi] = useState<StoryUiState>(EMPTY_UI);
  /** True while a City episode is played (the optional mission panel is shown). */
  const [cityMode, setCityMode] = useState(false);
  /** Episode id of the mission the player picked (null in free roam). */
  const [missionId, setMissionId] = useState<string | null>(null);
  /** A saved game exists: the menu offers Continue. */
  const [hasSave, setHasSave] = useState<boolean>(() => loadSave() !== null);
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

  // Keep the screen awake while playing
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    if (gameState === 'GAME' && 'wakeLock' in navigator) {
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

  /** Writes the running game to the save (nothing happens during a cut-scene or when the director has nothing to save). */
  const saveNow = useCallback(() => {
    const dir = engineRef.current?.storyDirector as unknown as SaveApi | null | undefined;
    const s = dir?.captureSave?.();
    if (s) writeSave(s);
  }, []);

  // GAME MODE: the game keeps itself. Every 2 s, and whenever the page is hidden (home button, app switch, phone call) or closed.
  useEffect(() => {
    if (gameState !== 'GAME') return;
    const id = window.setInterval(saveNow, AUTOSAVE_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', saveNow);
    window.addEventListener('beforeunload', saveNow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', saveNow);
      window.removeEventListener('beforeunload', saveNow);
    };
  }, [gameState, saveNow]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    try {
      localStorage.setItem('mystic_maze_settings', JSON.stringify(next));
    } catch {
      // ignore
    }
    engineRef.current?.applySettings(next);
  }, []);

  /** Starts an episode by id; `override` plays that episode object instead (the free-roam episode that starts where the hero stood). */
  const handleStartStory = useCallback((episodeId: string, override?: Episode) => {
    const episode = override ?? getEpisode(episodeId);
    if (!engineRef.current || !audioManagerRef.current || !episode) return;
    audioManagerRef.current.ensureContext();
    audioManagerRef.current.playUIClick();
    lastEpisodeRef.current = episodeId;
    setLobbyStage(null);
    setCityMode(episode.scene === 'city');
    setMissionId(CITY_MISSIONS.some((m) => m.id === episodeId) ? episodeId : null);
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
      onEngine: (speed) => audioManagerRef.current?.setEngine(speed),
      onClock: (clock) => setStoryUi((u) => ({ ...u, clock })),
      onEnd: (end) => setStoryUi((u) => ({ ...u, end })),
      onCombat: (combat) => setStoryUi((u) => ({ ...u, combat })),
      onMap: (map) => setStoryUi((u) => ({ ...u, map })),
      onRoam: (roam) => setStoryUi((u) => ({ ...u, roam })),
      onWorld: (world) => setStoryUi((u) => ({ ...u, world })),
    });
    setGameState('GAME');
  }, []);

  /** "Play" / "New Game": a new game from the start (the saved game, if any, is deleted). */
  const handleNewGame = useCallback(() => {
    clearSave();
    setHasSave(false);
    handleStartStory('city-free');
  }, [handleStartStory]);

  /** "Continue": free roam standing where the player stopped, with his time of day, cash, stars and car (CityDirector.queueSave puts them back). */
  const handleContinue = useCallback(() => {
    const saved = loadSave();
    if (!saved) {
      handleStartStory('city-free');
      return;
    }
    handleStartStory(CITY_ROAM_ID, resumeEpisode(saved));
    (engineRef.current?.storyDirector as unknown as SaveApi | null | undefined)?.queueSave?.(saved);
  }, [handleStartStory]);

  /** The Lobby: the profile screen (character, outfit, car). */
  const handleOpenLobby = useCallback(() => {
    if (!engineRef.current || !audioManagerRef.current) return;
    audioManagerRef.current.ensureContext();
    audioManagerRef.current.playUIClick();
    setLobbyStage(engineRef.current.startLobby());
    setGameState('LOBBY');
  }, []);

  const handleCloseLobby = useCallback(() => {
    audioManagerRef.current?.playUIClick();
    engineRef.current?.endLobby();
    setLobbyStage(null);
    setGameState('TITLE');
  }, []);

  /** The Lobby's Play button works like the menu: it continues the saved game (with the character, outfit and car just chosen) or starts a new one. */
  const handleLobbyPlay = useCallback(() => {
    if (loadSave()) handleContinue();
    else handleNewGame();
  }, [handleContinue, handleNewGame]);

  const handleExitStory = useCallback(() => {
    audioManagerRef.current?.playUIClick();
    saveNow(); // leaving to the menu keeps the game too: Continue brings the player back to this spot
    engineRef.current?.endStory();
    setStoryUi(EMPTY_UI);
    setCityMode(false);
    setMissionId(null);
    setHasSave(loadSave() !== null);
    setGameState('TITLE');
  }, [saveNow]);

  const handleReplay = useCallback(() => handleStartStory(lastEpisodeRef.current), [handleStartStory]);

  /** "Choose a mission": plays that mission (the city restarts in the mission's own episode). */
  const handleChooseMission = useCallback((id: string) => handleStartStory(id), [handleStartStory]);

  /** "Close mission": gives the mission up and goes back to free roam, standing where the hero was. */
  const handleCloseMission = useCallback(() => {
    const p = engineRef.current?.storyDirector?.heroPosition;
    handleStartStory(CITY_ROAM_ID, cityRoamEpisode(p ? [p.x, p.z] : undefined));
  }, [handleStartStory]);

  const story = () => engineRef.current?.storyDirector;

  return (
    <div className="relative w-full h-full h-[100dvh] overflow-hidden bg-slate-950 font-sans select-none touch-none">
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full h-[100dvh] z-0" />

      {gameState === 'TITLE' && (
        <MenuFlow
          hasSave={hasSave}
          onPlay={handleNewGame}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenLobby={handleOpenLobby}
        />
      )}

      {gameState === 'LOBBY' && lobbyStage && <Lobby stage={lobbyStage} onBack={handleCloseLobby} onPlay={handleLobbyPlay} />}

      {gameState === 'GAME' && (
        <StoryHUD
          ui={cityMode ? { ...storyUi, objective: null } : storyUi}
          onMove={(x, y) => story()?.setMove(x, y)}
          onLook={(dx, dy) => story()?.addLook(dx, dy)}
          onAdvance={() => story()?.advance()}
          onAttack={() => story()?.attack()}
          onJump={() => story()?.jump()}
          onDodge={() => story()?.dodge()}
          onWeapon={(i) => story()?.selectWeapon(i)}
          onInteract={() => story()?.interact()}
          onSprint={(on) => story()?.setSprint(on)}
          onLift={(v) => story()?.setLift(v)}
          onLand={() => story()?.landHelicopter()}
          onSkip={() => story()?.skip()}
          onExit={handleExitStory}
          heroModel={getHeroModel()}
          onCharacter={() => {
            const d = story();
            const next = nextHeroModel(d ? d.heroModel() : 'male');
            d?.setHeroModel(next);
            saveHeroModel(next);
            return next;
          }}
          onReplay={handleReplay}
        />
      )}

      {gameState === 'GAME' && cityMode && (
        <MissionPanel
          objective={storyUi.objective}
          freeRoam={storyUi.roam !== null && !storyUi.objective?.startsWith("Mission ")}
          controlling={storyUi.controlling && !storyUi.end}
          missions={CITY_MISSIONS}
          currentId={missionId}
          onChoose={handleChooseMission}
          onCloseMission={handleCloseMission}
        />
      )}

      {settings.gfxDebug && engine && <GfxBugPanel logger={engine.gfx} inStory={gameState === 'GAME'} />}

      {isSettingsOpen && (
        <SettingsModal settings={settings} onUpdateSettings={handleUpdateSettings} onClose={() => setIsSettingsOpen(false)} />
      )}
    </div>
  );
}
