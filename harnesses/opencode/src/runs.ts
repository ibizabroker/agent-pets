import type { Cell } from '@agent-pets/core';

export type Run = {
  readonly text: string;
  readonly fg: string | undefined;
  readonly bg: string | undefined;
};

export const runsOf = (row: readonly Cell[]): Run[] => {
  const runs: Run[] = [];
  for (const cell of row) {
    const fg = cell.fg ?? undefined;
    const bg = cell.bg ?? undefined;
    const last = runs.at(-1);
    if (last && last.fg === fg && last.bg === bg) {
      runs[runs.length - 1] = { ...last, text: last.text + cell.ch };
    } else {
      runs.push({ text: cell.ch, fg, bg });
    }
  }
  return runs;
};
