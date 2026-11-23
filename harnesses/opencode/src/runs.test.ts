import { describe, expect, test } from 'bun:test';
import type { Cell } from '@agent-pets/core';
import { runsOf } from './runs';

const cell = (ch: string, fg: string | null, bg: string | null): Cell => ({ ch, fg, bg });

describe('runsOf', () => {
  test('joins neighbours that share colours into one run', () => {
    const row = [cell(' ', null, null), cell(' ', null, null), cell('x', '#fff', '#000')];
    expect(runsOf(row)).toEqual([
      { text: '  ', fg: undefined, bg: undefined },
      { text: 'x', fg: '#fff', bg: '#000' },
    ]);
  });

  test('a null background stays undefined so the host shows through', () => {
    expect(runsOf([cell('●', '#ff5d73', null)])[0]?.bg).toBeUndefined();
  });

  test('an empty row has no runs', () => {
    expect(runsOf([])).toEqual([]);
  });
});
