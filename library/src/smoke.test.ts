import { expect, test } from 'bun:test';
import { FRAME_H, FRAME_W } from '@agent-pets/sprites';

test('library pets share the starter frame size', () => {
  expect([FRAME_W, FRAME_H]).toEqual([100, 84]);
});
