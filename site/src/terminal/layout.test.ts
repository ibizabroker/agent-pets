import { describe, expect, test } from 'bun:test';
import { MIN_COLUMNS_FOR_STRIP } from '@agent-pets/core';
import { groupLeft, stripColumns } from './layout';

const CELL = { width: 10, height: 21 };

describe('strip layout', () => {
  test('a wide strip gets one column per 10 px and exact cell positions', () => {
    expect(stripColumns(1205, CELL)).toBe(120);
    expect(groupLeft({ column: 37, columns: 5 }, 120, 1205, CELL)).toBe(370);
  });

  test('a phone strip still gets the fewest columns the runtime draws', () => {
    expect(stripColumns(286, CELL)).toBe(MIN_COLUMNS_FOR_STRIP);
  });

  test('on a narrow strip pets keep their size and their spacing tightens to fit', () => {
    const columns = MIN_COLUMNS_FOR_STRIP;
    expect(groupLeft({ column: 0, columns: 5 }, columns, 286, CELL)).toBe(0);
    const rightmost = groupLeft({ column: columns - 5, columns: 5 }, columns, 286, CELL);
    expect(rightmost + 5 * CELL.width).toBe(286);
    const ball = groupLeft({ column: columns - 1, columns: 1 }, columns, 286, CELL);
    expect(ball + CELL.width).toBe(286);
  });
});
