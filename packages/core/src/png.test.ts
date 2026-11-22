import { describe, expect, test } from 'bun:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { deflateSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { decodePng, inflateZlib } from './png';

const ART = new URL('../../../harnesses/claude-code/art/', import.meta.url).pathname;
const artFiles = (dir: string) => readdirSync(`${ART}${dir}`).map((f) => `${dir}/${f}`);

/** Ground truth: a second decoder, via @napi-rs/canvas. */
const reference = async (path: string) => {
  const img = await loadImage(readFileSync(`${ART}${path}`));
  const canvas = createCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  return {
    width: img.width,
    height: img.height,
    data: ctx.getImageData(0, 0, img.width, img.height).data,
  };
};

describe('decodePng on the shipped art', () => {
  const sample = [
    'ball.png',
    ...['cat', 'duck', 'crab'].flatMap((k) => [
      artFiles(k)[0]!,
      artFiles(k).at(-1)!,
      artFiles(k)[17]!,
    ]),
  ];
  for (const path of sample) {
    test(`${path} matches the canvas decoder pixel for pixel`, async () => {
      const ours = decodePng(new Uint8Array(readFileSync(`${ART}${path}`)));
      const ref = await reference(path);
      expect([ours.width, ours.height]).toEqual([ref.width, ref.height]);
      expect(Buffer.from(ours.rgba).equals(Buffer.from(ref.data))).toBe(true);
    });
  }

  test("every art file decodes with the manifest's frame size", () => {
    const sizes = new Set<string>();
    for (const kind of ['cat', 'duck', 'crab']) {
      for (const file of artFiles(kind)) {
        const bmp = decodePng(new Uint8Array(readFileSync(`${ART}${file}`)));
        sizes.add(`${bmp.width}x${bmp.height}`);
      }
    }
    expect([...sizes]).toEqual(['100x84']);
    const ball = decodePng(new Uint8Array(readFileSync(`${ART}ball.png`)));
    expect([ball.width, ball.height]).toEqual([20, 42]);
  });
});

describe('inflateZlib', () => {
  const noise = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 2654435761) >>> 24);
  const text = new TextEncoder().encode('the quick brown fox '.repeat(300));
  const cases: [string, Uint8Array, number][] = [
    ['stored', noise(70_000), 0],
    ['fixed huffman', text, 1],
    ['dynamic huffman', text, 9],
    [
      'dynamic huffman on mixed data',
      Uint8Array.from([...noise(5000), ...text, ...noise(5000)]),
      6,
    ],
  ];
  for (const [name, data, level] of cases) {
    test(name, () => {
      const zipped = deflateSync(data, { level, strategy: name === 'fixed huffman' ? 4 : 0 });
      expect(Buffer.from(inflateZlib(new Uint8Array(zipped))).equals(Buffer.from(data))).toBe(true);
    });
  }
});

describe('decodePng filters and formats', () => {
  const chunk = (type: string, body: Uint8Array) => {
    const out = new Uint8Array(12 + body.length);
    new DataView(out.buffer).setUint32(0, body.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(body, 8);
    return out;
  };
  const png = (width: number, height: number, colorType: number, raw: Uint8Array) => {
    const ihdr = new Uint8Array(13);
    new DataView(ihdr.buffer).setUint32(0, width);
    new DataView(ihdr.buffer).setUint32(4, height);
    ihdr.set([8, colorType, 0, 0, 0], 8);
    const parts = [
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', new Uint8Array(deflateSync(raw))),
      chunk('IEND', new Uint8Array()),
    ];
    return Uint8Array.from(parts.flatMap((p) => [...p]));
  };

  test('sub, up, average and paeth filters reconstruct the rows', () => {
    // 2x4 RGB; row r is filtered with filter r+1. Pixels: row0 (10,20,30)(11,21,31) ...
    const px = [
      [10, 20, 30, 11, 21, 31],
      [40, 50, 60, 45, 55, 65],
      [70, 80, 90, 72, 82, 92],
      [5, 15, 25, 100, 110, 120],
    ];
    const rows = px.map((row, y) =>
      row.map((v, x) => {
        const left = x >= 3 ? row[x - 3]! : 0;
        const up = y > 0 ? px[y - 1]![x]! : 0;
        const upLeft = y > 0 && x >= 3 ? px[y - 1]![x - 3]! : 0;
        const pa = Math.abs(left + up - upLeft - left),
          pb = Math.abs(left + up - upLeft - up),
          pc = Math.abs(left + up - upLeft - upLeft);
        const paethPred = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        return (v - [left, up, (left + up) >> 1, paethPred][y]!) & 0xff;
      }),
    );
    const raw = Uint8Array.from(rows.flatMap((r, y) => [y + 1, ...r]));
    const bmp = decodePng(png(2, 4, 2, raw));
    const expected = px.flatMap((row) => [
      row[0]!,
      row[1]!,
      row[2]!,
      255,
      row[3]!,
      row[4]!,
      row[5]!,
      255,
    ]);
    expect([...bmp.rgba]).toEqual(expected);
  });

  test('rejects what it does not support', () => {
    expect(() => decodePng(new Uint8Array([1, 2, 3]))).toThrow();
    expect(() => decodePng(png(1, 1, 3, new Uint8Array([0, 0])))).toThrow('unsupported');
  });
});
