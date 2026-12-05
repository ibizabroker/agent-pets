import type { Cell } from '@agent-pets/core';
import { paintCell } from '../terminal/blocks';
import type { CellSize } from '../terminal/layout';

export const paintBlocks = (
  target: HTMLElement,
  cells: readonly (readonly Cell[])[],
  size: CellSize,
): void => {
  target.replaceChildren(
    ...cells.flat().map((cell) => {
      const node = target.ownerDocument.createElement('span');
      node.className = 'pet-cell';
      paintCell(node, cell, size);
      return node;
    }),
  );
};
