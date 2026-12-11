import { FRAME_H, FRAME_W, type Pose, type Side } from '../../src/format';
import type { Ctx2D } from '@agent-pets/sprites/ctx';
import {
  TAU,
  blinkAt,
  blush,
  clipped,
  el,
  eye,
  limb,
  paint,
  type EyeState,
} from '@agent-pets/sprites/draw';

const DESIGN = {
  fluffy: true,
  tuft: true,
  body: '#FFE57A',
  head: '#FFE57A',
  wing: '#FFD95A',
  beak: '#FFA53A',
  beakDark: '#E6862A',
  leg: '#FFA53A',
  legDark: '#E6862A',
  eye: '#2A2316',
  line: '#A38220',
  lw: 3,
  headR: 23,
  bodyRx: 27,
  bodyRy: 18,
  eyeSize: 6.5,
  eyeStyle: 'dot',
  blush: '#FF9C8A',
};
type Design = typeof DESIGN;

const DUCK_PERIODS: Record<Pose, number> = {
  walk: 1 / 2,
  sit: 3,
  sleep: 1 / 0.32,
  play: 0.8,
};

function fluffy(c: Ctx2D, cx: number, cy: number, rx: number, ry: number, n: number): void {
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU,
      ax = cx + Math.cos(a) * rx,
      ay = cy + Math.sin(a) * ry;
    if (i === 0) {
      c.moveTo(ax, ay);
    } else {
      const m = ((i - 0.5) / n) * TAU;
      c.quadraticCurveTo(cx + Math.cos(m) * rx * 1.11, cy + Math.sin(m) * ry * 1.11, ax, ay);
    }
  }
  c.closePath();
}

function duckEye(c: Ctx2D, d: Design, x: number, y: number, s: number, state: EyeState): void {
  if (state !== 'open') {
    eye(c, d.eye, x, y, s, state);
    return;
  }
  el(c, x, y, s * 0.4, s * 0.48);
  c.fillStyle = d.eye;
  c.fill();
  el(c, x - s * 0.13, y - s * 0.17, s * 0.14, s * 0.14);
  c.fillStyle = '#fff';
  c.fill();
}

type DuckPose = {
  bob?: number;
  y?: number;
  rot?: number;
  wing?: number;
  tucked?: boolean;
  hdy?: number;
  quack?: boolean;
  eyes?: EyeState;
  legs?: readonly [number, number];
};

function duckFoot(c: Ctx2D, d: Design, x: number, lift: number, col: string, b: number): void {
  limb(
    c,
    d,
    [
      [x, 78 + b],
      [x, 85.5 - lift],
    ],
    3.6,
    col,
  );
  c.beginPath();
  c.moveTo(x - 3, 85.5 - lift);
  c.quadraticCurveTo(x + 4, 83.5 - lift, x + 11, 87 - lift);
  c.lineTo(x + 9.5, 90 - lift);
  c.quadraticCurveTo(x + 3, 91 - lift, x - 3, 90 - lift);
  c.closePath();
  paint(c, col, d);
}

function tuft(c: Ctx2D, d: Design, x: number, y: number): void {
  c.strokeStyle = d.line;
  c.lineWidth = 2.2;
  c.lineCap = 'round';
  for (const [dx, cx, tx, ty] of [
    [-3, -7, -6, -9],
    [0, 1, 1, -11],
    [3, 8, 7, -8],
  ] as const) {
    c.beginPath();
    c.moveTo(x + dx, y + 2);
    c.quadraticCurveTo(x + cx, y - 4, x + tx, y + ty);
    c.stroke();
  }
}

const WING_FLAPS_PER_HOP = 4;

