import { FRAME_H, FRAME_W, type Pose, type Side } from '../../src/format';
import type { Ctx2D } from '@agent-pets/sprites/ctx';
import {
  TAU,
  blinkAt,
  blob,
  blush,
  clipped,
  el,
  eye,
  lerp,
  limb,
  paint,
  roundedTri,
  type EyeState,
  type Outline,
  type Pt,
} from '@agent-pets/sprites/draw';

type CatDesign = Outline & {
  fur: string;
  furDark: string;
  white: string;
  farSock: string;
  pink: string;
  eye: string;
  iris: string;
  blush: string;
  headRx: number;
  headRy: number;
  ear: number;
  bodyRx: number;
  bodyRy: number;
  legW: number;
  tailW: number;
  eyeSize: number;
};

const DESIGN: CatDesign = {
  fur: '#A3ABBA',
  furDark: '#8C94A4',
  white: '#FFFFFF',
  farSock: '#e9ecf1',
  pink: '#F3A6B8',
  eye: '#1E2430',
  iris: '#7BC86C',
  line: '#3F4653',
  lw: 3,
  headRx: 27,
  headRy: 23,
  ear: 1.05,
  bodyRx: 24,
  bodyRy: 15,
  legW: 10,
  tailW: 8,
  eyeSize: 9,
  blush: '#FF9DB0',
};

const CAT_PERIODS: Record<Pose, number> = {
  walk: 1 / 1.7,
  sit: 3,
  sleep: 1 / 0.32,
  play: 0.8,
};

function irisEye(c: Ctx2D, d: CatDesign, x: number, y: number, s: number, state: EyeState): void {
  if (state !== 'open') {
    eye(c, d.eye, x, y, s, state);
    return;
  }
  el(c, x, y, s * 0.6, s * 0.74);
  c.fillStyle = d.eye;
  c.fill();
  el(c, x, y + s * 0.06, s * 0.47, s * 0.6);
  c.fillStyle = d.iris;
  c.fill();
  el(c, x, y + s * 0.1, s * 0.2, s * 0.46);
  c.fillStyle = d.eye;
  c.fill();
  el(c, x - s * 0.22, y - s * 0.28, s * 0.17, s * 0.17);
  c.fillStyle = '#fff';
  c.fill();
  el(c, x + s * 0.2, y + s * 0.32, s * 0.08, s * 0.08);
  c.fill();
}

function catEar(c: Ctx2D, d: CatDesign, hx: number, hy: number, s: number, es: number): void {
  const rx = d.headRx,
    ry = d.headRy;
  const b1: Pt = [hx + s * rx * 0.95, hy - ry * 0.2],
    b2: Pt = [hx + s * rx * 0.1, hy - ry * 0.88],
    a: Pt = [hx + s * rx * 0.82, hy - ry * (0.88 + 0.72 * es)];
  roundedTri(c, b1, a, b2, 0.26);
  paint(c, d.fur, d);
  const g: Pt = [(b1[0] + a[0] + b2[0]) / 3, (b1[1] + a[1] + b2[1]) / 3 + 2];
  const sh = (p: Pt) => lerp(g, p, 0.52);
  roundedTri(c, sh(b1), sh(a), sh(b2), 0.3);
  c.fillStyle = d.pink;
  c.fill();
}

function catHead(c: Ctx2D, d: CatDesign, hx: number, hy: number, eyes: EyeState, es = 1): void {
  const rx = d.headRx,
    ry = d.headRy;
  catEar(c, d, hx, hy, -1, es * d.ear);
  catEar(c, d, hx, hy, 1, es * d.ear);
  const head = () => el(c, hx, hy, rx, ry);
  head();
  c.fillStyle = d.fur;
  c.fill();
  clipped(
    c,
    head,
    () => {
      el(c, hx + 1, hy + ry * 0.62, rx * 0.52, ry * 0.55);
      c.fillStyle = d.white;
      c.fill();
    },
    d,
  );
  const fx = hx + 1.5,
    ey = hy + ry * 0.05,
    ex = rx * 0.42;
  irisEye(c, d, fx - ex, ey, d.eyeSize, eyes);
  irisEye(c, d, fx + ex, ey, d.eyeSize, eyes);
  const by = eyes === 'sleep' ? hy + ry * 0.38 : hy + ry * 0.4;
  const bry = eyes === 'sleep' ? 2.5 : 2.7;
  blush(c, fx - rx * 0.7, by, 4.6, bry, d.blush);
  blush(c, fx + rx * 0.7, by, 4.6, bry, d.blush);
  const ny = hy + ry * 0.3;
  c.beginPath();
  c.moveTo(fx - 2.4, ny - 0.6);
  c.lineTo(fx + 2.4, ny - 0.6);
  c.quadraticCurveTo(fx + 0.6, ny + 2.6, fx, ny + 2.6);
  c.quadraticCurveTo(fx - 0.6, ny + 2.6, fx - 2.4, ny - 0.6);
  c.fillStyle = d.pink;
  c.fill();
  c.beginPath();
  c.moveTo(fx - 4.6, ny + 3.6);
  c.quadraticCurveTo(fx - 2.3, ny + 6, fx, ny + 3.2);
  c.quadraticCurveTo(fx + 2.3, ny + 6, fx + 4.6, ny + 3.6);
  c.strokeStyle = d.line;
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  c.stroke();
}

function catBodyPattern(c: Ctx2D, d: CatDesign, cx: number, cy: number): void {
  el(c, cx + 12, cy + 7, 13, 8);
  c.fillStyle = d.white;
  c.fill();
}

