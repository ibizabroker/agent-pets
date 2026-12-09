import type { CellFrame } from './cells';
import type { Facing, PetKind, Pose, PoseFrames } from './types';

export type Species = string & { readonly __brand: 'Species' };
export type LibraryId = string & { readonly __brand: 'LibraryId' };
export type PackId = PetKind | LibraryId;

const LIBRARY_ID = /^[a-z]+(-[a-z]+)*-[1-9][0-9]*$/;

export const parseLibraryId = (word: string): LibraryId | null =>
  LIBRARY_ID.test(word) ? (word as LibraryId) : null;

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

export type Picture = { readonly from: 'file'; readonly path: string };

export const cellsOf = (pack: Pack, pose: Pose, facing: Facing, index: number): CellFrame => {
  const frames = pack.cells[facing][pose];
  const slot = Math.floor((index * frames.length) / Math.max(1, pack.poses[pose].count));
  return frames[Math.min(frames.length - 1, slot)] as CellFrame;
};