function duck(c: Ctx2D, d: Design, P: DuckPose): void {
  const b = P.bob ?? 0;
  c.save();
  if (P.y) {
    c.translate(0, P.y);
  }
  if (P.rot) {
    c.translate(54, 72);
    c.rotate(P.rot);
    c.translate(-54, -72);
  }
  if (P.legs) {
    duckFoot(c, d, 44, P.legs[0], d.legDark, b);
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
  const body = () => fluffy(c, bx, by, rx, ry, 18);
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
    const head = () => fluffy(c, hx, hy, r * 0.95, r * 0.86, 14);
    head();
    paint(c, d.head, d);
    tuft(c, d, hx, hy - r * 0.86);
    c.beginPath();
    c.moveTo(hx + 15, hy + 5);
    c.quadraticCurveTo(hx + 26, hy + 8, hx + 24, hy + 14);
    c.quadraticCurveTo(hx + 18, hy + 14, hx + 13, hy + 10);
    c.closePath();
    paint(c, d.beak, d);
    duckEye(c, d, hx - 4, hy - 1, d.eyeSize, 'sleep');
    duckEye(c, d, hx + 8, hy - 2, d.eyeSize, 'sleep');
    blush(c, hx - 10, hy + 6, 4.2, 2.5, d.blush);
  } else {
    const hx = 79,
      hy = 37 + b + (P.hdy ?? 0),
      r = d.headR;
    const head = () => fluffy(c, hx, hy, r, r * 0.95, 14);
    head();
    c.fillStyle = d.head;
    c.fill();
    paint(c, null, d);
    tuft(c, d, hx, hy - r * 0.95);
    duckEye(c, d, hx - 5, hy - 2, d.eyeSize, P.eyes ?? 'open');
    duckEye(c, d, hx + 8.5, hy - 3, d.eyeSize, P.eyes ?? 'open');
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
  if (P.legs) {
    duckFoot(c, d, 58, P.legs[1], d.leg, b);
  }
  c.restore();
}

const DUCK = {
  walk(c: Ctx2D, d: Design, t: number): void {
    const ph = (t / DUCK_PERIODS.walk) * TAU;
    duck(c, d, {
      bob: -Math.abs(Math.sin(ph)) * 2,
      rot: Math.sin(ph) * 0.04,
      legs: [Math.max(0, -Math.sin(ph)) * 3.5, Math.max(0, Math.sin(ph)) * 3.5],
    });
  },
  sit(c: Ctx2D, d: Design, t: number): void {
    const w = (t / DUCK_PERIODS.sit) * TAU;
    duck(c, d, {
      bob: 6,
      hdy: Math.sin(w) * 0.9,
      eyes: blinkAt(t, 1.2),
      wing: Math.sin(w) * 0.03,
      legs: [0, 0],
    });
  },
  sleep(c: Ctx2D, d: Design, t: number): void {
    duck(c, d, {
      bob: 6 + Math.sin((t / DUCK_PERIODS.sleep) * TAU) * 0.8,
      tucked: true,
      legs: [0, 0],
    });
  },
  play(c: Ctx2D, d: Design, t: number): void {
    const ph = (t / DUCK_PERIODS.play) * TAU,
      hop = Math.abs(Math.sin(ph)),
      q = Math.sin(ph) > 0.25;
    duck(c, d, {
      y: -hop * 10,
      wing: -0.9 * (0.5 + 0.5 * Math.sin(ph * WING_FLAPS_PER_HOP)),
      quack: q,
      eyes: q ? 'happy' : 'open',
      legs: [hop * 2, hop * 2],
    });
  },
} satisfies Record<Pose, (c: Ctx2D, d: Design, t: number) => void>;

const COUNTS: Record<Pose, number> = { walk: 6, sit: 12, sleep: 6, play: 8 };
const ART_H_PX = 63;

function drawShadow(c: Ctx2D): void {
  c.save();
  el(c, 60, 90.5, 30, 3.4);
  c.fillStyle = 'rgba(0,0,0,.16)';
  c.fill();
  c.restore();
}

function drawZ(c: Ctx2D, x: number, y: number, size: number, alpha: number): void {
  const h = size / 2;
  c.save();
  c.globalAlpha = alpha;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [color, w] of [
    ['#2f3a7a', size * 0.34 + 1.2],
    ['#b9c8ff', size * 0.34],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x - h, y - h);
    c.lineTo(x + h, y - h);
    c.lineTo(x - h, y + h);
    c.lineTo(x + h, y + h);
    c.stroke();
  }
  c.restore();
}

function drawSleepZs(c: Ctx2D, loopPhase: number, facing: Side): void {
  for (let k = 0; k < 2; k++) {
    const s = (loopPhase + k * 0.5) % 1;
    const xr = 66 + s * 14;
    const x = facing === 'right' ? xr : FRAME_W - xr;
    drawZ(c, x, 36 - s * 26, 4 + s * 4, Math.sin(Math.PI * s));
  }
}

export default function draw(c: Ctx2D, pose: Pose, frame: number, facing: Side): void {
  const phase = (frame + 0.5) / COUNTS[pose];
  const s = ART_H_PX / 96;
  const w = 120 * s;
  const ox = (FRAME_W - w) / 2;
  const oy = FRAME_H - ART_H_PX;
  c.save();
  if (facing === 'left') {
    c.translate(ox + w, oy);
    c.scale(-s, s);
  } else {
    c.translate(ox, oy);
    c.scale(s, s);
  }
  drawShadow(c);
  DUCK[pose](c, DESIGN, phase * DUCK_PERIODS[pose]);
  c.restore();
  if (pose === 'sleep') {
    drawSleepZs(c, phase, facing);
  }
}
