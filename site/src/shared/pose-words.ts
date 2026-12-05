import type { Pose } from '@agent-pets/core';

export const POSE_WORDS: Readonly<Record<Pose, string>> = {
  walk: 'walking',
  sit: 'sitting',
  sleep: 'sleeping',
  play: 'playing',
};
