import { afterAll, beforeAll, expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { BALL_PATH, PET_KINDS, POSES, framePath, type ArtManifest } from '@agent-pets/core';
import { exportArt } from '../src/export';

let dir = '';
let manifest: ArtManifest;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'sprites-'));
  exportArt(dir);
  manifest = JSON.parse(readFileSync(join(dir, 'art.json'), 'utf8'));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

async function alphaRows(path: string) {
  const img = await loadImage(path);
  const c = createCanvas(img.width, img.height);
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const { data } = g.getImageData(0, 0, img.width, img.height);
  const opaque = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < img.width; x++) {
        if (data[(y * img.width + x) * 4 + 3]! > 0) {
          return true;
        }
      }
    }
    return false;
  };
  return { width: img.width, height: img.height, opaque };
}

test('manifest lists every pet with every pose', () => {
  expect(manifest.version).toBe(1);
  for (const kind of PET_KINDS) {
    const pet = manifest.pets[kind];
    expect(pet.kind).toBe(kind);
    expect(pet.box).toEqual({ columns: 5, rows: 2 });
    for (const pose of POSES) {
      expect(pet.poses[pose].count).toBeGreaterThan(0);
      expect(pet.poses[pose].fps).toBeGreaterThan(0);
    }
  }
});

test('each pose has exactly count 100x84 frames per facing, drawn in the lower part', async () => {
  for (const kind of PET_KINDS) {
    for (const pose of POSES) {
      const { count } = manifest.pets[kind].poses[pose];
      for (const facing of ['right', 'left'] as const) {
        expect(existsSync(join(dir, framePath(kind, pose, facing, count)))).toBe(false);
        for (let i = 0; i < count; i++) {
          const f = await alphaRows(join(dir, framePath(kind, pose, facing, i)));
          expect([f.width, f.height]).toEqual([100, 84]);
          expect(f.opaque(21, 84)).toBe(true);
          if (pose !== 'sleep') {
            expect(f.opaque(0, 8)).toBe(false);
          }
        }
      }
    }
  }
});

test('ball image exists', () => {
  expect(existsSync(join(dir, BALL_PATH))).toBe(true);
});