function catLeg(
  c: Ctx2D,
  d: CatDesign,
  x: number,
  y0: number,
  fx: number,
  fy: number,
  far: boolean,
): void {
  limb(
    c,
    d,
    [
      [x, y0],
      [fx, fy],
    ],
    d.legW,
    far ? d.furDark : d.fur,
  );
  limb(
    c,
    { lw: 0, line: d.line },
    [
      [fx, fy - 3],
      [fx, fy],
    ],
    d.legW,
    far ? d.farSock : d.white,
  );
}

function catTail(c: Ctx2D, d: CatDesign, p0: Pt, p1: Pt, p2: Pt): void {
  limb(c, d, [p0, p1, p2], d.tailW, d.fur);
}

type Stand = {
  bob?: number;
  y?: number;
  rot?: number;
  legs?: Pt[];
  tailLift?: number;
  sway?: number;
  hdy?: number;
  eyes?: EyeState;
};

function catStand(c: Ctx2D, d: CatDesign, P: Stand): void {
  const b = P.bob ?? 0;
  c.save();
  if (P.y) {
    c.translate(0, P.y);
  }
  if (P.rot) {
    c.translate(56, 70);
    c.rotate(P.rot);
    c.translate(-56, -70);
  }
  const L = P.legs ?? [];
  const l = (i: number): Pt => L[i] ?? [0, 0];
  catLeg(c, d, 44, 68 + b, 44 + l(0)[0], 83 - l(0)[1], true);
  catLeg(c, d, 70, 68 + b, 70 + l(1)[0], 83 - l(1)[1], true);
  const lift = P.tailLift ?? 0,
    sw = P.sway ?? 0;
  catTail(c, d, [32, 62 + b], [10, 60 + b - lift * 0.4], [14 + sw * 9, 62 + b - 30 - lift]);
  const body = () => el(c, 56, 64 + b, d.bodyRx, d.bodyRy);
  body();
  c.fillStyle = d.fur;
  c.fill();
  clipped(c, body, () => catBodyPattern(c, d, 56, 64 + b), d);
  catLeg(c, d, 38, 70 + b, 38 + l(2)[0], 83 - l(2)[1], false);
  catLeg(c, d, 66, 70 + b, 66 + l(3)[0], 83 - l(3)[1], false);
  catHead(c, d, 82, 41 + b + (P.hdy ?? 0), P.eyes ?? 'open');
  c.restore();
}

const BLINK_AT = 1.2;
const POUNCES_PER_PLAY = 2;

const CAT = {
  walk(c: Ctx2D, d: CatDesign, t: number): void {
    const ph = (t / CAT_PERIODS.walk) * TAU;
    const leg = (o: number): Pt => [Math.sin(ph + o) * 5, Math.max(0, Math.cos(ph + o)) * 4];
    catStand(c, d, {
      bob: -Math.abs(Math.sin(ph)) * 1.8,
      legs: [leg(Math.PI), leg(0), leg(0), leg(Math.PI)],
      sway: Math.sin(ph),
    });
  },
  sit(c: Ctx2D, d: CatDesign, t: number): void {
    const w = (t / CAT_PERIODS.sit) * TAU;
    const sw = Math.sin(w);
    const haunch = () => el(c, 48, 74, 22, 15);
    haunch();
    paint(c, d.fur, d);
    clipped(c, haunch, () => catBodyPattern(c, d, 48, 76), d);
    blob(c, d, 36, 85.5, 8, 4.5, d.white);
    const torso = () => el(c, 63, 63, 15, 19);
    torso();
    c.fillStyle = d.fur;
    c.fill();
    clipped(
      c,
      torso,
      () => {
        el(c, 68, 66, 9, 12);
        c.fillStyle = d.white;
        c.fill();
      },
      d,
    );
    catLeg(c, d, 58, 68, 58, 84, true);
    catLeg(c, d, 68, 68, 68, 84, false);
    catTail(c, d, [30, 80], [20, 95], [54 + sw * 3, 89]);
    catHead(c, d, 68, 39 + Math.sin(w) * 0.6, blinkAt(t, BLINK_AT));
  },
  sleep(c: Ctx2D, d: CatDesign, t: number): void {
    const br = Math.sin((t / CAT_PERIODS.sleep) * TAU);
    const body = () => el(c, 52, 77 - br * 0.6, 34, 13 + br * 0.8);
    body();
    c.fillStyle = d.fur;
    c.fill();
    clipped(c, body, () => catBodyPattern(c, d, 52, 80), d);
    catTail(c, d, [22, 82], [34, 98], [74, 89]);
    blob(c, d, 72, 88, 6, 3.6, d.white);
    catHead(c, d, 84, 66 + br * 0.4, 'sleep', 0.8);
  },
  play(c: Ctx2D, d: CatDesign, t: number): void {
    const h = ((t / CAT_PERIODS.play) * POUNCES_PER_PLAY) % 1,
      z: Pt = [0, 0];
    if (h < 0.25) {
      catStand(c, d, { bob: 5, legs: [z, z, z, z], hdy: 3, tailLift: 8, eyes: 'open' });
    } else {
      const q = Math.sin(((h - 0.25) / 0.75) * Math.PI);
      catStand(c, d, {
        y: -q * 16,
        rot: -0.18 * q,
        legs: [
          [-7, 0],
          [9, 6],
          [-6, 0],
          [10, 7],
        ],
        hdy: -2,
        eyes: 'happy',
      });
    }
  },
} satisfies Record<Pose, (c: Ctx2D, d: CatDesign, t: number) => void>;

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
  CAT[pose](c, DESIGN, phase * CAT_PERIODS[pose]);
  c.restore();
  if (pose === 'sleep') {
    drawSleepZs(c, phase, facing);
  }
}
