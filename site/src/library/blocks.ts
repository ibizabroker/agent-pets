import { POSES, type Cell, type CellFrame, type Pose } from '@agent-pets/core';
import { isRecord } from './catalog';

export type PoseBlocks = Readonly<Record<Pose, readonly CellFrame[]>>;

const COLUMNS = 5;
const ROWS = 2;

const isRows = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length === ROWS &&
  value.every((row) => typeof row === 'string' && [...row].length === COLUMNS);

export const parseBlocks = (json: unknown): PoseBlocks | null => {
  if (!isRecord(json) || json.format !== 1 || !isRecord(json.palette) || !isRecord(json.right)) {
    return null;
  }
  const { palette, right } = json;
  const color = (key: string | undefined): string | null => {
    const value = key === undefined ? null : palette[key];
    return typeof value === 'string' ? value : null;
  };
  const poses: Partial<Record<Pose, CellFrame[]>> = {};
  for (const pose of POSES) {
    const frames = right[pose];
    if (!Array.isArray(frames) || frames.length === 0) {
      return null;
    }
    const parsed: CellFrame[] = [];
    for (const frame of frames) {
      if (!isRecord(frame) || !isRows(frame.glyphs) || !isRows(frame.fg) || !isRows(frame.bg)) {
        return null;
      }
      const { glyphs, fg, bg } = frame;
      parsed.push(
        glyphs.map((row, r) =>
          [...row].map((ch, c): Cell => ({
            ch,
            fg: color([...fg[r]!][c]),
            bg: color([...bg[r]!][c]),
          })),
        ),
      );
    }
    poses[pose] = parsed;
  }
  return poses as PoseBlocks;
};
