import { describe, expect, test } from 'bun:test';
import { pickBlock } from './cells';

describe('pickBlock', () => {
  test('stretches fewer block frames over the picture frames, as the harness does', () => {
    const picked = [0, 1, 2, 3, 4, 5].map((i) => pickBlock(['a', 'b'], i, 6));
    expect(picked).toEqual(['a', 'a', 'a', 'b', 'b', 'b']);
  });

  test('skips block frames past the picture frame count', () => {
    expect([0, 1, 2].map((i) => pickBlock(['a', 'b', 'c', 'd'], i, 3))).toEqual(['a', 'b', 'c']);
  });
});
