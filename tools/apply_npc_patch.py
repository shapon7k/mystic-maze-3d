#!/usr/bin/env python3
"""
Hooks the NPC animations (src/story/npcAnimations.ts) and the pedestrian mind (src/story/npcMind.ts) into the two big files that already
exist in the game, WITHOUT replacing them: it makes a few small, exact text edits to

    src/story/HumanModel.ts   moods (setMood), the NPC clips, play(name, seconds)
    src/story/CityBuilder.ts  the pedestrians use PedMind: they stroll happily, wave at the hero, wait, and run away in panic

Run it from the repository root:   python3 tools/apply_npc_patch.py
It is safe to run twice (an edit that is already there is skipped). If a text it looks for is not found exactly once, it stops and
says which one, and changes NOTHING in that file (so a file edited by somebody else in the meantime is never half-patched).
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Patch:
    def __init__(self, path):
        self.path = ROOT / path
        self.text = self.path.read_text(encoding='utf-8')
        self.original = self.text
        self.done = []
        self.skipped = []

    def has(self, marker):
        return marker in self.text

    def sub(self, label, old, new, marker):
        """Replace the text `old` (must occur exactly once) by `new`, unless `marker` is already in the file."""
        if marker in self.text:
            self.skipped.append(label)
            return
        n = self.text.count(old)
        if n != 1:
            raise SystemExit(f'{self.path.name}: "{label}": expected to find the text to replace exactly once, found {n}. Nothing was changed in this file.')
        self.text = self.text.replace(old, new, 1)
        self.done.append(label)

    def regex(self, label, pattern, new, marker):
        if marker in self.text:
            self.skipped.append(label)
            return
        found = list(re.finditer(pattern, self.text, re.S))
        if len(found) != 1:
            raise SystemExit(f'{self.path.name}: "{label}": expected the block to replace exactly once, found {len(found)}. Nothing was changed in this file.')
        m = found[0]
        self.text = self.text[: m.start()] + new + self.text[m.end():]
        self.done.append(label)

    def save(self):
        if self.text != self.original:
            self.path.write_text(self.text, encoding='utf-8')
        print(f'{self.path.relative_to(ROOT)}: {len(self.done)} edit(s) made, {len(self.skipped)} already there')
        for d in self.done:
            print('   +', d)


# ------------------------------------------------------------------------------------------------ HumanModel.ts
def patch_human_model():
    p = Patch('src/story/HumanModel.ts')

    p.sub('imports', "import { retargetClips } from './humanRetarget';\n",
          "import { retargetClips } from './humanRetarget';\nimport { loadNpcClips, NPC_SPEED, type NpcClipName } from './npcAnimations';\nimport type { NpcMood } from './npcMind';\n",
          "from './npcAnimations'")

    p.sub('HumanClip gets the NPC clip names',
          "  | 'Stroll' | 'Walk_Natural' | 'Jog' | 'Run_InPlace' | 'Sprint';\n",
          "  | 'Stroll' | 'Walk_Natural' | 'Jog' | 'Run_InPlace' | 'Sprint'\n  // the NPC animations (npcAnimations.ts); available once npc_animations.glb has been added to the repo\n  | NpcClipName;\n",
          '| NpcClipName;')

    p.sub('HumanBody: play(name, seconds) and setMood',
          "  /** Plays a clip once over the base animation (Death stays on its last frame until `revive`). */\n  play(name: HumanClip): void;\n",
          "  /** Plays a clip once over the base animation (Death stays on its last frame until `revive`). `seconds` cuts a long clip short. */\n  play(name: HumanClip, seconds?: number): void;\n"
          "  /**\n   * How this person moves and stands (see npcMind.ts): 'happy' strolls cheerfully, 'panic' and 'flee' run in fear, 'wait' stands waiting,\n"
          "   * 'defend' crouches. 'calm' (the default) is the normal Idle / Walk / Run. A mood whose clip is not loaded plays the normal clip.\n   */\n  setMood(mood: NpcMood): void;\n",
          'setMood(mood: NpcMood): void;')

    p.sub('Variant: cache of the retargeted NPC clips', "  pinned?: boolean;\n}", "  pinned?: boolean;\n  /** The NPC clips as this body plays them (retargeted for the female); made once. */\n  npc?: THREE.AnimationClip[];\n}", 'npc?: THREE.AnimationClip[];')

    p.sub('releaseVariant forgets the NPC clips', "  v.loaded = null;\n  v.promise = null;\n}", "  v.loaded = null;\n  v.promise = null;\n  v.npc = undefined;\n}", 'v.npc = undefined;')

    p.sub('npcClipsFor helper',
          "/** The body asked for; a female that is not available is the male one. */",
          "/** The NPC clips for a body: the male plays them as they are, the female (and her beach outfit) gets them retargeted onto her skeleton, once. */\n"
          "function npcClipsFor(v: Variant, loaded: Loaded, npc: THREE.AnimationClip[]): THREE.AnimationClip[] {\n"
          "  const male = variants.male.loaded;\n"
          "  if (v === variants.male || !male || !npc.length) return npc;\n"
          "  return (v.npc ??= retargetClips(male.scene, loaded.scene, npc));\n"
          "}\n\n"
          "/** The body asked for; a female that is not available is the male one. */",
          'function npcClipsFor')

    p.sub('mood and one-shot timer fields', "  private defending = false;\n",
          "  private defending = false;\n  private mood: NpcMood = 'calm';\n  /** Seconds left of a one-shot clip that was started with a time limit (null = it plays to the end). */\n  private oneShotLeft: number | null = null;\n",
          'private mood: NpcMood')

    p.sub('constructor loads the NPC clips too',
          "    void resolveBody(this.model).then((r) => {\n      if (r && !this.disposed) this.attach(r.variant, r.loaded);\n    });",
          "    void Promise.all([resolveBody(this.model), loadNpcClips()]).then(([r, npc]) => {\n      if (r && !this.disposed) this.attach(r.variant, r.loaded, npc);\n    });",
          'loadNpcClips()]).then')

    p.sub('attach: the NPC clips become actions',
          "  private attach(variant: Variant, loaded: Loaded) {",
          "  private attach(variant: Variant, loaded: Loaded, npc: THREE.AnimationClip[] = []) {",
          'private attach(variant: Variant, loaded: Loaded, npc')
    p.sub('attach: add the NPC actions',
          "    for (const c of loaded.clips) this.actions.set(c.name, mixer.clipAction(c));",
          "    for (const c of [...loaded.clips, ...npcClipsFor(variant, loaded, npc)]) this.actions.set(c.name, mixer.clipAction(c));",
          '...npcClipsFor(variant')

    p.sub('play(name, seconds) and setMood',
          "  public play(name: HumanClip) {\n    if (!this.ready) return;\n    if (name === 'Death') {\n      this.dead = true;\n      this.playOnce('Death', 'death');\n    } else {\n      this.playOnce(name, name === 'Hit_React' ? 'hit' : 'emote');\n    }\n  }",
          "  public setMood(mood: NpcMood) {\n    this.mood = mood;\n  }\n\n"
          "  public play(name: HumanClip, seconds?: number) {\n    if (!this.ready) return;\n    if (name === 'Death') {\n      this.dead = true;\n      this.playOnce('Death', 'death');\n    } else {\n      this.playOnce(name, name === 'Hit_React' ? 'hit' : 'emote');\n      if (this.oneShot && seconds !== undefined) this.oneShotLeft = seconds;\n    }\n  }",
          'public setMood(mood: NpcMood)')

    p.sub('update: the time limit of a one-shot clip',
          "      this.trackAir(lift, delta);\n      if (this.oneShotKind === 'emote' && walking)",
          "      this.trackAir(lift, delta);\n      if (this.oneShotLeft !== null) {\n        this.oneShotLeft -= delta;\n        if (this.oneShotLeft <= 0) this.endOneShot();\n      }\n      if (this.oneShotKind === 'emote' && walking)",
          'this.oneShotLeft -= delta')

    p.sub('pickBase: the mood decides first',
          "    let name: HumanClip;\n    let scale = 1;\n    if (this.defending) {\n      name = 'Crouch_Idle';\n    } else if (!walking) {",
          "    let name: HumanClip;\n    let scale = 1;\n    const npc = this.defending ? null : this.npcBase(walking, speed);\n    if (npc) {\n      name = npc.name;\n      scale = npc.scale;\n    } else if (this.defending) {\n      name = 'Crouch_Idle';\n    } else if (!walking) {",
          'const npc = this.defending ? null')

    p.sub('npcBase method',
          "  private playOnce(name: HumanClip, kind: 'emote' | 'attack' | 'air' | 'hit' | 'death') {",
          "  /** The NPC clip for the current mood, or null when the mood plays the normal Idle / Walk / Run (or that clip is not loaded). */\n"
          "  private npcBase(walking: boolean, speed: number): { name: HumanClip; scale: number } | null {\n"
          "    const m = this.mood;\n"
          "    let pick: { name: NpcClipName; scale: number } | null = null;\n"
          "    if (!walking) {\n"
          "      if (m === 'wait') pick = { name: 'NPC_Waiting', scale: 1 };\n"
          "      else if (m === 'panic' || m === 'defend') pick = { name: 'NPC_Defensive', scale: 1 };\n"
          "    } else if (m === 'happy') {\n"
          "      pick = { name: 'NPC_HappyWalk', scale: clamp(speed / NPC_SPEED.NPC_HappyWalk, 0.6, 2.2) };\n"
          "    } else if (m === 'panic') {\n"
          "      pick = { name: 'NPC_PanicRun', scale: clamp(speed / NPC_SPEED.NPC_PanicRun, 0.7, 1.6) };\n"
          "    } else if (m === 'flee') {\n"
          "      pick = { name: 'NPC_LookBackRun', scale: clamp(speed / NPC_SPEED.NPC_LookBackRun, 0.7, 1.5) };\n"
          "    }\n"
          "    return pick && this.actions.has(pick.name) ? pick : null;\n"
          "  }\n\n"
          "  private playOnce(name: HumanClip, kind: 'emote' | 'attack' | 'air' | 'hit' | 'death') {",
          'private npcBase(')

    p.sub('playOnce clears the time limit', "    this.oneShot = a;\n    this.oneShotKind = kind;\n  }", "    this.oneShot = a;\n    this.oneShotKind = kind;\n    this.oneShotLeft = null;\n  }", 'this.oneShotKind = kind;\n    this.oneShotLeft = null;')

    p.sub('endOneShot clears the time limit',
          "    this.oneShot = null;\n    this.oneShotKind = null; // the base clip is chosen again on the next update\n  }",
          "    this.oneShot = null;\n    this.oneShotKind = null; // the base clip is chosen again on the next update\n    this.oneShotLeft = null;\n  }",
          'on the next update\n    this.oneShotLeft = null;')
    return p


# ------------------------------------------------------------------------------------------------ CityBuilder.ts
NEW_PEDS = """  /** The mind of each pedestrian (npcMind.ts): strolling, greeting the hero, waiting, panicking and running away. */
  const minds = peds.map((_, i) => new PedMind(i + 1));
  /** Seconds each pedestrian has stood still (its stroll clock stops meanwhile), and metres it has run away from the hero along its sidewalk. */
  const pedLost: number[] = peds.map(() => 0);
  const pedRun: number[] = peds.map(() => 0);
  let lastPedT = 0;
  const movePeds = (t: number) => {
    const PW = 200;
    const dt = Math.max(0, Math.min(0.1, t - lastPedT));
    lastPedT = t;
    peds.forEach((p, pi) => {
      const across = p.axis === 'x' ? fz : fx;
      const along = p.axis === 'x' ? fx : fz;
      const k = Math.max(-G, Math.min(G, Math.round(across / S) + p.slot - 1));
      const speed = 1.1 + hash(k, p.slot, p.side) * 0.6;
      const dir = hash(k, p.slot + 5, p.side) < 0.5 ? 1 : -1;
      const base = hash(k, p.slot + 9, p.side) * PW + (t - pedLost[pi]) * speed * dir + pedRun[pi];
      const q = base - PW * Math.round((base - along) / PW);
      const fixed = S * k + p.side * (H + 1.6);
      const x = p.axis === 'x' ? q : fixed;
      const z = p.axis === 'x' ? fixed : q;
      pedPos[pi].x = x;
      pedPos[pi].z = z;
      const alive = t >= pedDownUntil[pi];
      const near = Math.hypot(x - fx, z - fz) < 90 && !inAirport(x, z, 2);
      p.body.root.visible = alive && near;
      if (alive && near) {
        const plan = minds[pi].update(t, Math.hypot(x - fx, z - fz), speed);
        let mx = p.axis === 'x' ? dir : 0; // the way it faces
        let mz = p.axis === 'z' ? dir : 0;
        if (plan.speed === 0) {
          pedLost[pi] += dt; // standing still (greeting, waiting): the stroll clock stops
          if (plan.faceHero) {
            const hd = Math.hypot(fx - x, fz - z) || 1;
            mx = (fx - x) / hd;
            mz = (fz - z) / hd;
          }
        } else if (plan.away) {
          // running away from the hero along the sidewalk: this speed replaces the stroll speed
          const away = q >= along ? 1 : -1;
          pedRun[pi] += (away * plan.speed - dir * speed) * dt;
          mx = p.axis === 'x' ? away : 0;
          mz = p.axis === 'z' ? away : 0;
        }
        p.body.setMood(plan.mood);
        if (plan.wave) p.body.play('NPC_Wave');
        p.body.update(dt, x, z, 0, plan.speed, true, false, mx, mz, false);
        p.body.root.position.y = CURB; // the sidewalk is a kerb high
      }
    });
  };
  /** A scare (the hero hit a person, a car was carjacked) at (x, z) frightens every pedestrian close by. */
  const scareNear = (x: number, z: number) => {
    peds.forEach((_, j) => {
      if (lastPedT < pedDownUntil[j]) return; // already down
      if (Math.hypot(pedPos[j].x - x, pedPos[j].z - z) < SCARE_RADIUS) minds[j].scare(lastPedT);
    });
  };
