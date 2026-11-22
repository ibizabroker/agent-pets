import type { Pose } from '@agent-pets/core';
import type { Ctx2D } from './ctx';
import { TAU, blush, blinkAt, clipped, eye, el, paint, type EyeState, type Outline } from './draw';

export type DuckDesign = Outline & {
  body: string;
  head: string;
  wing: string;
  beak: string;
  beakDark: string;
  eye: string;
  blush: string;
  headR: number;
  bodyRx: number;
  bodyRy: number;
  eyeSize: number;
};

export const DUCK_PERIODS: Record<Pose, number> = {
  walk: 1 / 1.4,
  sit: 3,
  sleep: 1 / 0.32,
  play: 1 / 1.6,
};

type DuckPose = {
  bob?: number;
  y?: number;
  rot?: number;
  wing?: number;
  tucked?: boolean;
  hdy?: number;
  quack?: boolean;
  eyes?: EyeState;
};

function duck(c: Ctx2D, d: DuckDesign, P: DuckPose): void {
  // Legless: the body sits 3 units lower than a legged duck would.
  const b = (P.bob ?? 0) + 3;
  c.save();
  if (P.y) {
    c.translate(0, P.y);
  }
  if (P.rot) {
    c.translate(54, 72);
    c.rotate(P.rot);
    c.translate(-54, -72);
  }
  c.beginPath();
  c.moveTo(32, 56 + b);
  c.quadraticCurveTo(17, 52 + b, 13, 40 + b);
  c.quadraticCurveTo(21, 59 + b, 30, 73 + b);
  c.closePath();
  paint(c, d.body, d);
  const rx = d.bodyRx,
    ry = d.bodyRy,
    bx = 53,
    by = 67 + b;
  const body = () => el(c, bx, by, rx, ry);
  body();
  c.fillStyle = d.body;
  c.fill();
  clipped(
    c,
    body,
    () => {
      el(c, bx + 4, by + ry * 0.78, rx * 0.7, ry * 0.35);
      c.fillStyle = 'rgba(0,0,0,.06)';
      c.fill();
    },
    d,
  );
  c.save();
  c.translate(52, 61 + b);
  c.rotate((P.wing ?? 0) - 0.12);
  el(c, -6, 5, 16, 10.5);
  paint(c, d.wing, d);
  c.strokeStyle = d.line;
  c.lineWidth = 1.8;
  c.globalAlpha = 0.45;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-17, 4);
  c.quadraticCurveTo(-9, 8, -1, 6);
  c.moveTo(-15, 10);
  c.quadraticCurveTo(-8, 13, 0, 11);
  c.stroke();
  c.globalAlpha = 1;
  c.restore();
  if (P.tucked) {
    const hx = 66,
      hy = 51 + b,
      r = d.headR;
    el(c, hx, hy, r * 0.95, r * 0.86);
    paint(c, d.head, d);
    c.beginPath();
    c.moveTo(hx + 15, hy + 5);
    c.quadraticCurveTo(hx + 26, hy + 8, hx + 24, hy + 14);
    c.quadraticCurveTo(hx + 18, hy + 14, hx + 13, hy + 10);
    c.closePath();
    paint(c, d.beak, d);
    eye(c, d.eye, hx - 4, hy - 1, d.eyeSize, 'sleep');
    eye(c, d.eye, hx + 8, hy - 2, d.eyeSize, 'sleep');
    blush(c, hx - 10, hy + 6, 4.2, 2.5, d.blush);
  } else {
    const hx = 79,
      hy = 37 + b + (P.hdy ?? 0),
      r = d.headR;
    el(c, hx, hy, r, r * 0.95);
    c.fillStyle = d.head;
    c.fill();
    paint(c, null, d);
    eye(c, d.eye, hx - 5, hy - 2, d.eyeSize, P.eyes ?? 'open');
    eye(c, d.eye, hx + 8.5, hy - 3, d.eyeSize, P.eyes ?? 'open');
    blush(c, hx - 11, hy + 7, 4.4, 2.6, d.blush);
    c.beginPath();
    c.moveTo(hx + 9, hy + 3);
    c.quadraticCurveTo(hx + 25, hy - 1, hx + 30, hy + 6);
    c.quadraticCurveTo(hx + 25, hy + 11, hx + 9, hy + 10);
    c.closePath();
    paint(c, d.beak, d);
    if (P.quack) {
      c.beginPath();
      c.moveTo(hx + 11, hy + 10);
      c.quadraticCurveTo(hx + 22, hy + 19, hx + 27, hy + 12);
      c.quadraticCurveTo(hx + 19, hy + 11, hx + 11, hy + 10);
      c.closePath();
      paint(c, d.beakDark, d);
    }
    el(c, hx + 22, hy + 4, 1.2, 0.9);
    c.fillStyle = d.beakDark;
    c.fill();
  }
  c.restore();
}

export const DUCK = {
  walk(c: Ctx2D, d: DuckDesign, t: number): void {
    const ph = (t / DUCK_PERIODS.walk) * TAU;
    duck(c, d, { bob: -Math.abs(Math.sin(ph)) * 1.5, rot: Math.sin(ph) * 0.07 });
  },
  sit(c: Ctx2D, d: DuckDesign, t: number): void {
    const w = (t / DUCK_PERIODS.sit) * TAU;
    duck(c, d, { hdy: Math.sin(w) * 0.9, eyes: blinkAt(t, 1.2), wing: Math.sin(w) * 0.03 });
  },
  sleep(c: Ctx2D, d: DuckDesign, t: number): void {
    duck(c, d, { bob: Math.sin((t / DUCK_PERIODS.sleep) * TAU) * 0.8, tucked: true });
  },
  play(c: Ctx2D, d: DuckDesign, t: number): void {
    const ph = (t / DUCK_PERIODS.play) * TAU,
      hop = Math.abs(Math.sin(ph)),
      q = Math.sin(ph) > 0.25;
    // Three wing flaps per hop cycle keeps the flap periodic over the loop.
    duck(c, d, {
      y: -hop * 10,
      wing: -0.9 * (0.5 + 0.5 * Math.sin(ph * 3)),
      quack: q,
      eyes: q ? 'happy' : 'open',
      rot: Math.sin(ph) * 0.08,
    });
  },
} satisfies Record<Pose, (c: Ctx2D, d: DuckDesign, t: number) => void>;
