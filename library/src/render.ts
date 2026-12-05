import { createCanvas, type Canvas } from '@napi-rs/canvas';
import type { Ctx2D } from '@agent-pets/sprites/ctx';
import {
  FRAME_H,
  FRAME_W,
  POSES,
  sheetRow,
  sheetSize,
  sidesOf,
  type PetJson,
  type Pose,
  type Side,
} from './format';

export type DrawFn = (c: Ctx2D, pose: Pose, frame: number, facing: Side) => void;

const drawFrame = (frame: Canvas, draw: DrawFn, pose: Pose, index: number, side: Side): Canvas => {
  const ctx = frame.getContext('2d');
  ctx.clearRect(0, 0, FRAME_W, FRAME_H);
  draw(ctx as unknown as Ctx2D, pose, index, side);
  return frame;
};

export const renderSheet = (pet: Pick<PetJson, 'facing' | 'poses'>, draw: DrawFn): Buffer => {
  const { width, height } = sheetSize(pet);
  const sheet = createCanvas(width, height);
  const ctx = sheet.getContext('2d');
  const frame = createCanvas(FRAME_W, FRAME_H);
  for (const side of sidesOf(pet.facing)) {
    for (const pose of POSES) {
      for (let i = 0; i < pet.poses[pose].count; i++) {
        drawFrame(frame, draw, pose, i, side);
        ctx.drawImage(frame, i * FRAME_W, sheetRow(pose, side) * FRAME_H);
      }
    }
  }
  return sheet.toBuffer('image/png');
};

export const renderThumb = (draw: DrawFn): Buffer =>
  drawFrame(createCanvas(FRAME_W, FRAME_H), draw, 'sit', 0, 'right').toBuffer('image/png');
