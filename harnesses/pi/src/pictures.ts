import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  composeGroup,
  isSingle,
  pictureLoader,
  STRIP_ROWS,
  type Bitmap,
  type Group,
  type Placed,
  type SheetBytes,
} from '@agent-pets/core';
import { encodePicture, type Picture } from './kitty';

const CACHE_MAX = 300;

const pictureKeyOf = (group: Group) =>
  group.items.map((item) => `${item.file}@${item.column - group.column}@${item.top}`).join('|');

const stripTall = (bitmap: Bitmap, { top, rows }: Placed): Bitmap => {
  const rowBytes = (bitmap.rgba.length / rows) | 0;
  const rgba = new Uint8Array(rowBytes * STRIP_ROWS);
  rgba.set(bitmap.rgba, top * rowBytes);
  return { width: bitmap.width, height: (bitmap.height / rows) * STRIP_ROWS, rgba };
};

const bitmapOfGroup = (group: Group, bitmapOf: (item: Placed) => Bitmap): Bitmap => {
  const only = group.items[0] as Placed;
  return isSingle(group) && only.rows < STRIP_ROWS
    ? stripTall(bitmapOf(only), only)
    : composeGroup(group, STRIP_ROWS, bitmapOf);
};

export const pictureBank = (artDir: string, sheet: SheetBytes) => {
  const pictures = new Map<string, Picture>();
  const bitmapOf = pictureLoader({
    file: (path) => readFileSync(join(artDir, path)),
    sheet,
  });

  return {
    of: (group: Group): Picture => {
      const key = pictureKeyOf(group);
      let picture = pictures.get(key);
      if (!picture) {
        picture = encodePicture(bitmapOfGroup(group, bitmapOf));
        pictures.set(key, picture);
        if (pictures.size > CACHE_MAX) {
          pictures.delete(pictures.keys().next().value as string);
        }
      }
      return picture;
    },
  };
};

export type PictureBank = ReturnType<typeof pictureBank>;
