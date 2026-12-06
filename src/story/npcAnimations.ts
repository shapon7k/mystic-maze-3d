/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * The 8 NPC animations (made for the Jack rig, 20 bones, 30 fps) packed into ONE small animation-only file:
 * src/assets/models/character/npc_animations/npc_animations.glb (about 1 MB, no mesh). It is made from the 8 original .gltf files by
 * tools/pack_npc_animations.py, which the "Pack NPC animations" workflow runs when they are uploaded to model-uploads/npc-animations/
 * (see model-uploads/npc-animations/README.md). Every clip is IN PLACE (the hip's travel is removed; the game moves the actor).
 *
 * Until that file exists nothing breaks: `loadNpcClips()` gives no clips and HumanModel plays its normal Idle / Walk / Run instead.
 */

export type NpcClipName =
  | 'NPC_HappyWalk' // hapy_walkimg_for_npc.gltf: a cheerful stroll, loops (3.97 s)
  | 'NPC_PanicRun' // panic_run_for_npc.gltf: a frightened run, loops (1.6 s)
  | 'NPC_LookBackRun' // look_back_run_for_NPC.gltf: running away and looking back over the shoulder, loops (3.67 s)
  | 'NPC_Waiting' // waiting.gltf: standing around, shifting weight, loops (35.8 s)
  | 'NPC_Defensive' // defensive_position_for_NPC.gltf: crouched, hands up, loops (32 s)
  | 'NPC_Wave' // waving.gltf: waves (3.97 s)
  | 'NPC_JumpUp' // jump_up.gltf: jumps (7.07 s, several hops)
  | 'NPC_SideKicks'; // action_side_kicks.gltf: a series of side kicks (8.47 s)

export const NPC_CLIP_NAMES: NpcClipName[] = ['NPC_HappyWalk', 'NPC_PanicRun', 'NPC_LookBackRun', 'NPC_Waiting', 'NPC_Defensive', 'NPC_Wave', 'NPC_JumpUp', 'NPC_SideKicks'];

/** Ground speed (m/s) each travelling clip was authored for (printed by the packing script): HumanModel plays it faster / slower to match the feet. */
export const NPC_SPEED = { NPC_HappyWalk: 1.01, NPC_PanicRun: 3.96, NPC_LookBackRun: 4.87 } as const;

// the packed file, if it has been added (a glob, so a missing file is not a build error)
const FILES = import.meta.glob('../assets/models/character/npc_animations/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const packUrl: string | undefined = Object.values(FILES)[0];

const isNpcClip = (c: THREE.AnimationClip) => (NPC_CLIP_NAMES as string[]).includes(c.name);

let promise: Promise<THREE.AnimationClip[]> | null = null;

/** The NPC clips (loaded once, shared by every actor). Empty in tests, or when the packed file has not been added yet. */
export function loadNpcClips(): Promise<THREE.AnimationClip[]> {
  if (!promise) {
    if (typeof window === 'undefined' || !packUrl) {
      promise = Promise.resolve([]);
    } else {
      promise = new GLTFLoader()
        .loadAsync(packUrl)
        .then((g) => g.animations.filter(isNpcClip))
        .catch((e) => {
          console.warn('npc_animations.glb could not be loaded; pedestrians use the normal walk', e);
          promise = null; // try again next time
          return [];
        });
    }
  }
  return promise;
}

/** Test hook: hands over already parsed NPC clips instead of fetching the file. */
export function provideNpcClips(clips: THREE.AnimationClip[]) {
  promise = Promise.resolve(clips.filter(isNpcClip));
}
