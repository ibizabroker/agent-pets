import type { Pose } from '@agent-pets/core';
import type { Ctx2D } from './ctx';
import {
  TAU,
  blob,
  blush,
  blinkAt,
  clipped,
  el,
  eye,
  limb,
  paint,
  type EyeState,
  type Outline,
  type Pt,
} from './draw';

export type CrabDesign = Outline & {
  shell: string;
  shellDark: string;
  claw: string;
  eye: string;
  blush: string;
  bodyRx: number;
  bodyRy: number;
  clawR: number;
  stalk: number;
};

export const CRAB_PERIODS: Record<Pose, number> = {
  walk: 1 / 2.2,
  sit: 3,
  sleep: 1 / 0.32,
  play: 1 / 1.5,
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

function crab(c: Ctx2D, d: CrabDesign, P: CrabPose): void {
  const b = P.bob ?? 0,
    cx = 60,
    eyes = P.eyes ?? 'open';
  c.save();
  if (P.y) {
    c.translate(0, P.y);
  }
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

export const CRAB = {
  walk(c: Ctx2D, d: CrabDesign, t: number): void {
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
  sit(c: Ctx2D, d: CrabDesign, t: number): void {
    crab(c, d, {
      eyes: blinkAt(t, 1.2),
      clawL: { x: 36, y: 46, open: t % CLAW_SNAP < 0.25 ? 1 : 0.15 },
      clawR: { x: 36, y: 46, open: (t + CLAW_SNAP / 2) % CLAW_SNAP < 0.25 ? 1 : 0.15 },
    });
  },
  sleep(c: Ctx2D, d: CrabDesign, t: number): void {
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
  play(c: Ctx2D, d: CrabDesign, t: number): void {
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
} satisfies Record<Pose, (c: Ctx2D, d: CrabDesign, t: number) => void>;
