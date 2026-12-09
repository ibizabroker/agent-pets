import { BALL_CELL, CELL_COLUMNS, CELL_ROWS, type CellFrame } from './cells';
import { cellsOf, type Pack, type Picture } from './pack';
import type { Bitmap } from './png';
import type { Shelf } from './shelf';
import { BALL_PATH, framePath, type Scene } from './types';

export type Placed = {
  readonly id: string;
  readonly column: number;
  readonly columns: number;
  readonly top: number;
  readonly rows: number;
  readonly file: string;
  readonly picture: Picture;
  readonly cells: CellFrame;
  readonly pack: Pack | null;
};

export type Group = {
  readonly column: number;
  readonly columns: number;
  readonly items: readonly Placed[];
};

export const groupOverlaps = (placed: readonly Placed[]): Group[] => {
  const byLeft = [...placed].sort((a, b) => a.column - b.column);
  const clusters: { column: number; end: number; ids: Set<string> }[] = [];
  for (const item of byLeft) {
    const last = clusters.at(-1);
    if (last && item.column < last.end) {
      last.end = Math.max(last.end, item.column + item.columns);
      last.ids.add(item.id);
    } else {
      clusters.push({
        column: item.column,
        end: item.column + item.columns,
        ids: new Set([item.id]),
      });
    }
  }
  return clusters.map((c) => ({
    column: c.column,
    columns: c.end - c.column,
    items: placed.filter((p) => c.ids.has(p.id)),
  }));
};

const over = (dst: Bitmap, src: Bitmap, x0: number, y0: number) => {
  for (let sy = 0; sy < src.height; sy++) {
    const dy = y0 + sy;
    if (dy < 0 || dy >= dst.height) {
      continue;
    }
    for (let sx = 0; sx < src.width; sx++) {
      const dx = x0 + sx;
      if (dx < 0 || dx >= dst.width) {
        continue;
      }
      const s = (sy * src.width + sx) * 4;
      const sa = (src.rgba[s + 3] as number) / 255;
      if (sa === 0) {
        continue;
      }
      const d = (dy * dst.width + dx) * 4;
      const da = (dst.rgba[d + 3] as number) / 255;
      const outA = sa + da * (1 - sa);
      for (let c = 0; c < 3; c++) {
        const sc = src.rgba[s + c] as number;
        const dc = dst.rgba[d + c] as number;
        dst.rgba[d + c] = Math.round((sc * sa + dc * da * (1 - sa)) / outA);
      }
      dst.rgba[d + 3] = Math.round(outA * 255);
    }
  }
};

export const composeGroup = (
  group: Group,
  rows: number,
  bitmapOf: (file: string) => Bitmap,
): Bitmap => {
  const first = group.items[0];
  if (!first) {
    throw new Error('compose: empty group');
  }
  const firstBitmap = bitmapOf(first.file);
  const pxPerColumn = firstBitmap.width / first.columns;
  const pxPerRow = firstBitmap.height / first.rows;
  const out: Bitmap = {
    width: Math.round(group.columns * pxPerColumn),
    height: Math.round(rows * pxPerRow),
    rgba: new Uint8Array(Math.round(group.columns * pxPerColumn) * Math.round(rows * pxPerRow) * 4),
  };
  const groupTop = Math.min(...group.items.map((item) => item.top));
  for (const item of group.items) {
    const bmp = bitmapOf(item.file);
    over(
      out,
      bmp,
      Math.round((item.column - group.column) * pxPerColumn),
      Math.round((item.top - groupTop) * pxPerRow),
    );
  }
  return out;
};

export type Rgb = readonly [number, number, number];

export const flatten = (bitmap: Bitmap, background: Rgb): Bitmap => {
  const rgba = new Uint8Array(bitmap.rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const alpha = (bitmap.rgba[i + 3] as number) / 255;
    for (let c = 0; c < 3; c++) {
      const color = bitmap.rgba[i + c] as number;
      rgba[i + c] = Math.round(color * alpha + (background[c] as number) * (1 - alpha));
    }
    rgba[i + 3] = 255;
  }
  return { width: bitmap.width, height: bitmap.height, rgba };
};

export const placeScene = (scene: Scene, shelf: Shelf): Placed[] => {
  const pets = scene.pets.flatMap((p): Placed[] => {
    const pack = shelf.packs.get(p.kind);
    if (!pack) {
      return [];
    }
    const file = framePath(pack.id, p.pose, p.facing, p.frame);
    return [
      {
        id: p.id,
        column: p.column,
        columns: CELL_COLUMNS,
        top: 0,
        rows: CELL_ROWS,
        file,
        picture: { from: 'file', path: file },
        cells: cellsOf(pack, p.pose, p.facing, p.frame),
        pack,
      },
    ];
  });
  const ball: Placed[] = scene.ball
    ? [
        {
          id: 'ball',
          column: scene.ball.column,
          columns: 1,
          top: scene.ball.row === 1 ? 0 : 1,
          rows: 1,
          file: BALL_PATH,
          picture: { from: 'file', path: BALL_PATH },
          cells: [[BALL_CELL]],
          pack: null,
        },
      ]
    : [];
  return [...pets, ...ball];
};
