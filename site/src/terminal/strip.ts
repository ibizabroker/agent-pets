import { POSES, stripCells, type Cell, type Drawing } from '@agent-pets/core';
import { ART, artUrl, ballUrl, frameUrl } from '../shared/art';
import type { DrawMode } from '../shared/site';
import { BLOCK_RECTS, blockBackground } from './blocks';
import { groupLeft, stripColumns, type CellSize } from './layout';

const preloadPictures = () => {
  for (const pet of Object.values(ART.pets)) {
    for (const pose of POSES) {
      for (let index = 0; index < pet.poses[pose].count; index++) {
        new Image().src = frameUrl(pet.kind, pose, 'left', index);
        new Image().src = frameUrl(pet.kind, pose, 'right', index);
      }
    }
  }
  new Image().src = ballUrl();
};

const place = (element: HTMLElement, left: number, top: number, width: number, height: number) => {
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;
};

const cellElement = (cell: Cell, left: number, top: number, size: CellSize): HTMLElement => {
  const span = document.createElement('span');
  span.className = 'strip-cell';
  place(span, left, top, size.width, size.height);
  const rects = BLOCK_RECTS[cell.ch];
  const ink = cell.fg ?? 'var(--term-fg)';
  if (rects) {
    span.style.background = blockBackground(rects, ink, size.width, size.height);
  } else {
    span.textContent = cell.ch;
    span.style.color = ink;
  }
  if (cell.bg !== null) {
    span.style.backgroundColor = cell.bg;
  }
  return span;
};

export const createStrip = (size: CellSize) => {
  const element = document.createElement('div');
  element.className = 'strip';
  element.setAttribute('role', 'img');
  const pictures = new Map<string, HTMLImageElement>();
  let preloaded = false;
  let drawn = '';

  const drawPictures = (drawing: Drawing, columns: number) => {
    if (!preloaded) {
      preloaded = true;
      preloadPictures();
    }
    const items = drawing.groups.flatMap((group) => {
      const left = groupLeft(group, columns, element.clientWidth, size);
      return group.items.map((item) => ({
        item,
        left: left + (item.column - group.column) * size.width,
      }));
    });
    for (const [id, img] of pictures) {
      if (!items.some(({ item }) => item.id === id)) {
        img.remove();
        pictures.delete(id);
      }
    }
    items.forEach(({ item, left }, layer) => {
      let img = pictures.get(item.id);
      if (!img) {
        img = document.createElement('img');
        img.className = 'strip-picture';
        img.alt = '';
        img.draggable = false;
        pictures.set(item.id, img);
        element.append(img);
      }
      img.style.zIndex = String(layer);
      const src = artUrl(item.file);
      if (img.getAttribute('src') !== src) {
        img.src = src;
      }
      place(img, left, item.top * size.height, item.columns * size.width, item.rows * size.height);
    });
  };

  const drawBlocks = (drawing: Drawing, columns: number) => {
    const blocks = drawing.groups.map((group) => ({
      left: groupLeft(group, columns, element.clientWidth, size),
      rows: stripCells(ART, { ...drawing, groups: [group] }, columns).map((row) =>
        row.slice(group.column, group.column + group.columns),
      ),
    }));
    const signature = JSON.stringify(blocks);
    if (signature === drawn) {
      return;
    }
    drawn = signature;
    element.replaceChildren(
      ...blocks.flatMap(({ left, rows }) =>
        rows.flatMap((row, r) =>
          row.flatMap((cell, c) =>
            cell.ch === ' ' && cell.bg === null
              ? []
              : [cellElement(cell, left + c * size.width, r * size.height, size)],
          ),
        ),
      ),
    );
  };

  let mode: DrawMode | null = null;
  return {
    element,
    columns: () => stripColumns(element.clientWidth, size),
    draw: (drawing: Drawing, drawMode: DrawMode) => {
      if (drawMode !== mode) {
        mode = drawMode;
        drawn = '';
        pictures.clear();
        element.replaceChildren();
        element.dataset['mode'] = drawMode;
      }
      const columns = stripColumns(element.clientWidth, size);
      if (drawMode === 'pictures') {
        drawPictures(drawing, columns);
      } else {
        drawBlocks(drawing, columns);
      }
    },
  };
};
