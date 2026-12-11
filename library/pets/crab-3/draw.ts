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
  limb,
  paint,
  type EyeState,
  type Pt,
} from '@agent-pets/sprites/draw';

const DESIGN = {
  hermit: true,
  house: '#D9B48E',
  spiral: '#8A6648',
  band: '#F2C9C3',
  shell: '#F28C4B',
  shellDark: '#D46F2F',
  claw: '#F28C4B',
  eye: '#21130A',
  line: '#6B3D1E',
  lw: 3,
  bodyRx: 24,
  bodyRy: 14,
  clawR: 9.5,
  stalk: 13,
  blush: '#FF9C90',
};
type Design = typeof DESIGN;

const CRAB_PERIODS: Record<Pose, number> = {
  walk: 1 / 2.2,
  sit: 3,
  sleep: 1 / 0.32,
  play: 0.8,
};

type Claw = { x: number; y: number; open: number };
type CrabPose = {
  bob?: number;
  y?: number;
  br?: number;
  stalk?: number;
  eyes?: EyeState;
  mouthOpen?: boolean;
  leg?: (k: number, s: number) => Pt;
  clawL?: Claw;
  clawR?: Claw;
};

function crab(c: Ctx2D, d: Design, P: CrabPose): void {
  const b = P.bob ?? 0,
    cx = 60,
    eyes = P.eyes ?? 'open';
  c.save();
  if (P.y) {
    c.translate(0, P.y);
  }
  blob(c, d, cx + 2, 45 + b, 27, 25, d.house);
  clipped(
    c,
    () => el(c, cx + 2, 45 + b, 27, 25),
    () => {
      el(c, cx + 2, 56 + b, 30, 7);
      c.fillStyle = d.band;
      c.fill();
    },
    d,
  );
  c.beginPath();
  for (let a = 0; a <= 3.4 * Math.PI; a += 0.15) {
    const r = 21 * (1 - a / (3.7 * Math.PI)),
      x = cx + 2 + Math.cos(a - 1.2) * r,
      y = 42 + b + Math.sin(a - 1.2) * r * 0.9;
    if (a) {
      c.lineTo(x, y);
    } else {
      c.moveTo(x, y);
    }
  }
  c.strokeStyle = d.spiral;
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.stroke();
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const [off, lift] = P.leg ? P.leg(k, s) : [0, 0];
      const hip: Pt = [cx + s * (d.bodyRx * 0.78 - k * 5), 69 + k * 3 + b];
      const foot: Pt = [cx + s * (d.bodyRx * 1.3 - k * 7) + off, 88 - lift];
      const knee: Pt = [(hip[0] + foot[0]) / 2 + s * 4, Math.min(hip[1], foot[1]) - 9];
      limb(c, d, [hip, knee, foot], 4.5, d.shellDark);
    }
  }
  for (const s of [-1, 1]) {
    const cl = (s < 0 ? P.clawL : P.clawR) ?? { x: 36, y: 44, open: 0.3 };
    const R = d.clawR;
    const ccx = cx + s * cl.x,
      ccy = cl.y + b;
    limb(
      c,
      d,
      [
        [cx + s * d.bodyRx * 0.8, 60 + b],
        [ccx - s * R * 0.4, ccy + R * 0.6],
      ],
      6,
      d.shell,
    );
    const dir = -Math.PI / 2 + s * 0.55,
      half = 0.12 + cl.open * 0.42;
    c.beginPath();
    c.moveTo(ccx, ccy);
    c.arc(ccx, ccy, R, dir + half, dir - half + TAU);
    c.closePath();
    paint(c, d.claw, d);
    c.save();
    c.globalAlpha = 0.35;
    el(c, ccx - s * R * 0.25, ccy - R * 0.05, R * 0.28, R * 0.2, -0.5 * s);
    c.fillStyle = '#fff';
    c.fill();
    c.restore();
  }
  const body = () => el(c, cx, 64 + b, d.bodyRx, d.bodyRy * (1 + (P.br ?? 0)));
  body();
  c.fillStyle = d.shell;
  c.fill();
  clipped(
    c,
    body,
    () => {
      el(c, cx, 64 + b + d.bodyRy * 0.75, d.bodyRx * 0.75, d.bodyRy * 0.35);
      c.fillStyle = 'rgba(0,0,0,.08)';
      c.fill();
      el(c, cx - d.bodyRx * 0.35, 64 + b - d.bodyRy * 0.55, d.bodyRx * 0.3, d.bodyRy * 0.18, -0.2);
      c.fillStyle = 'rgba(255,255,255,.28)';
      c.fill();
    },
    d,
  );
  const st = P.stalk ?? 1;
  for (const s of [-1, 1]) {
    const base: Pt = [cx + s * 10, 54 + b],
      top: Pt = [cx + s * 12.5, 54 + b - d.stalk * st];
    if (st > 0.2) {
      limb(c, d, [base, top], 4, d.shellDark);
    }
    const open = eyes === 'open';
    blob(c, d, top[0], top[1], 7.4, 7.4, open ? '#ffffff' : d.shell);
    eye(c, d.eye, top[0] + (open ? 0.8 : 0), top[1] + (open ? 0.8 : 0), 7.2, eyes);
  }
  if (P.mouthOpen) {
    el(c, cx, 71 + b, 3.6, 3);
    c.fillStyle = d.eye;
    c.fill();
  } else {
    c.beginPath();
    c.moveTo(cx - 5, 70 + b);
    c.quadraticCurveTo(cx, 75 + b, cx + 5, 70 + b);
    c.strokeStyle = d.line;
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.stroke();
  }
  blush(c, cx - d.bodyRx * 0.58, 69 + b, 4.6, 2.7, d.blush);
  blush(c, cx + d.bodyRx * 0.58, 69 + b, 4.6, 2.7, d.blush);
  c.restore();
}

