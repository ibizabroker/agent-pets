import { expect, test } from 'bun:test';
import { createCanvas } from '@napi-rs/canvas';
import {
  PET_KINDS,
  PLAY_MS,
  STARTER_POSES,
  TICK_MS,
  createWorld,
  scene,
  type ArtManifest,
  type RosterId,
  type PetKind,
  type Pose,
} from '@agent-pets/core';
import type { Ctx2D } from './ctx';
import { FRAME_H, FRAME_W, drawFrame, petArt } from './pets';

test.each(PET_KINDS)('the %s plays its whole celebration before it ends', (kind) => {
  const { count, fps } = petArt(kind).poses.play;
  expect((count / fps) * 1000).toBeLessThanOrEqual(PLAY_MS + 1);
});

test.each(PET_KINDS)('the %s timing agrees with STARTER_POSES', (kind) => {
  expect(petArt(kind).poses).toEqual(STARTER_POSES[kind]);
});

const manifest: ArtManifest = {
  version: 1,
  pets: Object.fromEntries(PET_KINDS.map((k) => [k, petArt(k)])) as ArtManifest['pets'],
};

const alphaOf = (kind: PetKind, pose: Pose, frame: number) => {
  const canvas = createCanvas(FRAME_W, FRAME_H);
  const g = canvas.getContext('2d');
  drawFrame(g as unknown as Ctx2D, kind, pose, frame, 'right');
  const { data } = g.getImageData(0, 0, FRAME_W, FRAME_H);
  return (x: number, y: number) => data[(y * FRAME_W + x) * 4 + 3]!;
};

const feetLift = (kind: PetKind, frame: number): number => {
  const alpha = alphaOf(kind, 'play', frame);
  for (let y = FRAME_H - 1; y >= 0; y--) {
    for (let x = 0; x < FRAME_W; x++) {
      if (alpha(x, y) > 128) {
        return FRAME_H - 1 - y;
      }
    }
  }
  return 0;
};

const headHeight = (kind: PetKind, pose: Pose, frame: number): number => {
  const alpha = alphaOf(kind, pose, frame);
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = FRAME_W / 2; x < FRAME_W; x++) {
      if (alpha(x, y) > 128) {
        return FRAME_H - y;
      }
    }
  }
  return 0;
};

const centerX = (kind: PetKind, pose: Pose, frame: number): number => {
  const alpha = alphaOf(kind, pose, frame);
  let sum = 0,
    n = 0;
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      if (alpha(x, y) > 128) {
        sum += x;
        n++;
      }
    }
  }
  return sum / n;
};

const shownFrames = (kind: PetKind, tickPhaseMs: number): number[] => {
  const world = {
    ...createWorld(0, 80),
    pets: [
      {
        id: 'p' as RosterId,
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

const BEAT: Record<PetKind, 'hop' | 'bow-then-lunge'> = {
  cat: 'hop',
  duck: 'hop',
  crab: 'hop',
  dog: 'bow-then-lunge',
};
const TICK_PHASES = [0, 40, 80, 120];
const kindsThat = (beat: (typeof BEAT)[PetKind]) => PET_KINDS.filter((k) => BEAT[k] === beat);

test.each(kindsThat('hop').flatMap((kind) => TICK_PHASES.map((phase) => [kind, phase] as const)))(
  'the %s bounces twice in a celebration seen at the tick (tick phase %d ms)',
  (kind, phase) => {
    const lifts = shownFrames(kind, phase).map((f) => feetLift(kind, f));
    expect(bounces(lifts)).toBe(2);
  },
);

test.each(
  kindsThat('bow-then-lunge').flatMap((kind) => TICK_PHASES.map((phase) => [kind, phase] as const)),
)(
  'the %s bows low and lunges forward twice, never rearing up, in a celebration seen at the tick (tick phase %d ms)',
  (kind, phase) => {
    const walk = [0, 1, 2, 3, 4, 5];
    const heads = walk.map((f) => headHeight(kind, 'walk', f));
    const low = Math.min(...heads) - 3,
      high = Math.max(...heads) + 6,
      forward = Math.max(...walk.map((f) => centerX(kind, 'walk', f))) + 2;
    const shown = shownFrames(kind, phase);
    const beats = shown
      .map((f) =>
        centerX(kind, 'play', f) > forward
          ? 'lunge'
          : headHeight(kind, 'play', f) < low
            ? 'bow'
            : null,
      )
      .filter((b) => b !== null)
      .filter((b, i, a) => b !== a[i - 1]);
    expect(beats).toEqual(['bow', 'lunge', 'bow', 'lunge']);
    expect(Math.max(...shown.map((f) => headHeight(kind, 'play', f)))).toBeLessThanOrEqual(high);
  },
);
