import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { FRAME_H, FRAME_W, parsePetJson, sheetRow, type Pose, type Side } from '../src/format';
import { renderSheet, renderThumb } from '../src/render';
import draw from './fixtures/pets/cat-1/draw';

const fixture = (...parts: string[]) => join(import.meta.dir, 'fixtures', ...parts);
const cat = parsePetJson(JSON.parse(readFileSync(fixture('pets', 'cat-1', 'pet.json'), 'utf8')));
const both = { ...cat, facing: 'both' as const };

const pixels = async (png: Buffer, x = 0, y = 0, w = FRAME_W, h = FRAME_H) => {
  const image = await loadImage(png);
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, -x, -y);
  return { width: image.width, height: image.height, data: ctx.getImageData(0, 0, w, h).data };
};

const maxDiff = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => {
  let max = 0;
  for (let i = 0; i < a.length; i++) {
    max = Math.max(max, Math.abs(a[i]! - b[i]!));
  }
  return max;
};

describe('renderSheet', () => {
  test('sizes a facing right sheet to one row per pose', async () => {
    const { width, height } = await pixels(renderSheet(cat, draw));
    expect({ width, height }).toEqual({ width: 12 * FRAME_W, height: 4 * FRAME_H });
  });

  test('adds left rows for a facing both sheet', async () => {
    const { width, height } = await pixels(renderSheet(both, draw));
    expect({ width, height }).toEqual({ width: 12 * FRAME_W, height: 8 * FRAME_H });
  });

  test('renders the same bytes every time', () => {
    expect(renderSheet(both, draw).equals(renderSheet(both, draw))).toBe(true);
    expect(renderThumb(draw).equals(renderThumb(draw))).toBe(true);
  });

  const frames: [Pose, Side, number][] = [
    ['walk', 'right', 1],
    ['sit', 'right', 1],
    ['sleep', 'right', 1],
    ['play', 'right', 1],
    ['sleep', 'left', 1],
  ];
  for (const [pose, side, i] of frames) {
    test(`matches the main repo's ${pose}-${side}-${i} frame exactly`, async () => {
      const sheet = await pixels(
        renderSheet(both, draw),
        i * FRAME_W,
        sheetRow(pose, side) * FRAME_H,
      );
      const reference = await pixels(
        readFileSync(fixture('reference', `cat-${pose}-${side}-${i}.png`)),
      );
      expect(maxDiff(sheet.data, reference.data)).toBe(0);
    });
  }
});

describe('renderThumb', () => {
  test("is the main repo's first sit frame", async () => {
    const thumb = await pixels(renderThumb(draw));
    const reference = await pixels(readFileSync(fixture('reference', 'cat-sit-right-0.png')));
    expect({ width: thumb.width, height: thumb.height }).toEqual({
      width: FRAME_W,
      height: FRAME_H,
    });
    expect(maxDiff(thumb.data, reference.data)).toBe(0);
  });
});
