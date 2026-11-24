import { runsOf, type Cell } from '@agent-pets/core';

export type Span = { readonly text: string; readonly fg: string; readonly bg: string };

const UNCOLOURED = 'transparent';

export const spansOf = (row: readonly Cell[]): Span[] =>
  runsOf(row).map((run) => ({
    text: run.text,
    fg: run.fg ?? UNCOLOURED,
    bg: run.bg ?? UNCOLOURED,
  }));
