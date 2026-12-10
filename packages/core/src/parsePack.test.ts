import { describe, expect, test } from 'bun:test';
import { mirrorFrame } from './cells';
import { MAX_POSE_FRAMES, pictureOf, type Pack, type SheetHandle } from './pack';
import { PACK_FORMAT, parsePack, type PackProblem } from './parsePack';
import { POSES } from './types';

const sheet = 'sheet' as SheetHandle;

const frame = (glyphs: [string, string]) => ({
  glyphs,
  fg: ['aaaaa', 'aaaaa'],
  bg: ['.....', '.....'],
});

const side = (glyphs: [string, string] = ['▚▖▗▌▐', 'zZ▙▟ ']) => ({
  walk: [frame(glyphs)],
  sit: [frame(glyphs)],
  sleep: [frame(glyphs)],
  play: [frame(glyphs)],
});

const pet = (extra: Record<string, unknown> = {}) => ({
  format: PACK_FORMAT,
  id: 'frog-2',
  species: 'frog',
  name: 'Frog',
  emoji: '🐸',
  version: 3,
  facing: 'right',
  box: { columns: 5, rows: 2 },
  poses: {
    walk: { count: 6, fps: 8 },
    sit: { count: 4, fps: 4 },
    sleep: { count: 2, fps: 2 },
    play: { count: 8, fps: 10 },
  },
  behavior: { walkSpeed: 3, play: false },
  ...extra,
});

const blocks = (extra: Record<string, unknown> = {}) => ({
  format: PACK_FORMAT,
  palette: { '.': null, a: '#112233' },
  right: side(),
  ...extra,
});

const pack = (petJson = pet(), blocksJson = blocks()): Pack => {
  const result = parsePack(petJson, blocksJson, sheet);
  if ('reason' in result) {
    throw new Error(result.detail);
  }
  return result;
};

const problem = (petJson: unknown, blocksJson: unknown): PackProblem => {
  const result = parsePack(petJson, blocksJson, sheet);
  if (!('reason' in result)) {
    throw new Error('expected a problem');
  }
  return result;
};

describe('parsePack', () => {
  test('reads the pose counts, behavior and sheet size', () => {
    const read = pack();
    expect(read).toMatchObject({
      id: 'frog-2',
      species: 'frog',
      emoji: '🐸',
      version: 3,
      behavior: { walkSpeed: 3, play: false },
      pictures: { from: 'sheet', sheet, facing: 'right', width: 800, height: 336 },
    });
    expect(read.poses.walk).toEqual({ count: 6, fps: 8 });
  });

  test('a facing-both sheet is twice as tall', () => {
    const read = pack(pet({ facing: 'both' }), blocks({ left: side() }));
    expect(read.pictures).toMatchObject({ facing: 'both', height: 672 });
  });

  test('behavior defaults to the starters walk speed and play', () => {
    expect(pack(pet({ behavior: undefined })).behavior).toEqual({ walkSpeed: 4, play: true });
  });

  test('a missing or empty emoji becomes the fallback', () => {
    expect(pack(pet({ emoji: undefined })).emoji).toBe('🐾');
    expect(pack(pet({ emoji: '  ' })).emoji).toBe('🐾');
  });

  test('a pet or blocks file newer than the format is too new', () => {
    expect(problem(pet({ format: PACK_FORMAT + 1 }), blocks()).reason).toBe('too-new');
    expect(problem(pet(), blocks({ format: PACK_FORMAT + 1 })).reason).toBe('too-new');
  });

  test.each([
    ['a wide glyph', ['▚▖▗🐸▐', 'zZ▙▟ ']],
    ['a two character glyph cell', ['▚▖▗▌▐x', 'zZ▙▟ ']],
    ['an astral glyph', ['▚▖▗𝔸▐', 'zZ▙▟ ']],
  ] as const)('%s is unusable', (_, glyphs) => {
    expect(problem(pet(), blocks({ right: side([glyphs[0], glyphs[1]]) })).reason).toBe('unusable');
  });

  test('a blank glyph row is a valid row of spaces', () => {
    const read = pack(pet(), blocks({ right: side(['     ', 'zZ▙▟ ']) }));
    expect(read.cells.right.walk[0]?.[0]?.map((cell) => cell.ch)).toEqual([
      ' ',
      ' ',
      ' ',
      ' ',
      ' ',
    ]);
  });

  test('blank fg and bg rows are valid when space is a palette key', () => {
    const spaced = { ...frame(['▚▖▗▌▐', 'zZ▙▟ ']), fg: ['     ', 'aaaaa'], bg: ['     ', '.....'] };
    const right = { ...side(), walk: [spaced] };
    const read = pack(pet(), blocks({ palette: { '.': null, a: '#112233', ' ': null }, right }));
    expect(read.cells.right.walk[0]?.[0]?.[0]).toEqual({ ch: '▚', fg: null, bg: null });
  });

  test('a colour outside the palette is unusable', () => {
    const bad = { ...side(), walk: [{ ...frame(['▚▖▗▌▐', 'zZ▙▟ ']), fg: ['qqqqq', 'aaaaa'] }] };
    expect(problem(pet(), blocks({ right: bad })).reason).toBe('unusable');
  });

  test('an id that does not start with its species is unusable', () => {
    expect(problem(pet({ id: 'toad-2' }), blocks()).reason).toBe('unusable');
    expect(problem(pet({ id: 'frog-02' }), blocks()).reason).toBe('unusable');
  });

  test('a pose with more frames than a sheet may hold is unusable', () => {
    const poses = (count: number) => ({ ...pet().poses, walk: { count, fps: 8 } });
    expect(pack(pet({ poses: poses(MAX_POSE_FRAMES) })).pictures).toMatchObject({
      width: MAX_POSE_FRAMES * 100,
    });
    expect(problem(pet({ poses: poses(MAX_POSE_FRAMES + 1) }), blocks())).toMatchObject({
      reason: 'unusable',
      detail: `poses.walk.count is over ${MAX_POSE_FRAMES}`,
    });
  });

  test('a box that is not 5 by 2 is unusable', () => {
    expect(problem(pet({ box: { columns: 6, rows: 2 } }), blocks()).reason).toBe('unusable');
  });

  test('a facing-both pack without left cells is unusable', () => {
    expect(problem(pet({ facing: 'both' }), blocks()).reason).toBe('unusable');
  });
});

describe('the sleep rule', () => {
  const left = ['▙▟▌▐▚', 'zZ▖▗ '] as [string, string];

  test('a facing-right pack mirrors every pose but sleep', () => {
    const read = pack();
    for (const pose of POSES) {
      const expected =
        pose === 'sleep' ? read.cells.right[pose] : read.cells.right[pose].map(mirrorFrame);
      expect(read.cells.left[pose]).toEqual(expected);
    }
  });

  test('a facing-both pack takes its left cells from blocks.json, sleep included', () => {
    const read = pack(pet({ facing: 'both' }), blocks({ left: side(left) }));
    expect(read.cells.left.sleep[0]?.[0]?.map((cell) => cell.ch).join('')).toBe(left[0]);
  });

  test('a sleeping facing-right pack shows the right-facing picture unmirrored', () => {
    const read = pack();
    expect(pictureOf(read, 'sleep', 'left', 0)).toEqual(pictureOf(read, 'sleep', 'right', 0));
    expect(pictureOf(read, 'walk', 'left', 0)).toMatchObject({ mirror: true });
  });
});
