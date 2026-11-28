import { POSES, stripCells, type Cell, type Drawing } from '@agent-pets/core';
import { ART, artUrl, ballUrl, frameUrl } from '../shared/art';
import type { DrawMode } from '../shared/site';
import { BLOCK_RECTS, blockBackground } from './blocks';

export type CellSize = { readonly width: number; readonly height: number };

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

const cellElement = (cell: Cell, column: number, row: number, size: CellSize): HTMLElement => {
  const span = document.createElement('span');
  span.className = 'strip-cell';
  place(span, column * size.width, row * size.height, size.width, size.height);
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

export const createStrip = () => {
  const element = document.createElement('div');
  element.className = 'strip';
  element.setAttribute('role', 'img');
  const pictures = new Map<string, HTMLImageElement>();
  let preloaded = false;
  let drawn = '';

  const drawPictures = (drawing: Drawing, size: CellSize) => {
    if (!preloaded) {
      preloaded = true;
      preloadPictures();
    }
    const items = drawing.groups.flatMap((group) => group.items);
    for (const [id, img] of pictures) {
      if (!items.some((item) => item.id === id)) {
        img.remove();
        pictures.delete(id);
      }
    }
    items.forEach((item, layer) => {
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
      place(
        img,
        item.column * size.width,
        item.top * size.height,
        item.columns * size.width,
        item.rows * size.height,
      );
    });
  };

  const drawBlocks = (drawing: Drawing, columns: number, size: CellSize) => {
    const rows = stripCells(ART, drawing, columns);
    const signature = JSON.stringify(rows);
    if (signature === drawn) {
      return;
    }
    drawn = signature;
    element.replaceChildren(
      ...rows.flatMap((row, r) =>
        row.flatMap((cell, c) =>
          cell.ch === ' ' && cell.bg === null ? [] : [cellElement(cell, c, r, size)],
        ),
      ),
    );
  };

  let mode: DrawMode | null = null;
  return {
    element,
    draw: (drawing: Drawing, drawMode: DrawMode, columns: number, size: CellSize) => {
      if (drawMode !== mode) {
        mode = drawMode;
        drawn = '';
        pictures.clear();
        element.replaceChildren();
        element.dataset['mode'] = drawMode;
      }
      if (drawMode === 'pictures') {
        drawPictures(drawing, size);
      } else {
        drawBlocks(drawing, columns, size);
      }
    },
  };
};
