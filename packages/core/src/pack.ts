import type { CellFrame } from './cells';
import type { Bitmap } from './png';
import { framePath, POSES, type Facing, type PetKind, type Pose, type PoseFrames } from './types';

export type Species = string & { readonly __brand: 'Species' };
export type LibraryId = string & { readonly __brand: 'LibraryId' };
export type PackId = PetKind | LibraryId;

const LIBRARY_ID = /^[a-z]+(-[a-z]+)*-[1-9][0-9]*$/;

export const parseLibraryId = (word: string): LibraryId | null =>
  LIBRARY_ID.test(word) ? (word as LibraryId) : null;

const SPECIES = /^[a-z]+(-[a-z]+)*$/;

export const parseSpecies = (word: string): Species | null =>
  SPECIES.test(word) ? (word as Species) : null;

export const FALLBACK_EMOJI = '🐾';

export type PoseCells = Readonly<Record<Pose, readonly CellFrame[]>>;

export type Behavior = { readonly walkSpeed: number; readonly play: boolean };

export type SheetHandle = string & { readonly __brand: 'SheetHandle' };

export type Pictures =
  | { readonly from: 'files' }
  | {
      readonly from: 'sheet';
      readonly sheet: SheetHandle;
      readonly facing: 'right' | 'both';
      readonly width: number;
      readonly height: number;
    };

export type Pack = {
  readonly id: PackId;
  readonly species: Species;
  readonly name: string;
  readonly emoji: string;
  readonly version: number;
  readonly poses: Readonly<Record<Pose, PoseFrames>>;
  readonly cells: { readonly right: PoseCells; readonly left: PoseCells };
  readonly pictures: Pictures;
  readonly behavior: Behavior;
};

export const FRAME = { width: 100, height: 84 } as const;

export const MAX_POSE_FRAMES = 24;

export type Picture =
  | { readonly from: 'file'; readonly path: string }
  | {
      readonly from: 'sheet';
      readonly sheet: SheetHandle;
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly mirror: boolean;
    };

export const pictureOf = (pack: Pack, pose: Pose, facing: Facing, index: number): Picture => {
  const { pictures } = pack;
  if (pictures.from === 'files') {
    return { from: 'file', path: framePath(pack.id, pose, facing, index) };
  }
  const both = pictures.facing === 'both';
  const row = POSES.indexOf(pose) + (both && facing === 'left' ? POSES.length : 0);
  return {
    from: 'sheet',
    sheet: pictures.sheet,
    x: index * FRAME.width,
    y: row * FRAME.height,
    width: FRAME.width,
    height: FRAME.height,
    mirror: !both && facing === 'left' && pose !== 'sleep',
  };
};

export const pictureKey = (pack: Pack, pose: Pose, facing: Facing, index: number): string => {
  const path = framePath(pack.id, pose, facing, index);
  return pack.pictures.from === 'files' ? path : `${path}@${pack.pictures.sheet}`;
};

export const cellsOf = (pack: Pack, pose: Pose, facing: Facing, index: number): CellFrame => {
  const frames = pack.cells[facing][pose];
  const slot = Math.floor((index * frames.length) / Math.max(1, pack.poses[pose].count));
  return frames[Math.min(frames.length - 1, slot)] as CellFrame;
};

export const cropPicture = (
  rgba: Uint8Array,
  width: number,
  height: number,
  picture: Extract<Picture, { from: 'sheet' }>,
): Bitmap => {
  const out = new Uint8Array(picture.width * picture.height * 4);
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      const sx = picture.x + (picture.mirror ? picture.width - 1 - x : x);
      const sy = picture.y + y;
      if (sx < 0 || sx >= width || sy < 0 || sy >= height) {
        continue;
      }
      const from = (sy * width + sx) * 4;
      out.set(rgba.subarray(from, from + 4), (y * picture.width + x) * 4);
    }
  }
  return { width: picture.width, height: picture.height, rgba: out };
};
