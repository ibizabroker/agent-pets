import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { CELL_ART, cellFrameOf } from './cells';
import { parseLibraryId } from './pack';
import { STARTER_PACKS, STARTER_POSES, mapPoses } from './starters';
import { PET_KINDS, POSES } from './types';

const packOf = (kind: (typeof PET_KINDS)[number]) => STARTER_PACKS.find((p) => p.id === kind)!;

describe('starter packs', () => {
  test('there is one pack per kind', () => {
    expect(STARTER_PACKS.map((p) => p.id)).toEqual([...PET_KINDS]);
  });

  test.each(PET_KINDS)('the %s right cells equal CELL_ART', (kind) => {
    expect(packOf(kind).cells.right).toEqual(CELL_ART[kind]);
  });

  test.each(PET_KINDS)('the %s left cells equal cellFrameOf facing left', (kind) => {
    for (const pose of POSES) {
      const left = packOf(kind).cells.left[pose];
      expect(left.length).toBe(CELL_ART[kind][pose].length);
      for (let j = 0; j < left.length; j++) {
        expect(left[j]).toEqual(cellFrameOf(kind, pose, j, left.length, 'left'));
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
});

describe('mapPoses', () => {
  test('converts every pose and passes its name', () => {
    const out = mapPoses({ walk: 1, sit: 2, sleep: 3, play: 4 }, (n, pose) => `${pose}${n}`);
    expect(out).toEqual({ walk: 'walk1', sit: 'sit2', sleep: 'sleep3', play: 'play4' });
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
});
