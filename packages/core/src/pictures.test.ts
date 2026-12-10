import { expect, test } from 'bun:test';
import type { PlacedPet } from './compose';
import { libraryPet, pngOf } from './libraryKit';
import { cellsOf, FRAME, pictureKey, pictureOf, type Pack, type SheetHandle } from './pack';
import { parsePack } from './parsePack';
import { pictureLoader } from './pictures';
import { STARTER_PACKS } from './starters';
import { POSES, type Facing, type Pose } from './types';

const SHEET = 'sheet-1' as SheetHandle;
const json = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes));

const sheetPack = (facing: 'right' | 'both', handle: SheetHandle = SHEET) => {
  const { files, sheet } = libraryPet('cat-2', (pet) => ({ ...pet, facing }));
  const rgba = new Uint8Array(sheet.width * sheet.height * 4);
  for (let y = 0; y < sheet.height; y++) {
    for (let x = 0; x < sheet.width; x++) {
      const inFrame = [x % FRAME.width, Math.floor(y / FRAME.height), Math.floor(x / FRAME.width)];
      rgba.set([...inFrame, 255], (y * sheet.width + x) * 4);
    }
  }
  const blocks = json(files.blocks);
  const pack = parsePack(json(files.pet), { ...blocks, left: blocks.right }, handle);
  if ('reason' in pack) {
    throw new Error(pack.detail);
  }
  return { pack, png: pngOf(sheet.width, sheet.height, rgba) };
};

const placed = (pack: Pack, pose: Pose, facing: Facing, frame: number): PlacedPet => ({
  id: 'a',
  column: 0,
  columns: 5,
  top: 0,
  rows: 2,
  file: pictureKey(pack, pose, facing, frame),
  picture: pictureOf(pack, pose, facing, frame),
  cells: cellsOf(pack, pose, facing, frame),
  pack,
});

const pixel = (bitmap: { width: number; rgba: Uint8Array }, x: number, y: number) => [
  ...bitmap.rgba.subarray((y * bitmap.width + x) * 4, (y * bitmap.width + x) * 4 + 3),
];

test('a sheet pet is cut from its row and frame of the sheet', () => {
  const { pack, png } = sheetPack('right');
  const load = pictureLoader({ file: () => new Uint8Array(0), sheet: () => png });
  const bitmap = load(placed(pack, 'sit', 'right', 1));
  expect([bitmap.width, bitmap.height]).toEqual([FRAME.width, FRAME.height]);
  expect(pixel(bitmap, 3, 10)).toEqual([3, POSES.indexOf('sit'), 1]);
});

test('a right-facing pet walking left is mirrored, and asleep it is not', () => {
  const { pack, png } = sheetPack('right');
  const load = pictureLoader({ file: () => new Uint8Array(0), sheet: () => png });
  expect(pixel(load(placed(pack, 'walk', 'left', 0)), 3, 0)).toEqual([FRAME.width - 4, 0, 0]);
  expect(pixel(load(placed(pack, 'sleep', 'left', 0)), 3, 0)).toEqual([
    3,
    POSES.indexOf('sleep'),
    0,
  ]);
});

test('a pet facing both ways is cut from its left rows when it faces left, unmirrored', () => {
  const { pack, png } = sheetPack('both');
  const load = pictureLoader({ file: () => new Uint8Array(0), sheet: () => png });
  const left = (pose: Pose) => POSES.length + POSES.indexOf(pose);
  expect(pixel(load(placed(pack, 'walk', 'left', 2)), 3, 0)).toEqual([3, left('walk'), 2]);
  expect(pixel(load(placed(pack, 'sleep', 'left', 0)), 3, 0)).toEqual([3, left('sleep'), 0]);
  expect(pixel(load(placed(pack, 'walk', 'right', 2)), 3, 0)).toEqual([
    3,
    POSES.indexOf('walk'),
    2,
  ]);
});

test('a sheet that is gone draws empty until it is back', () => {
  const { pack, png } = sheetPack('right');
  let there: Uint8Array | null = null;
  const load = pictureLoader({ file: () => new Uint8Array(0), sheet: () => there });
  const item = placed(pack, 'walk', 'right', 0);
  expect(load(item).rgba.every((byte) => byte === 0)).toBe(true);
  expect(load(item).width).toBe(FRAME.width);
  there = png;
  expect(pixel(load(item), 3, 0)).toEqual([3, 0, 0]);
});

test('a starter is read from its own file, once', () => {
  const asked: string[] = [];
  const load = pictureLoader({
    file: (path) => {
      asked.push(path);
      return pngOf(FRAME.width, FRAME.height);
    },
    sheet: () => null,
  });
  const item = placed(STARTER_PACKS[0] as Pack, 'walk', 'left', 0);
  expect(load(item)).toBe(load(item));
  expect(asked).toEqual([item.file]);
});

test('a reinstalled sheet drops the frames cut from the one it replaces', () => {
  const first = sheetPack('right', 'lib/cat-2/sheet.png#1' as SheetHandle);
  const second = sheetPack('right', 'lib/cat-2/sheet.png#2' as SheetHandle);
  const sheets = new Map<string, Uint8Array>([['lib/cat-2/sheet.png#1', first.png]]);
  const load = pictureLoader({
    file: () => new Uint8Array(0),
    sheet: (h) => sheets.get(h) ?? null,
  });
  const old = placed(first.pack, 'sit', 'right', 1);
  expect(pixel(load(old), 3, 10)).toEqual([3, POSES.indexOf('sit'), 1]);
  sheets.clear();
  sheets.set('lib/cat-2/sheet.png#2', second.png);
  load(placed(second.pack, 'sit', 'right', 1));
  sheets.clear();
  expect(pixel(load(old), 3, 10)).toEqual([0, 0, 0]);
});

test('two packs under a home with a # in its path both keep their frames', () => {
  const cat = sheetPack('right', 'a#b/lib/cat-2/sheet.png#1' as SheetHandle);
  const dog = sheetPack('right', 'a#b/lib/dog-2/sheet.png#1' as SheetHandle);
  const sheets = new Map<string, Uint8Array>([
    ['a#b/lib/cat-2/sheet.png#1', cat.png],
    ['a#b/lib/dog-2/sheet.png#1', dog.png],
  ]);
  const load = pictureLoader({
    file: () => new Uint8Array(0),
    sheet: (h) => sheets.get(h) ?? null,
  });
  const first = placed(cat.pack, 'sit', 'right', 1);
  expect(pixel(load(first), 3, 10)).toEqual([3, POSES.indexOf('sit'), 1]);
  load(placed(dog.pack, 'sit', 'right', 1));
  sheets.clear();
  expect(pixel(load(first), 3, 10)).toEqual([3, POSES.indexOf('sit'), 1]);
});
