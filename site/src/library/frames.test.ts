import { describe, expect, test } from 'bun:test';
import { parseBlocks } from './blocks';
import { blockFrameIndex, sheetCrop } from './frames';

const frames = { count: 6, fps: 8 };
const poses = {
  walk: frames,
  sit: { count: 12, fps: 4 },
  sleep: frames,
  play: frames,
};

describe('which block frame a picture frame shows', () => {
  test('spreads the picture frames evenly over fewer block frames', () => {
    const shown = Array.from({ length: 12 }, (_, i) => blockFrameIndex(i, 12, 4));
    expect(shown).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3]);
  });

  test('never runs past the last block frame', () => {
    expect(blockFrameIndex(5, 6, 1)).toBe(0);
    expect(blockFrameIndex(5, 6, 6)).toBe(5);
  });
});

describe('where a frame sits in the sheet', () => {
  test('moves down one row per pose and right one half-size frame per frame', () => {
    expect(sheetCrop(poses, 'walk', 0).position).toBe('0px 0px');
    expect(sheetCrop(poses, 'sleep', 2).position).toBe('-100px -84px');
    expect(sheetCrop(poses, 'play', 5).position).toBe('-250px -126px');
  });

  test('sizes the sheet to the widest pose and four rows', () => {
    expect(sheetCrop(poses, 'sit', 0).size).toBe('1200% 400%');
  });
});

const grid = { glyphs: ['▗  ▖▗', '▝▛▜●●'], fg: ['s..oo', 'sookk'], bg: ['.....', '...oo'] };
const blocksJson = (frame: unknown = grid) => ({
  format: 1,
  palette: { '.': null, o: '#f5dcb0', s: '#cfa672', k: '#3b2a1e' },
  right: { walk: [frame], sit: [frame], sleep: [frame], play: [frame] },
});

describe('reading blocks.json', () => {
  test('turns each frame into 2 rows of 5 coloured cells', () => {
    const sit = parseBlocks(blocksJson())!.sit[0]!;
    expect(sit).toHaveLength(2);
    expect(sit[0]).toHaveLength(5);
    expect(sit[1]![3]).toEqual({ ch: '●', fg: '#3b2a1e', bg: '#f5dcb0' });
    expect(sit[0]![1]).toEqual({ ch: ' ', fg: null, bg: null });
  });

  test('refuses a file that is not the expected shape', () => {
    expect(parseBlocks({ ...blocksJson(), format: 2 })).toBeNull();
    expect(parseBlocks(blocksJson({ ...grid, glyphs: ['▗  ▖▗'] }))).toBeNull();
    expect(parseBlocks({ ...blocksJson(), right: { walk: [grid] } })).toBeNull();
    expect(parseBlocks(null)).toBeNull();
  });
});
