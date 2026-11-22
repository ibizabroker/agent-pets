import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import {
  BALL_PATH,
  PET_KINDS,
  POSES,
  framePath,
  type ArtManifest,
  type Facing,
  type PetArt,
} from '@agent-pets/core';
import type { Ctx2D } from './ctx';
import { BALL_H, BALL_W, FRAME_H, FRAME_W, drawBall, drawFrame, petArt } from './pets';

const FACINGS: readonly Facing[] = ['right', 'left'];
const asCtx = (c: SKRSContext2D) => c as unknown as Ctx2D;

function write(path: string, data: Uint8Array | string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

export type ExportResult = { readonly manifest: ArtManifest; readonly files: readonly string[] };

export function exportArt(outDir: string): ExportResult {
  const files: string[] = [];
  const emit = (rel: string, data: Uint8Array | string) => {
    write(join(outDir, rel), data);
    files.push(rel);
  };
  const pets = {} as Record<(typeof PET_KINDS)[number], PetArt>;
  const canvas = createCanvas(FRAME_W, FRAME_H);
  const ctx = canvas.getContext('2d');
  for (const kind of PET_KINDS) {
    const art = petArt(kind);
    pets[kind] = art;
    for (const pose of POSES) {
      for (const facing of FACINGS) {
        for (let i = 0; i < art.poses[pose].count; i++) {
          ctx.clearRect(0, 0, FRAME_W, FRAME_H);
          drawFrame(asCtx(ctx), kind, pose, i, facing);
          emit(framePath(kind, pose, facing, i), canvas.toBuffer('image/png'));
        }
      }
    }
  }
  const ball = createCanvas(BALL_W, BALL_H);
  drawBall(asCtx(ball.getContext('2d')));
  emit(BALL_PATH, ball.toBuffer('image/png'));
  const manifest: ArtManifest = { version: 1, pets };
  emit('art.json', JSON.stringify(manifest, null, 2) + '\n');
  return { manifest, files };
}
