import { describe, expect, test } from 'bun:test';
import { inflateSync } from 'node:zlib';
import { visibleWidth } from '@earendil-works/pi-tui';
import { deletePicture, drawPicture, encodePicture } from './kitty';

const noise = (width: number, height: number) => {
  const rgba = new Uint8Array(width * height * 4);
  let seed = 7;
  for (let i = 0; i < rgba.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    rgba[i] = seed >> 16;
  }
  return { width, height, rgba };
};

const sequences = (line: string) =>
  line
    .split('\x1b\\')
    .filter(Boolean)
    .map((part) => {
      const [controls = '', data = ''] = part.slice('\x1b_G'.length).split(';');
      return { controls, data };
    });

describe('drawPicture', () => {
  test('sizes the picture in cells, not pixels, and leaves the cursor where it was', () => {
    const [first] = sequences(
      drawPicture(encodePicture(noise(4, 2)), { id: 9, columns: 5, rows: 2 }),
    );
    expect(first?.controls).toBe('a=T,f=32,o=z,s=4,v=2,C=1,c=5,r=2,i=9,q=2,m=0');
  });

  test('the pixels survive the trip as zlib-compressed RGBA', () => {
    const bitmap = noise(4, 2);
    const [only] = sequences(drawPicture(encodePicture(bitmap), { id: 1, columns: 1, rows: 1 }));
    expect(new Uint8Array(inflateSync(Buffer.from(only?.data ?? '', 'base64')))).toEqual(
      bitmap.rgba,
    );
  });

  test('a large picture is split into chunks of at most 4096 bytes, only the last marked final', () => {
    const picture = encodePicture(noise(100, 84));
    const parts = sequences(drawPicture(picture, { id: 1, columns: 5, rows: 2 }));
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.map((part) => part.data).join('')).toBe(picture.data);
    expect(parts.every((part) => part.data.length <= 4096)).toBe(true);
    expect(parts.map((part) => part.controls.endsWith('m=1'))).toEqual([
      ...parts.slice(1).map(() => true),
      false,
    ]);
    expect(parts.slice(1).every((part) => /^m=[01]$/.test(part.controls))).toBe(true);
  });

  test('takes up no columns, so the strip pads it with spaces itself', () => {
    const line = drawPicture(encodePicture(noise(100, 84)), { id: 1, columns: 5, rows: 2 });
    expect(visibleWidth(line)).toBe(0);
  });
});

test('deletePicture removes one picture by id and frees its data', () => {
  expect(deletePicture(42)).toBe('\x1b_Ga=d,d=I,i=42,q=2;\x1b\\');
});
