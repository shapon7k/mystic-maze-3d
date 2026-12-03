import { describe, it, expect } from 'vitest';
import { WALK_CLIP, RUN_CLIP, CLIP_BONES, clipChecksum, buildClip } from '../src/story/walkRunClips';

describe('Walk and Run clips', () => {
  for (const d of [WALK_CLIP, RUN_CLIP]) {
    it(`${d.name}: the data is intact and builds a looping clip`, () => {
      expect(clipChecksum(d)).toBe(d.checksum);
      const clip = buildClip(d);
      expect(clip.name).toBe(d.name);
      expect(clip.tracks.length).toBe(CLIP_BONES.length + 1);
      expect(clip.duration).toBeCloseTo(d.frames / d.fps, 4);
      for (const t of clip.tracks) {
        const n = t.getValueSize();
        expect(Array.from(t.values.slice(-n))).toEqual(Array.from(t.values.slice(0, n)));
      }
    });
  }
});
