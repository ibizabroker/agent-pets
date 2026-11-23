import { expect, test } from 'bun:test';
import { PET_KINDS, PLAY_MS } from '@agent-pets/core';
import { petArt } from './pets';

test.each(PET_KINDS)('the %s plays its whole celebration before it ends', (kind) => {
  const { count, fps } = petArt(kind).poses.play;
  expect((count / fps) * 1000).toBeLessThanOrEqual(PLAY_MS + 1);
});
