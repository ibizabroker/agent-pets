import type { Placed } from './compose';
import { cropPicture, type Picture, type SheetHandle } from './pack';
import { decodePng, type Bitmap } from './png';
import type { SheetBytes } from './sharedLibrary';

const SHEETS_MAX = 4;

export type PictureSource = {
  file(path: string): Uint8Array;
  sheet: SheetBytes;
};

export type PictureLoader = (item: Placed) => Bitmap;

const blank = ({ width, height }: Extract<Picture, { from: 'sheet' }>): Bitmap => ({
  width,
  height,
  rgba: new Uint8Array(width * height * 4),
});

export const pictureLoader = (source: PictureSource): PictureLoader => {
  const bitmaps = new Map<string, Bitmap>();
  const sheets = new Map<SheetHandle, Bitmap>();
  const latest = new Map<string, SheetHandle>();
  const cropped = new Map<SheetHandle, string[]>();

  const forget = (handle: SheetHandle) => {
    cropped.get(handle)?.forEach((file) => bitmaps.delete(file));
    cropped.delete(handle);
    sheets.delete(handle);
  };

  const supersede = (handle: SheetHandle) => {
    const at = handle.lastIndexOf('#');
    const pack = at < 0 ? handle : handle.slice(0, at);
    const old = latest.get(pack);
    if (old !== undefined && old !== handle) {
      forget(old);
    }
    latest.set(pack, handle);
  };

  const sheetOf = (handle: SheetHandle): Bitmap | null => {
    const known = sheets.get(handle);
    const bytes = known ? null : source.sheet(handle);
    if (!bytes) {
      return known ?? null;
    }
    const sheet = decodePng(bytes);
    sheets.set(handle, sheet);
    if (sheets.size > SHEETS_MAX) {
      sheets.delete(sheets.keys().next().value as SheetHandle);
    }
    return sheet;
  };

  return (item) => {
    const known = bitmaps.get(item.file);
    if (known) {
      return known;
    }
    const { picture } = item;
    if (picture.from === 'file') {
      const bitmap = decodePng(source.file(picture.path));
      bitmaps.set(item.file, bitmap);
      return bitmap;
    }
    const sheet = sheetOf(picture.sheet);
    if (!sheet) {
      return blank(picture);
    }
    supersede(picture.sheet);
    const bitmap = cropPicture(sheet.rgba, sheet.width, sheet.height, picture);
    bitmaps.set(item.file, bitmap);
    cropped.set(picture.sheet, [...(cropped.get(picture.sheet) ?? []), item.file]);
    return bitmap;
  };
};
