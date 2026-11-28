import { describe, expect, test } from 'bun:test';
import { BALL_CELL, CELL_ART } from '@agent-pets/core';
import { BLOCK_RECTS, blockBackground } from './blocks';

const isBlockElement = (ch: string) => {
  const code = ch.codePointAt(0) ?? 0;
  return code >= 0x2580 && code <= 0x259f;
};

describe('block elements', () => {
  test('every block element in the shipped cell art is drawn as geometry', () => {
    const used = new Set([BALL_CELL.ch]);
    for (const poses of Object.values(CELL_ART)) {
      for (const frames of Object.values(poses)) {
        for (const cell of frames.flat(2)) {
          used.add(cell.ch);
        }
      }
    }
    const missing = [...used].filter((ch) => isBlockElement(ch) && !(ch in BLOCK_RECTS));
    expect(missing).toEqual([]);
  });

  test('halves meet on whole pixels with no seam on a 10 by 21 cell', () => {
    expect(blockBackground(BLOCK_RECTS['▀']!, 'red', 10, 21)).toBe(
      'linear-gradient(red, red) 0px 0px / 10px 11px no-repeat',
    );
    expect(blockBackground(BLOCK_RECTS['▄']!, 'red', 10, 21)).toBe(
      'linear-gradient(red, red) 0px 11px / 10px 10px no-repeat',
    );
    expect(blockBackground(BLOCK_RECTS['▚']!, 'red', 10, 21)).toBe(
      'linear-gradient(red, red) 0px 0px / 5px 11px no-repeat, linear-gradient(red, red) 5px 11px / 5px 10px no-repeat',
    );
  });
});