const CLAW_SNAP = 1.5;

const CRAB = {
  walk(c: Ctx2D, d: Design, t: number): void {
    const ph = (t / CRAB_PERIODS.walk) * TAU,
      o = (s: number) => (s > 0 ? Math.PI : 0);
    crab(c, d, {
      bob: -Math.abs(Math.sin(ph)) * 1.5,
      leg: (k, s) => [
        Math.sin(ph + k * 2.1 + o(s)) * 3,
        Math.max(0, Math.cos(ph + k * 2.1 + o(s))) * 4,
      ],
      clawL: { x: 36, y: 44, open: 0.5 + 0.5 * Math.sin(ph) },
      clawR: { x: 36, y: 44, open: 0.5 - 0.5 * Math.sin(ph) },
    });
  },
  sit(c: Ctx2D, d: Design, t: number): void {
    crab(c, d, {
      eyes: blinkAt(t, 1.2),
      clawL: { x: 36, y: 46, open: t % CLAW_SNAP < 0.25 ? 1 : 0.15 },
      clawR: { x: 36, y: 46, open: (t + CLAW_SNAP / 2) % CLAW_SNAP < 0.25 ? 1 : 0.15 },
    });
  },
  sleep(c: Ctx2D, d: Design, t: number): void {
    crab(c, d, {
      bob: 6,
      br: Math.sin((t / CRAB_PERIODS.sleep) * TAU) * 0.04,
      eyes: 'sleep',
      stalk: 0.4,
      leg: (_k, s) => [-s * 5, 0],
      clawL: { x: 33, y: 72, open: 0 },
      clawR: { x: 33, y: 72, open: 0 },
    });
  },
  play(c: Ctx2D, d: Design, t: number): void {
    const ph = (t / CRAB_PERIODS.play) * TAU,
      hop = Math.abs(Math.sin(ph)),
      o = 0.5 + 0.5 * Math.sin(ph * 2);
    crab(c, d, {
      y: -hop * 8,
      eyes: 'happy',
      mouthOpen: true,
      leg: () => [0, hop * 3],
      clawL: { x: 31, y: 22, open: o },
      clawR: { x: 31, y: 22, open: 1 - o },
    });
  },
} satisfies Record<Pose, (c: Ctx2D, d: Design, t: number) => void>;

const COUNTS: Record<Pose, number> = { walk: 4, sit: 12, sleep: 6, play: 8 };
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
  CRAB[pose](c, DESIGN, phase * CRAB_PERIODS[pose]);
  c.restore();
  if (pose === 'sleep') {
    drawSleepZs(c, phase, facing);
  }
}
