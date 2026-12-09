import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CELL_ART, cellFrameOf } from './cells';
import { FALLBACK_EMOJI, parseLibraryId } from './pack';
import { STARTER_PACKS, STARTER_POSES } from './starters';
import { KIND_EMOJI, PET_KINDS, POSES, framePath } from './types';
import { WALK_SPEED } from './world';

const packOf = (kind: (typeof PET_KINDS)[number]) => STARTER_PACKS.find((p) => p.id === kind)!;

describe('starter packs', () => {
  test('there is one pack per kind', () => {
    expect(STARTER_PACKS.map((p) => p.id)).toEqual([...PET_KINDS]);
  });

  test.each(PET_KINDS)('the %s keeps its emoji, speed and play', (kind) => {
    const pack = packOf(kind);
    expect(pack.emoji).toBe(KIND_EMOJI[kind]);
    expect(pack.species as string).toBe(kind);
    expect(pack.behavior).toEqual({ walkSpeed: WALK_SPEED, play: true });
  });

  test.each(PET_KINDS)('the %s right cells equal CELL_ART', (kind) => {
    expect(packOf(kind).cells.right).toEqual(CELL_ART[kind]);
  });

  test.each(PET_KINDS)('the %s left cells equal cellFrameOf facing left', (kind) => {
    for (const pose of POSES) {
      const { count } = packOf(kind).poses[pose];
      const left = packOf(kind).cells.left[pose];
      expect(left.length).toBe(CELL_ART[kind][pose].length);
      for (let i = 0; i < count; i++) {
        const picked = left[Math.min(left.length - 1, Math.floor((i * left.length) / count))];
        expect(picked).toEqual(cellFrameOf(kind, pose, i, count, 'left'));
      }
    }
  });

  test('STARTER_POSES equals the committed art.json timing', () => {
    const art = JSON.parse(
      readFileSync(new URL('../../../harnesses/claude-code/art/art.json', import.meta.url), 'utf8'),
    );
    for (const kind of PET_KINDS) {
      expect(STARTER_POSES[kind]).toEqual(art.pets[kind].poses);
    }
  });

  test.each(PET_KINDS)('the %s frame keys equal framePath', (kind) => {
    const { pictures, poses } = packOf(kind);
    if (pictures.from !== 'files') {
      throw new Error('starter pictures are files');
    }
    for (const facing of ['left', 'right'] as const) {
      for (const pose of POSES) {
        const keys = pictures.keys[facing][pose];
        expect(keys.length).toBe(poses[pose].count);
        keys.forEach((key, i) => expect(key).toBe(framePath(kind, pose, facing, i)));
      }
    }
  });
});

describe('library ids', () => {
  test.each(['cat-1', 'cat-12', 'sea-cat-3'])('accepts %s', (id) => {
    expect(parseLibraryId(id)).toBe(id as never);
  });

  test.each(['cat', 'cat-0', 'cat-01', 'Cat-1', 'cat-', '-1', 'cat1', 'cat-1-', 'cat_1'])(
    'rejects %s',
    (id) => {
      expect(parseLibraryId(id)).toBeNull();
    },
  );

  test('fallback emoji is the paw', () => {
    expect(FALLBACK_EMOJI).toBe('🐾');
  });
});
