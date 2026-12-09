import { POSES, stripCells, type Cell, type Drawing } from '@agent-pets/core';
import { ART, artUrl, ballUrl, frameUrl } from '../shared/art';
import type { DrawMode } from '../shared/site';
import { paintCell } from './blocks';
import { groupLeft, stripColumns, type CellSize } from './layout';
import { paintSheet, type SheetSize } from './sheetPaint';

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
  paintCell(span, cell, size);
  return span;
};

export const createStrip = (size: CellSize) => {
  const element = document.createElement('div');
  element.className = 'strip';
  element.setAttribute('role', 'img');
  const pictures = new Map<string, HTMLElement>();
  const sheets = new Map<string, SheetSize | null>();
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
      const picture = item.picture;
      const tag = picture.from === 'file' ? 'IMG' : 'DIV';
      let node = pictures.get(item.id);
      if (node && node.tagName !== tag) {
        node.remove();
        node = undefined;
      }
      if (!node) {
        node = document.createElement(tag);
        node.className = 'strip-picture';
        if (node instanceof HTMLImageElement) {
          node.alt = '';
          node.draggable = false;
        }
        pictures.set(item.id, node);
        element.append(node);
      }
      node.style.zIndex = String(layer);
      const width = item.columns * size.width;
      const height = item.rows * size.height;
      if (picture.from === 'file') {
        const src = artUrl(picture.path);
        if (node.getAttribute('src') !== src) {
          node.setAttribute('src', src);
        }
      } else {
        if (!sheets.has(picture.sheet)) {
          sheets.set(picture.sheet, null);
          const image = new Image();
          image.onload = () => {
            sheets.set(picture.sheet, { width: image.naturalWidth, height: image.naturalHeight });
            if (last) {
              strip.draw(last.drawing, last.drawMode);
            }
          };
          image.src = picture.sheet;
        }
        const sheet = sheets.get(picture.sheet);
        if (sheet) {
          paintSheet(node, picture, { width, height }, sheet);
        }
      }
      place(node, left, item.top * size.height, width, height);
    });
  };

  const drawBlocks = (drawing: Drawing, columns: number) => {
    const blocks = drawing.groups.map((group) => ({
      left: groupLeft(group, columns, element.clientWidth, size),
      rows: stripCells({ ...drawing, groups: [group] }, columns).map((row) =>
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
  let last: { readonly drawing: Drawing; readonly drawMode: DrawMode } | null = null;
  const strip = {
    element,
    columns: () => stripColumns(element.clientWidth, size),
    draw: (drawing: Drawing, drawMode: DrawMode) => {
      last = { drawing, drawMode };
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
  return strip;
};
