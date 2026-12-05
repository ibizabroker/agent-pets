export type Cell = { readonly ch: string; readonly fg: string | null; readonly bg: string | null };

type Rect = readonly [left: number, top: number, right: number, bottom: number];

const CELL_W = 10;
const CELL_H = 21;
const UL: Rect = [0, 0, 0.5, 0.5];
const UR: Rect = [0.5, 0, 1, 0.5];
const LL: Rect = [0, 0.5, 0.5, 1];
const LR: Rect = [0.5, 0.5, 1, 1];
const lower = (eighths: number): Rect => [0, 1 - eighths / 8, 1, 1];

const BLOCK_RECTS: Readonly<Record<string, readonly Rect[]>> = {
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

export const pickBlock = <T>(frames: readonly T[], index: number, count: number): T =>
  frames[Math.min(frames.length - 1, Math.floor((index * frames.length) / Math.max(1, count)))]!;

const blockBackground = (rects: readonly Rect[], color: string): string =>
  rects
    .map(([left, top, right, bottom]) => {
      const x = Math.round(left * CELL_W);
      const y = Math.round(top * CELL_H);
      const w = Math.round(right * CELL_W) - x;
      const h = Math.round(bottom * CELL_H) - y;
      return `linear-gradient(${color}, ${color}) ${x}px ${y}px / ${w}px ${h}px no-repeat`;
    })
    .join(', ');

export const paintCell = (target: HTMLElement, cell: Cell): void => {
  const rects = BLOCK_RECTS[cell.ch];
  const ink = cell.fg ?? 'var(--term-text)';
  target.textContent = rects ? '' : cell.ch;
  target.style.background = rects ? blockBackground(rects, ink) : '';
  target.style.color = rects ? '' : ink;
  if (cell.bg !== null) {
    target.style.backgroundColor = cell.bg;
  }
};
