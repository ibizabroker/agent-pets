import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas';
import {
  FRAME_H,
  FRAME_W,
  POSES,
  parsePetJson,
  sheetRow,
  sheetSize,
  sidesOf,
} from '../../../../library/src/format';
import { report } from './common';

export type Pixels = {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
};

export const cropCanvas = async (
  png: Buffer,
  x: number,
  y: number,
  w: number,
  h: number,
): Promise<Canvas> => {
  const canvas = createCanvas(w, h);
  canvas.getContext('2d').drawImage(await loadImage(png), -x, -y);
  return canvas;
};

const pixelsOf = (canvas: Canvas): Pixels => ({
  width: canvas.width,
  height: canvas.height,
  data: canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data,
});

export const readPixels = async (
  png: Buffer,
  x = 0,
  y = 0,
  w?: number,
  h?: number,
): Promise<Pixels> => {
  const image = await loadImage(png);
  return pixelsOf(await cropCanvas(png, x, y, w ?? image.width, h ?? image.height));
};

export const compare = (a: Pixels, b: Pixels): { pixels: number; max: number } => {
  let pixels = 0;
  let max = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    let worst = 0;
    for (let c = 0; c < 4; c++) {
      worst = Math.max(worst, Math.abs(a.data[i + c]! - b.data[i + c]!));
    }
    pixels += worst > 0 ? 1 : 0;
    max = Math.max(max, worst);
  }
  return { pixels, max };
};

export const diff = async (aPath: string, bPath: string, out: string | undefined) => {
  const a = await readPixels(readFileSync(aPath));
  const b = await readPixels(readFileSync(bPath));
  if (a.width !== b.width || a.height !== b.height) {
    report('FAIL', `${aPath} is ${a.width}x${a.height}, ${bPath} is ${b.width}x${b.height}`);
    return;
  }
  const { pixels, max } = compare(a, b);
  report(
    pixels === 0 ? 'ok' : 'FAIL',
    `${pixels} of ${a.width * a.height} pixels differ, max channel diff ${max}: ${aPath} vs ${bPath}`,
  );
  if (out !== undefined) {
    const canvas = createCanvas(a.width, a.height);
    const ctx = canvas.getContext('2d');
    ctx.globalAlpha = 0.25;
    ctx.drawImage(await loadImage(readFileSync(aPath)), 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ff0000';
    for (let i = 0; i < a.data.length; i += 4) {
      if (a.data.slice(i, i + 4).some((v, c) => v !== b.data[i + c])) {
        ctx.fillRect((i / 4) % a.width, Math.floor(i / 4 / a.width), 1, 1);
      }
    }
    writeFileSync(out, canvas.toBuffer('image/png'));
    report('ok', `diff image ${out}, differing pixels in red`);
  }
};

export const frames = async (
  sheetPath: string,
  petPath: string,
  out: string,
  ref: string | undefined,
  scale: number,
) => {
  const pet = parsePetJson(JSON.parse(readFileSync(petPath, 'utf8')));
  const sheet = readFileSync(sheetPath);
  const image = await loadImage(sheet);
  const want = sheetSize(pet);
  const sized = image.width === want.width && image.height === want.height;
  report(
    sized ? 'ok' : 'FAIL',
    `${sheetPath} is ${image.width}x${image.height}, pet.json implies ${want.width}x${want.height}`,
  );
  mkdirSync(out, { recursive: true });
  let written = 0;
  for (const side of sidesOf(pet.facing)) {
    for (const pose of POSES) {
      for (let i = 0; i < pet.poses[pose].count; i++) {
        const name = `${pose}-${side}-${i}.png`;
        const canvas = await cropCanvas(
          sheet,
          i * FRAME_W,
          sheetRow(pose, side) * FRAME_H,
          FRAME_W,
          FRAME_H,
        );
        writeFileSync(join(out, name), canvas.toBuffer('image/png'));
        written++;
        const frame = pixelsOf(canvas);
        if (frame.data.every((v, j) => j % 4 !== 3 || v === 0)) {
          report('FAIL', `${name} is empty`);
        }
        const reference = ref === undefined ? '' : join(ref, `${pet.species}-${name}`);
        if (reference !== '' && existsSync(reference)) {
          const { pixels, max } = compare(frame, await readPixels(readFileSync(reference)));
          report(
            pixels === 0 ? 'ok' : 'FAIL',
            `${name} vs ${reference}: ${pixels} pixels differ, max channel diff ${max}`,
          );
        }
      }
    }
  }
  report('ok', `${written} frames written to ${out}`);
  const big = createCanvas(image.width * scale, image.height * scale);
  const ctx = big.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, big.width, big.height);
  writeFileSync(join(out, `sheet@${scale}x.png`), big.toBuffer('image/png'));
  report('ok', `nearest-neighbor ${scale}x sheet ${join(out, `sheet@${scale}x.png`)}`);
};
