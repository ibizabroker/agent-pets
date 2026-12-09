import type { Picture } from '@agent-pets/core';

export type SheetSize = { readonly width: number; readonly height: number };

export type SheetPicture = Extract<Picture, { from: 'sheet' }>;

export const paintSheet = (
  element: HTMLElement,
  picture: SheetPicture,
  box: SheetSize,
  sheet: SheetSize,
) => {
  const sx = box.width / picture.width;
  const sy = box.height / picture.height;
  element.style.backgroundImage = `url("${picture.sheet}")`;
  element.style.backgroundSize = `${sheet.width * sx}px ${sheet.height * sy}px`;
  element.style.backgroundPosition = `${-picture.x * sx}px ${-picture.y * sy}px`;
  element.style.transform = picture.mirror ? 'scaleX(-1)' : '';
};
