/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { StoryDirector, StoryCallbacks } from '../story/StoryDirector';
import { CityDirector } from '../story/CityDirector';
import { TitleBackdrop } from './TitleBackdrop';
import { LobbyStage } from '../story/LobbyStage';
import { Episode } from '../story/types';
import { GameState, GameSettings } from '../types/game';
import { AudioManager } from './AudioManager';
import { GfxBugLogger } from '../debug/GfxBugLogger';

/**
 * Thin renderer shell: owns the WebGL renderer and the render loop, and plays the game (an episode of the city, run by the director;
 * the class names Story* are historical). The game state is TITLE (menu), LOBBY (the profile podium) or GAME (the open city).
 * (The labyrinth game lives on the `feature/maze` branch.)
 */
export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  /** The live skyline behind the main menu (TitleBackdrop.ts). */
  private backdrop: TitleBackdrop | null = null;
  private titleCamera = new THREE.PerspectiveCamera(55, 1.7, 0.5, 700);
  private clock = new THREE.Clock();
  private audioManager: AudioManager;
  private story: StoryDirector | null = null;
  /** The Lobby's podium (character / car preview), while the game state is LOBBY. */
  private lobby: LobbyStage | null = null;
  /** Graphic bug logger (blinking blocks etc.); enabled from Settings or ?gfx=1. */
  public readonly gfx = new GfxBugLogger();

  private lookSensitivity = 1;

  public gameState: GameState = 'TITLE';
  private isSoftwareGl: boolean;
  private animFrameId = 0;
  private isDisposed = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, audioManager: AudioManager) {
    this.container = container;
    this.audioManager = audioManager;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    try {
      this.backdrop = new TitleBackdrop();
    } catch {
      this.backdrop = null; // (no canvas, e.g. in a test): the menu then sits on a plain dark screen
    }
    this.renderer.setClearColor(0x0b1226);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.handleResize);
      window.visualViewport.addEventListener('scroll', this.handleResize);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    this.startLoop();
  }

  /** Plays an episode of the city (the game) in its own scene. */
  public startStory(episode: Episode, callbacks: StoryCallbacks) {
    this.endStory();
    this.endLobby();
    const size = this.renderer.getSize(new THREE.Vector2());
    // CityDirector = StoryDirector + a camera that follows the helicopter's height
    this.story = new CityDirector(episode, {
      aspect: size.y > 0 ? size.x / size.y : 1.7,
      callbacks,
    });
    this.story.lookSensitivity = this.lookSensitivity;
    this.gameState = 'GAME';
    this.clock.getDelta();
    this.gfx.bind(this.story, this.renderer.domElement);
  }

  public get storyDirector(): StoryDirector | null {
    return this.story;
  }

  /**
   * Opens the Lobby (the profile screen): a podium with the chosen character and car. Returns the stage the Lobby UI controls.
   * `keepGame`: the Lobby was opened from a building of the City (My Apartment), so the running game is only PAUSED (it is not updated or
   * drawn while the Lobby is up) and `endLobby()` puts the player back in it, exactly where he stood.
   */
  public startLobby(keepGame = false): LobbyStage {
    if (!keepGame || !this.story) this.endStory();
    this.endLobby();
    const size = this.renderer.getSize(new THREE.Vector2());
    this.lobby = new LobbyStage(size.y > 0 ? size.x / size.y : 1.7);
    this.gameState = 'LOBBY';
    this.clock.getDelta();
    return this.lobby;
  }

  public endLobby() {
    if (this.lobby) {
      this.lobby.dispose();
      this.lobby = null;
    }
    if (this.gameState === 'LOBBY') {
      this.gameState = this.story ? 'GAME' : 'TITLE'; // a paused game goes on
      this.clock.getDelta(); // (the time in the Lobby is not game time)
    }
  }

  public endStory() {
    this.gfx.unbind();
    if (this.story) {
      this.story.dispose();
      this.story = null;
    }
    this.gameState = 'TITLE';
  }

  public applySettings(settings: GameSettings) {
    this.lookSensitivity = settings.lookSensitivity;
    if (this.story) this.story.lookSensitivity = this.lookSensitivity;
    this.gfx.setEnabled(settings.gfxDebug || /[?&]gfx=1/.test(window.location.search));
    this.audioManager.setVolumes(settings.soundVolume, settings.musicVolume, settings.isMuted);

    if (settings.quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.quality === 'high' ? 2 : 1.5));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    }
  }

  private handleResize = () => {
    if (!this.container || this.isDisposed) return;
    const vv = window.visualViewport;
    const rect = this.container.getBoundingClientRect();
    let width = rect.width;
    let height = rect.height;
    if (vv && vv.width > 0 && vv.height > 0) {
      const isFullScreen = rect.width === 0 || Math.abs(rect.width - window.innerWidth) < 10;
      if (isFullScreen) {
        width = vv.width;
        height = vv.height;
      }
    }
    if (width <= 0 || height <= 0) {
      width = this.container.clientWidth || window.innerWidth;
      height = this.container.clientHeight || window.innerHeight;
    }
    width = Math.max(1, Math.floor(width));
    height = Math.max(1, Math.floor(height));
    this.titleCamera.aspect = width / height;
    this.titleCamera.updateProjectionMatrix();
    this.story?.resize(width / height);
    this.lobby?.resize(width / height);
    this.renderer.setSize(width, height, false);
  };

  private handleOrientationChange = () => {
    window.setTimeout(this.handleResize, 50);
    window.setTimeout(this.handleResize, 200);
  };

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      try {
        const gl = this.renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.isDisposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.animFrameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.animFrameId = window.setTimeout(cb, 60);
          }
        };
        this.animFrameId = window.setTimeout(poll, 5);
      } catch {
        this.animFrameId = requestAnimationFrame(cb);
      }
    };

    const tick = () => {
      if (this.isDisposed) return;
      const delta = Math.min(this.clock.getDelta(), 0.05);
      if (this.gameState === 'GAME' && this.story) {
        this.story.update(delta);
        this.story.render(this.renderer);
        this.gfx.afterRender(performance.now());
      } else if (this.gameState === 'LOBBY' && this.lobby) {
        this.lobby.update(delta);
        this.lobby.render(this.renderer);
      } else {
        if (this.backdrop) {
          this.backdrop.update(delta, this.titleCamera);
          this.renderer.render(this.backdrop.scene, this.titleCamera);
        } else {
          this.renderer.clear();
        }
      }
      if (this.isSoftwareGl) afterDraw(tick);
      else this.animFrameId = requestAnimationFrame(tick);
    };
    tick();
  }

  public dispose() {
    this.isDisposed = true;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.handleResize);
      window.visualViewport.removeEventListener('scroll', this.handleResize);
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.isSoftwareGl) clearTimeout(this.animFrameId);
    else cancelAnimationFrame(this.animFrameId);
    this.endStory();
    this.endLobby();
    this.backdrop?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
