export type Rect = readonly [left: number, top: number, right: number, bottom: number];

const UL: Rect = [0, 0, 0.5, 0.5];
const UR: Rect = [0.5, 0, 1, 0.5];
const LL: Rect = [0, 0.5, 0.5, 1];
const LR: Rect = [0.5, 0.5, 1, 1];
const lower = (eighths: number): Rect => [0, 1 - eighths / 8, 1, 1];

export const BLOCK_RECTS: Readonly<Record<string, readonly Rect[]>> = {
  '█': [[0, 0, 1, 1]],
  '▀': [[0, 0, 1, 0.5]],
  '▐': [[0.5, 0, 1, 1]],
  '▌': [[0, 0, 0.5, 1]],
  '▂': [lower(2)],
  '▄': [lower(4)],
  '▅': [lower(5)],
  '▆': [lower(6)],
  '▘': [UL],
  '▝': [UR],
  '▖': [LL],
  '▗': [LR],
  '▚': [UL, LR],
  '▞': [UR, LL],
  '▛': [UL, UR, LL],
  '▜': [UL, UR, LR],
  '▙': [UL, LL, LR],
  '▟': [UR, LL, LR],
};

export const blockBackground = (
  rects: readonly Rect[],
  color: string,
  width: number,
  height: number,
): string =>
  rects
    .map(([left, top, right, bottom]) => {
      const x = Math.round(left * width);
      const y = Math.round(top * height);
      const w = Math.round(right * width) - x;
      const h = Math.round(bottom * height) - y;
      return `linear-gradient(${color}, ${color}) ${x}px ${y}px / ${w}px ${h}px no-repeat`;
    })
    .join(', ');
