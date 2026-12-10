import { describe, expect, test } from 'bun:test';
import { CELL_ART, mirrorFrame, type CellFrame } from './cells';
import {
  cellsOf,
  cropPicture,
  FRAME,
  pictureKey,
  pictureOf,
  type Pack,
  type SheetHandle,
} from './pack';
import { STARTER_SHELF } from './shelf';
import { starterOf } from './starters';
import { framePath, PET_KINDS, POSES, type Facing } from './types';

const packOf = starterOf;

describe('the starter shelf', () => {
  test('holds the four starters in kind order', () => {
    expect([...STARTER_SHELF.packs.keys()]).toEqual([...PET_KINDS]);
  });
});

describe('cellsOf', () => {
  test('a pose with one cell frame always shows it', () => {
    for (let i = 0; i < 6; i++) {
      expect(cellsOf(packOf('cat'), 'sleep', 'right', i)).toBe(CELL_ART.cat.sleep[0] as CellFrame);
    }
  });

  test('picture frames spread evenly over the cell frames', () => {
    const [a, b] = CELL_ART.cat.walk as [CellFrame, CellFrame];
    const picked = [0, 1, 2, 3, 4, 5].map((i) => cellsOf(packOf('cat'), 'walk', 'right', i));
    expect(picked).toEqual([a, a, a, b, b, b]);
  });

  test('facing left is the mirror', () => {
    expect(cellsOf(packOf('crab'), 'walk', 'left', 0)).toEqual(
      mirrorFrame(CELL_ART.crab.walk[0] as CellFrame),
    );
  });

  test.each(PET_KINDS)('the %s swaps between its two play cells twice per celebration', (kind) => {
    const pack = packOf(kind);
    const shown = Array.from({ length: pack.poses.play.count }, (_, i) =>
      JSON.stringify(cellsOf(pack, 'play', 'right', i)),
    );
    const beats = shown.filter((frame, i) => i === 0 || frame !== shown[i - 1]);
    expect(beats).toHaveLength(4);
    expect(new Set(beats).size).toBe(2);
  });
});

const sheetPack = (facing: 'right' | 'both'): Pack => ({
  ...starterOf('cat'),
  id: 'cat-2' as Pack['id'],
  version: 3,
  pictures: {
    from: 'sheet',
    sheet: 'sheet-2' as SheetHandle,
    facing,
    width: 600,
    height: facing === 'both' ? 8 * 84 : 4 * 84,
  },
});

describe('pictureOf', () => {
  test.each(PET_KINDS)('a starter %s keeps its frame file path', (kind) => {
    for (const pose of POSES) {
      for (const facing of ['left', 'right'] as const) {
        const path = framePath(kind, pose, facing, 2);
        expect(pictureOf(starterOf(kind), pose, facing, 2)).toEqual({ from: 'file', path });
        expect(pictureKey(starterOf(kind), pose, facing, 2)).toBe(path);
      }
    }
  });

  test('a facing-right pack crops the pose row and mirrors the left-facing walk', () => {
    const pack = sheetPack('right');
    expect(pictureOf(pack, 'sit', 'right', 3)).toEqual({
      from: 'sheet',
      sheet: 'sheet-2' as SheetHandle,
      x: 3 * FRAME.width,
      y: FRAME.height,
      width: FRAME.width,
      height: FRAME.height,
      mirror: false,
    });
    expect(pictureOf(pack, 'sit', 'left', 3)).toMatchObject({ y: FRAME.height, mirror: true });
  });

  test('a sleeping facing-right pack never mirrors, so its Zs read forwards', () => {
    const pack = sheetPack('right');
    for (const facing of ['left', 'right'] as const) {
      expect(pictureOf(pack, 'sleep', facing, 1)).toMatchObject({
        y: 2 * FRAME.height,
        mirror: false,
      });
    }
  });

  test('a facing-both pack reads its left rows after the right rows, unmirrored', () => {
    const pack = sheetPack('both');
    POSES.forEach((pose, row) => {
      expect(pictureOf(pack, pose, 'right', 0)).toMatchObject({
        y: row * FRAME.height,
        mirror: false,
      });
      expect(pictureOf(pack, pose, 'left', 0)).toMatchObject({
        y: (row + 4) * FRAME.height,
        mirror: false,
      });
    });
  });

  test('a sheet frame key carries the sheet it is cut from', () => {
    const facing: Facing = 'left';
    expect(pictureKey(sheetPack('right'), 'walk', facing, 1)).toBe('cat-2/walk-left-1.png@sheet-2');
  });
});

describe('cropPicture', () => {
  const sheet = Uint8Array.from({ length: 4 * 2 * 4 }, (_, i) =>
    i % 4 === 3 ? 255 : Math.floor(i / 4),
  );
  const crop = (x: number, y: number, mirror: boolean) =>
    cropPicture(sheet, 4, 2, {
      from: 'sheet',
      sheet: 's' as SheetHandle,
      x,
      y,
      width: 2,
      height: 2,
      mirror,
    });
  const reds = (rgba: Uint8Array) => [...rgba].filter((_, i) => i % 4 === 0);

  test('copies the rectangle at x and y', () => {
    expect(reds(crop(1, 0, false).rgba)).toEqual([1, 2, 5, 6]);
  });

  test('a mirrored crop flips each row', () => {
    expect(reds(crop(1, 0, true).rgba)).toEqual([2, 1, 6, 5]);
  });

  test('pixels outside the sheet stay transparent', () => {
    expect([...crop(3, 1, false).rgba]).toEqual([7, 7, 7, 255, ...Array(12).fill(0)]);
  });
});
