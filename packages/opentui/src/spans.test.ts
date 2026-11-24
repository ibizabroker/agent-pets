import { describe, expect, test } from 'bun:test';
import type { Cell } from '@agent-pets/core';
import { spansOf, type Span } from './spans';

const blank: Cell = { ch: ' ', fg: null, bg: null };
const duck: Cell = { ch: '▂', fg: '#ffd84a', bg: '#e0a92a' };

const rowWithDuckAt = (column: number): Cell[] =>
  Array.from({ length: 8 }, (_, i) => (i === column ? duck : blank));

const drawnByOpenTui0511 = (frames: Span[][]): (string | undefined)[] => {
  const reusedByIndex: { text: string; bg: string | undefined }[] = [];
  for (const spans of frames) {
    reusedByIndex.length = spans.length;
    spans.forEach((span, i) => {
      const node = (reusedByIndex[i] ??= { text: '', bg: undefined });
      node.text = span.text;
      node.bg = span.bg ? span.bg : node.bg;
    });
  }
  return reusedByIndex.flatMap((node) => [...node.text].map(() => node.bg));
};

describe('spansOf', () => {
  test('a pet that walks right leaves no background behind on a host that keeps an undefined colour', () => {
    const drawn = drawnByOpenTui0511([spansOf(rowWithDuckAt(0)), spansOf(rowWithDuckAt(6))]);
    expect(drawn).toEqual([...Array(6).fill('transparent'), '#e0a92a', 'transparent']);
  });
});