"""


def patch_city_builder():
    p = Patch('src/story/CityBuilder.ts')
    p.sub('import HumanBody', "import { createHumanModel } from './HumanModel';\n", "import { createHumanModel, type HumanBody } from './HumanModel';\n", 'type HumanBody }')
    p.sub('import PedMind (replaces the Body import)', "import type { Body } from './Mobs';\n", "import { PedMind, SCARE_RADIUS } from './npcMind';\n", "from './npcMind'")
    p.sub('Ped type', "  type Ped = { body: Body; axis: 'x' | 'z'; side: 1 | -1; slot: number };", "  type Ped = { body: HumanBody; axis: 'x' | 'z'; side: 1 | -1; slot: number };", 'body: HumanBody;')
    p.regex('movePeds with the pedestrian minds', r"  let lastPedT = 0;\n  const movePeds = \(t: number\) => \{.*?\n  \};\n(?=\n  // the player's own car)", NEW_PEDS, 'const minds = peds.map(')
    p.sub('a carjack frightens the pedestrians', "    jackCar(i: number) {\n      takenUntil[i] = nowT + 40;\n    },",
          "    jackCar(i: number) {\n      takenUntil[i] = nowT + 40;\n      scareNear(trafficPos[i].x, trafficPos[i].z);\n    },", 'scareNear(trafficPos[i]')
    p.sub('hitting a pedestrian frightens the others', "    hitPed(i: number) {\n      pedDownUntil[i] = nowT + 25;\n    },",
          "    hitPed(i: number) {\n      pedDownUntil[i] = nowT + 25;\n      scareNear(pedPos[i].x, pedPos[i].z);\n    },", 'scareNear(pedPos[i]')
    return p


def main():
    patches = [patch_human_model(), patch_city_builder()]
    for p in patches:  # all edits were found: now write
        p.save()
    print('Done. Now run:  npm run lint && npm test')


if __name__ == '__main__':
    main()

