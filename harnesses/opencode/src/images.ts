import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  composeGroup,
  decodePng,
  flatten,
  frameKey,
  isSingle,
  STRIP_ROWS,
  type Bitmap,
  type Group,
  type Placed,
  type Rgb,
} from '@agent-pets/core';
import { NativeImage } from '@opentui/core';

const CACHE_MAX = 300;
const RETIRE_AFTER_MS = 1000;

export const rowsOf = (group: Group): number =>
  isSingle(group) ? (group.items[0] as Placed).rows : STRIP_ROWS;

export const imageBank = (artDir: string) => {
  const bitmaps = new Map<string, Bitmap>();
  const images = new Map<string, NativeImage>();

  const bitmapOf = (file: string): Bitmap => {
    let bitmap = bitmaps.get(file);
    if (!bitmap) {
      bitmap = decodePng(readFileSync(join(artDir, file)));
      bitmaps.set(file, bitmap);
    }
    return bitmap;
  };

  const evict = () => {
    for (const [key, image] of images) {
      if (images.size <= CACHE_MAX) {
        return;
      }
      images.delete(key);
      setTimeout(() => image.dispose(), RETIRE_AFTER_MS);
    }
  };

  return {
    of: (group: Group, background: Rgb | null): NativeImage => {
      const key = `${frameKey(group)}#${background?.join(',') ?? ''}`;
      let image = images.get(key);
      if (!image) {
        const composed = composeGroup(group, rowsOf(group), bitmapOf);
        const { rgba, width, height } = background ? flatten(composed, background) : composed;
        image = NativeImage.fromRgba(rgba, width, height);
        images.set(key, image);
        evict();
      }
      return image;
    },
  };
};

export type ImageBank = ReturnType<typeof imageBank>;
