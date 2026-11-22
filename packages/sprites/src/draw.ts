import type { Ctx2D } from './ctx';

export const TAU = Math.PI * 2;
export type Pt = readonly [number, number];

/** Outline style shared by every design; `lw` 0 means no outline. */
export type Outline = { readonly lw: number; readonly line: string };

export const lerp = (a: Pt, b: Pt, t: number): Pt => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

export function el(c: Ctx2D, x: number, y: number, rx: number, ry: number, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
}

export function paint(c: Ctx2D, fill: string | null, d: Outline, noStroke = false): void {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (!noStroke && d.lw) {
    c.lineWidth = d.lw;
    c.strokeStyle = d.line;
    c.lineJoin = 'round';
    c.stroke();
  }
}

export function blob(
  c: Ctx2D,
  d: Outline,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  rot = 0,
): void {
  el(c, x, y, rx, ry, rot);
  paint(c, fill, d);
}

export function limb(c: Ctx2D, d: Outline, pts: readonly Pt[], w: number, fill: string): void {
  const p0 = pts[0]!;
  const p1 = pts[1]!;
  const path = () => {
    c.beginPath();
    c.moveTo(p0[0], p0[1]);
    if (pts.length === 2) {
      c.lineTo(p1[0], p1[1]);
    } else {
      c.quadraticCurveTo(p1[0], p1[1], pts[2]![0], pts[2]![1]);
    }
  };
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (d.lw) {
    path();
    c.strokeStyle = d.line;
    c.lineWidth = w + d.lw * 2;
    c.stroke();
  }
  path();
  c.strokeStyle = fill;
  c.lineWidth = w;
  c.stroke();
}

export function qpt(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
  ];
}

export function tailTip(
  c: Ctx2D,
  p0: Pt,
  p1: Pt,
  p2: Pt,
  t0: number,
  w: number,
  fill: string,
): void {
  limb(c, { lw: 0, line: '' }, [qpt(p0, p1, p2, t0), lerp(p1, p2, t0), p2], w, fill);
}

export function clipped(c: Ctx2D, pathFn: () => void, drawFn: () => void, d: Outline): void {
  c.save();
  pathFn();
  c.clip();
  drawFn();
  c.restore();
  pathFn();
  paint(c, null, d);
}

export function roundedTri(c: Ctx2D, p1: Pt, apex: Pt, p2: Pt, k: number): void {
  const q1 = lerp(p1, apex, 1 - k);
  const q2 = lerp(apex, p2, k);
  c.beginPath();
  c.moveTo(p1[0], p1[1]);
  c.lineTo(q1[0], q1[1]);
  c.quadraticCurveTo(apex[0], apex[1], q2[0], q2[1]);
  c.lineTo(p2[0], p2[1]);
  c.closePath();
}

export function blush(c: Ctx2D, x: number, y: number, rx: number, ry: number, col: string): void {
  c.save();
  c.globalAlpha = 0.55;
  el(c, x, y, rx, ry);
  c.fillStyle = col;
  c.fill();
  c.restore();
}

export type EyeState = 'open' | 'blink' | 'happy' | 'sleep';

/** The "shiny" eye every chosen design uses. */
export function eye(
  c: Ctx2D,
  color: string,
  x: number,
  y: number,
  s: number,
  state: EyeState,
): void {
  if (state !== 'open') {
    c.beginPath();
    if (state === 'happy') {
      c.moveTo(x - s * 0.65, y + s * 0.25);
      c.quadraticCurveTo(x, y - s * 0.75, x + s * 0.65, y + s * 0.25);
    } else if (state === 'sleep') {
      c.moveTo(x - s * 0.65, y - s * 0.05);
      c.quadraticCurveTo(x, y + s * 0.7, x + s * 0.65, y - s * 0.05);
    } else {
      c.moveTo(x - s * 0.6, y + s * 0.1);
      c.lineTo(x + s * 0.6, y + s * 0.1);
    }
    c.lineCap = 'round';
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.8, s * 0.3);
    c.stroke();
    return;
  }
  el(c, x, y, s * 0.58, s * 0.72);
  c.fillStyle = color;
  c.fill();
  el(c, x - s * 0.2, y - s * 0.26, s * 0.23, s * 0.23);
  c.fillStyle = '#fff';
  c.fill();
  el(c, x + s * 0.22, y + s * 0.28, s * 0.1, s * 0.1);
  c.fill();
}

/** One blink per loop: eyes close while `t` is inside [at, at + width). */
export const blinkAt = (t: number, at: number, width = 0.25): EyeState =>
  t >= at && t < at + width ? 'blink' : 'open';
