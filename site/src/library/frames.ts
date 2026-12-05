import { POSES, type Pose } from '@agent-pets/core';
import type { PoseFrames } from './catalog';

export const SHEET_FRAME = { width: 50, height: 42 } as const;

export const blockFrameIndex = (frame: number, count: number, blockFrames: number): number =>
  Math.min(blockFrames - 1, Math.floor((frame * blockFrames) / count));

export type SheetCrop = { readonly size: string; readonly position: string };

export const sheetCrop = (
  poses: Readonly<Record<Pose, PoseFrames>>,
  pose: Pose,
  frame: number,
): SheetCrop => {
  const columns = Math.max(...POSES.map((each) => poses[each].count));
  return {
    size: `${columns * 100}% ${POSES.length * 100}%`,
    position: `${-frame * SHEET_FRAME.width}px ${-POSES.indexOf(pose) * SHEET_FRAME.height}px`,
  };
};
