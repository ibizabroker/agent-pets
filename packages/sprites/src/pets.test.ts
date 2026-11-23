import { expect, test } from 'bun:test';
import { createCanvas } from '@napi-rs/canvas';
import {
  PET_KINDS,
  PLAY_MS,
  TICK_MS,
  createWorld,
  scene,
  type ArtManifest,
  type PetId,
  type PetKind,
} from '@agent-pets/core';
import type { Ctx2D } from './ctx';
import { FRAME_H, FRAME_W, drawFrame, petArt } from './pets';

test.each(PET_KINDS)('the %s plays its whole celebration before it ends', (kind) => {
  const { count, fps } = petArt(kind).poses.play;
  expect((count / fps) * 1000).toBeLessThanOrEqual(PLAY_MS + 1);
});

const manifest: ArtManifest = {
  version: 1,
  pets: Object.fromEntries(PET_KINDS.map((k) => [k, petArt(k)])) as ArtManifest['pets'],
};

const feetLift = (kind: PetKind, frame: number): number => {
  const canvas = createCanvas(FRAME_W, FRAME_H);
  const g = canvas.getContext('2d');
  drawFrame(g as unknown as Ctx2D, kind, 'play', frame, 'right');
  const { data } = g.getImageData(0, 0, FRAME_W, FRAME_H);
  for (let y = FRAME_H - 1; y >= 0; y--) {
    for (let x = 0; x < FRAME_W; x++) {
      if (data[(y * FRAME_W + x) * 4 + 3]! > 128) {
        return FRAME_H - 1 - y;
      }
    }
  }
  return 0;
};

const shownFrames = (kind: PetKind, tickPhaseMs: number): number[] => {
  const world = {
    ...createWorld(0, 80),
    pets: [
      {
        id: 'p' as PetId,
        kind,
        name: kind,
        x: 0,
        facing: 'right' as const,
        activity: { kind: 'play' as const, untilMs: PLAY_MS },
        activitySinceMs: 0,
      },
    ],
  };
  const frames: number[] = [];
  for (let t = tickPhaseMs; t < PLAY_MS; t += TICK_MS) {
    frames.push(scene({ ...world, nowMs: t }, manifest).pets[0]!.frame);
  }
  return frames;
};

const bounces = (lifts: readonly number[]): number => {
  const s = [0, ...lifts, 0].filter((v, i, a) => i === 0 || v !== a[i - 1]);
  return s.filter((v, i) => i > 0 && i < s.length - 1 && v > s[i - 1]! && v > s[i + 1]!).length;
};

test.each(PET_KINDS.flatMap((kind) => [0, 40, 80, 120].map((phase) => [kind, phase] as const)))(
  'the %s bounces twice in a celebration seen at the tick (tick phase %d ms)',
  (kind, phase) => {
    const lifts = shownFrames(kind, phase).map((f) => feetLift(kind, f));
    expect(bounces(lifts)).toBe(2);
  },
);
