import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from '../scripts/blocks';
import { draftBlocks, type Rgba } from '../src/blocks-draft';
import {
  FRAME_H,
  FRAME_W,
  parseBlocksJson,
  parsePetJson,
  parseSha256,
  sheetRow,
  sheetSize,
  type PetJson,
} from '../src/format';
import { petJson } from '../src/format/fixtures.test-util';
import { renderSheet } from '../src/render';
import draw from './fixtures/pets/cat-1/draw';

const SHA = parseSha256('b'.repeat(64), 'sheetSha256');
const catPath = join(import.meta.dir, 'fixtures', 'pets', 'cat-1', 'pet.json');
const cat = parsePetJson(JSON.parse(readFileSync(catPath, 'utf8')));
const one = { count: 1, fps: 1 };
const tiny = parsePetJson({
  ...petJson(),
  facing: 'both',
  poses: { walk: one, sit: one, sleep: one, play: one },
});

const blank = (pet: PetJson): Rgba => {
  const { width, height } = sheetSize(pet);
  return { width, height, data: new Uint8Array(width * height * 4) };
};

const fill = (sheet: Rgba, x0: number, y0: number, w: number, h: number, rgb: number[]) => {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      sheet.data.set([...rgb, 255], (y * sheet.width + x) * 4);
    }
  }
};

describe('draftBlocks', () => {
  test('drafts the fixture cat into a valid blocks.json', async () => {
    const blocks = draftBlocks(await decodePng(renderSheet(cat, draw)), cat, SHA);
    expect(parseBlocksJson(JSON.parse(JSON.stringify(blocks)), cat)).toEqual(blocks);
    expect(blocks.sheetSha256).toBe(SHA);
    expect(blocks.left).toBeUndefined();
    expect(Object.keys(blocks.palette).length).toBeLessThanOrEqual(9);
    expect(blocks.right.walk.some((f) => f.glyphs.join('').trim() !== '')).toBe(true);
  });

  test('drafts the same blocks from the same sheet', async () => {
    const sheet = await decodePng(renderSheet(cat, draw));
    expect(draftBlocks(sheet, cat, SHA)).toEqual(draftBlocks(sheet, cat, SHA));
  });

  test('leaves transparent cells blank with a null color', () => {
    const sheet = blank(tiny);
    fill(sheet, 0, sheetRow('sit', 'right') * FRAME_H, FRAME_W / 5, FRAME_H, [240, 160, 60]);
    const blocks = draftBlocks(sheet, tiny, SHA);
    expect(blocks.palette).toEqual({ '.': null, a: '#f0a03c' });
    expect(blocks.right.sit).toEqual([
      { glyphs: ['█    ', '█    '], fg: ['a....', 'a....'], bg: ['.....', '.....'] },
    ]);
    expect(blocks.right.walk).toEqual([
      { glyphs: ['     ', '     '], fg: ['.....', '.....'], bg: ['.....', '.....'] },
    ]);
  });

  test('splits a cell into quadrants with two colors', () => {
    const sheet = blank(tiny);
    const top = sheetRow('walk', 'right') * FRAME_H;
    fill(sheet, 0, top, FRAME_W / 10, FRAME_H / 4, [0, 0, 0]);
    fill(sheet, FRAME_W / 10, top, FRAME_W / 10, FRAME_H / 4, [255, 255, 255]);
    fill(sheet, 0, top + FRAME_H / 4, FRAME_W / 10, FRAME_H / 4, [255, 255, 255]);
    fill(sheet, FRAME_W / 10, top + FRAME_H / 4, FRAME_W / 10, FRAME_H / 4, [0, 0, 0]);
    const [frame] = draftBlocks(sheet, tiny, SHA).right.walk;
    expect(frame).toEqual({
      glyphs: ['▚    ', '     '],
      fg: ['a....', '.....'],
      bg: ['b....', '.....'],
    });
  });

  test('draws left grids only for a pet that faces both ways', () => {
    const sheet = blank(tiny);
    fill(sheet, 0, sheetRow('play', 'left') * FRAME_H, FRAME_W, FRAME_H, [10, 20, 30]);
    const blocks = draftBlocks(sheet, tiny, SHA);
    expect(blocks.left?.play[0]?.glyphs).toEqual(['█████', '█████']);
    expect(blocks.right.play[0]?.glyphs).toEqual(['     ', '     ']);
  });

  test('drafts a valid blocks.json from a sheet of only translucent pixels', () => {
    const sheet = blank(tiny);
    for (let i = 0; i < sheet.data.length; i += 4) {
      sheet.data.set([200, 40, 40, 100], i);
    }
    const blocks = draftBlocks(sheet, tiny, SHA);
    expect(() => parseBlocksJson(JSON.parse(JSON.stringify(blocks)), tiny)).not.toThrow();
    expect(blocks.right.walk[0]?.fg).toEqual(['.....', '.....']);
  });

  test('keeps fewer frames only when they play back the same', () => {
    const pet = parsePetJson({
      ...petJson(),
      poses: { ...petJson().poses, walk: { count: 4, fps: 1 } },
    });
    const sheet = blank(pet);
    const top = sheetRow('walk', 'right') * FRAME_H;
    fill(sheet, 2 * FRAME_W, top, FRAME_W, FRAME_H, [10, 20, 30]);
    fill(sheet, 3 * FRAME_W, top, FRAME_W, FRAME_H, [10, 20, 30]);
    const walk = draftBlocks(sheet, pet, SHA).right.walk;
    expect(walk.map((f) => f.glyphs[0])).toEqual(['     ', '█████']);
    expect(draftBlocks(sheet, pet, SHA).right.sit).toHaveLength(1);
  });

  test('plays every original frame back when 12 frames collapse to 7', () => {
    const pet = parsePetJson({
      ...petJson(),
      poses: { ...petJson().poses, walk: { count: 12, fps: 1 } },
    });
    const sheet = blank(pet);
    const top = sheetRow('walk', 'right') * FRAME_H;
    const step = (i: number) => Math.floor((i * 7) / 12);
    for (let i = 0; i < 12; i++) {
      fill(sheet, i * FRAME_W, top, (step(i) + 1) * 10, FRAME_H, [10, 20, 30]);
    }
    const kept = draftBlocks(sheet, pet, SHA).right.walk;
    expect(kept).toHaveLength(7);
    for (let i = 0; i < 12; i++) {
      const width = (step(i) + 1) * 10;
      const row = '█'.repeat(Math.floor(width / 20)) + (width % 20 === 0 ? '' : '▌');
      const expected = row.padEnd(5, ' ');
      expect(kept[Math.floor((i * kept.length) / 12)]?.glyphs[0]).toBe(expected);
    }
  });
});
