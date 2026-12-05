import { POSES, type PetArt, type Pose } from '@agent-pets/core';

export const HOLD_MS = 3200;

export type Showing = { readonly pose: Pose; readonly frame: number };

export const showingAt = (art: Pick<PetArt, 'poses'>, elapsedMs: number): Showing => {
  const step = Math.floor(elapsedMs / HOLD_MS);
  const pose = POSES[step % POSES.length] as Pose;
  const { fps, count } = art.poses[pose];
  const intoPoseS = (elapsedMs - step * HOLD_MS) / 1000;
  return { pose, frame: Math.floor(intoPoseS * fps) % Math.max(1, count) };
};
