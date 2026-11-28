import { describe, expect, test } from 'bun:test';
import { PET_KINDS, type ArtManifest } from '@agent-pets/core';
import manifest from '../../../harnesses/claude-code/art/art.json';
import { HOLD_MS, showingAt } from './cycle';

const ART = manifest as ArtManifest;
const cat = ART.pets.cat;

describe('gallery pose cycle', () => {
  test('cycles walk, sit, sleep and play, then starts over', () => {
    const poses = [0, 1, 2, 3, 4].map((step) => showingAt(cat, step * HOLD_MS + 1).pose);
    expect(poses).toEqual(['walk', 'sit', 'sleep', 'play', 'walk']);
  });

  test('each pose starts on its first frame', () => {
    for (const step of [0, 1, 2, 3]) {
      expect(showingAt(cat, step * HOLD_MS).frame).toBe(0);
    }
  });

  test('frames advance at the shipped fps', () => {
    const { fps } = cat.poses.walk;
    expect(showingAt(cat, 1000 / fps + 1).frame).toBe(1);
    expect(showingAt(cat, 1000 / fps - 1).frame).toBe(0);
  });

  test('every frame shown exists in the shipped art', () => {
    for (const kind of PET_KINDS) {
      const art = ART.pets[kind];
      for (let ms = 0; ms < HOLD_MS * 4; ms += 37) {
        const { pose, frame } = showingAt(art, ms);
        expect(frame).toBeLessThan(art.poses[pose].count);
      }
    }
  });

  test('a pose is held long enough to play all its frames once', () => {
    for (const kind of PET_KINDS) {
      for (const { count, fps } of Object.values(ART.pets[kind].poses)) {
        expect((count / fps) * 1000).toBeLessThanOrEqual(HOLD_MS);
      }
    }
  });
});
