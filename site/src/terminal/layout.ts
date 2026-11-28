import { MIN_COLUMNS_FOR_STRIP, type Group } from '@agent-pets/core';

export type CellSize = { readonly width: number; readonly height: number };

export const stripColumns = (widthPx: number, size: CellSize): number =>
  Math.max(MIN_COLUMNS_FOR_STRIP, Math.floor(widthPx / size.width));

export const groupLeft = (
  group: Pick<Group, 'column' | 'columns'>,
  columns: number,
  widthPx: number,
  size: CellSize,
): number => {
  const room = columns - group.columns;
  if (columns * size.width <= widthPx || room <= 0) {
    return group.column * size.width;
  }
  return Math.round((group.column * (widthPx - group.columns * size.width)) / room);
};
