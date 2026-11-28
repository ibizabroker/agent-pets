import type { Pose } from '@agent-pets/core';
import type { Ctx2D } from './ctx';
import {
  TAU,
  blob,
  blinkAt,
  blush,
  clipped,
  el,
  eye,
  limb,
  paint,
  type EyeState,
  type Outline,
  type Pt,
} from './draw';

export type DogDesign = Outline & {
  fur: string;
  furDark: string;
  muzzle: string;
  belly: string;
  earCol: string;
  earDark: string;
  nose: string;
  eye: string;
  collar: string;
  blush: string;
  headRx: number;
  headRy: number;
  snoutRx: number;
  snoutRy: number;
  earW: number;
  earL: number;
  bodyRx: number;
  bodyRy: number;
  legLen: number;
  legW: number;
  tailW: number;
  eyeSize: number;
};

export const DOG_PERIODS: Record<Pose, number> = {
  walk: 1 / 2,
  sit: 3,
  sleep: 1 / 0.32,
  play: 0.8,
};

type Head = {
  eyes?: EyeState;
  flap?: number;
  tilt?: number;
  tongue?: boolean;
  pant?: number;
  bark?: boolean;
};

function barkLines(c: Ctx2D, d: DogDesign, x: number, y: number): void {
  c.save();
  c.strokeStyle = d.line;
  c.lineWidth = 2.2;
  c.lineCap = 'round';
  c.globalAlpha = 0.85;
  c.beginPath();
  c.moveTo(x, y - 5);
  c.lineTo(x + 6, y - 10);
  c.moveTo(x + 1.5, y);
  c.lineTo(x + 9, y);
  c.moveTo(x, y + 5);
  c.lineTo(x + 6, y + 10);
  c.stroke();
  c.restore();
}

function tongue(c: Ctx2D, d: DogDesign, x: number, y: number): void {
  el(c, x, y, 3.3, 4.5);
  paint(c, '#FF7E8E', { lw: 1.6, line: d.line });
  c.beginPath();
  c.moveTo(x, y - 2.5);
  c.lineTo(x, y + 1.2);
  c.strokeStyle = '#E25A6E';
  c.lineWidth = 1.1;
  c.stroke();
}

function dogHead(c: Ctx2D, d: DogDesign, hx: number, hy: number, P: Head): void {
  const rx = d.headRx,
    ry = d.headRy,
    eyes = P.eyes ?? 'open',
    flap = P.flap ?? 0;
  const sx = hx + rx * 0.72,
    sy = hy + ry * 0.3,
    srx = d.snoutRx,
    sry = d.snoutRy;
  c.save();
  if (P.tilt) {
    c.translate(hx, hy);
    c.rotate(P.tilt);
    c.translate(-hx, -hy);
  }
  c.save();
  c.translate(hx + rx * 0.25, hy - ry * 0.78);
  c.rotate(-0.35 - flap * 0.6);
  blob(c, d, 0, d.earL * 0.4, d.earW * 0.8, d.earL * 0.6, d.earDark);
  c.restore();
  const head = () => el(c, hx, hy, rx, ry);
  const snout = () => el(c, sx, sy, srx, sry);
  c.lineWidth = d.lw * 2;
  c.strokeStyle = d.line;
  c.lineJoin = 'round';
  head();
  c.stroke();
  snout();
  c.stroke();
  head();
  c.fillStyle = d.fur;
  c.fill();
  snout();
  c.fillStyle = d.muzzle;
  c.fill();
  const tipX = sx + srx,
    my = sy + sry * 0.45;
  if (P.bark) {
    c.beginPath();
    c.moveTo(tipX - 3, my - 1);
    c.quadraticCurveTo(tipX - 4, my + 9, sx - srx * 0.4, my + 2);
    c.closePath();
    paint(c, '#4A1E22', { lw: 1.6, line: d.line });
  } else {
    if (P.tongue && eyes !== 'sleep') {
      tongue(c, d, sx + 2, sy + sry + 3 + (P.pant ?? 0));
    }
    if (P.tongue && eyes === 'sleep') {
      el(c, sx + 3, sy + sry + 0.5, 1.8, 2.2);
      c.fillStyle = '#FF7E8E';
      c.fill();
    }
    c.beginPath();
    c.moveTo(tipX - 3, my);
    c.quadraticCurveTo(sx + 2, sy + sry * 0.95, sx - srx * 0.45, my + 0.5);
    c.strokeStyle = d.line;
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.stroke();
  }
  el(c, tipX - 2.6, sy - sry * 0.45, 4.4, 3.4);
  c.fillStyle = d.nose;
  c.fill();
  el(c, tipX - 3.8, sy - sry * 0.45 - 1.1, 1.3, 0.8);
  c.fillStyle = 'rgba(255,255,255,.75)';
  c.fill();
  eye(c, d.eye, hx - rx * 0.1, hy - ry * 0.22, d.eyeSize, eyes);
  eye(c, d.eye, hx + rx * 0.42, hy - ry * 0.28, d.eyeSize * 0.92, eyes);
  blush(c, hx - rx * 0.35, hy + ry * 0.38, 4.6, 2.7, d.blush);
  c.save();
  c.translate(hx - rx * 0.3, hy - ry * 0.62);
  c.rotate(0.22 - flap);
  blob(c, d, 0, d.earL * 0.7, d.earW, d.earL, d.earCol);
  c.restore();
  const nape: Pt = [hx - rx * 0.75, hy + ry * 0.62],
    throat: Pt = [hx - rx * 0.1, hy + ry * 1.12],
    chin: Pt = [hx + rx * 0.45, hy + ry * 0.9];
  limb(c, { lw: 0, line: '' }, [nape, throat, chin], 4.2, d.collar);
  blob(c, d, hx - rx * 0.05, hy + ry * 1.18 + 3, 3.2, 3.2, '#FFD23F');
  if (P.bark) {
    barkLines(c, d, tipX + 3, sy);
  }
  c.restore();
}

function dogLeg(c: Ctx2D, d: DogDesign, hip: Pt, paw: Pt, far: boolean): void {
  limb(c, d, [hip, paw], d.legW, far ? d.furDark : d.fur);
}

function dogTail(c: Ctx2D, d: DogDesign, p0: Pt, p1: Pt, p2: Pt, blur = false): void {
  if (blur) {
    c.save();
    c.globalAlpha = 0.3;
    for (const k of [-1, 1]) {
      limb(c, d, [p0, p1, [p2[0] + k * 9, p2[1] + 2]], d.tailW, d.fur);
    }
    c.restore();
  }
  limb(c, d, [p0, p1, p2], d.tailW, d.fur);
}

type Stand = Head & {
  bob?: number;
  y?: number;
  rot?: number;
  pivot?: Pt;
  legs?: readonly Pt[];
  hdy?: number;
  sway?: number;
  blur?: boolean;
  x?: number;
  stretch?: number;
};

const bodyX = (d: DogDesign) => 56 - Math.max(0, d.bodyRx - 25) * 0.6;

function dogStand(c: Ctx2D, d: DogDesign, P: Stand): void {
  const k = d.legLen,
    rx = d.bodyRx,
    b = (P.bob ?? 0) + (1 - k) * 12,
    cx = bodyX(d);
  c.save();
  if (P.x || P.y) {
    c.translate(P.x ?? 0, P.y ?? 0);
  }
  if (P.stretch) {
    c.translate(cx, 83);
    c.scale(1 + P.stretch, 1 - P.stretch * 0.8);
    c.translate(-cx, -83);
  }
  if (P.rot) {
    const [px, py] = P.pivot ?? [56, 74];
    c.translate(px, py);
    c.rotate(P.rot);
    c.translate(-px, -py);
  }
  const xs = [cx - rx * 0.48, cx + rx * 0.56, cx - rx * 0.72, cx + rx * 0.32];
  const leg = (i: number, far: boolean) => {
    const x = xs[i]!,
      [dx, lift] = P.legs?.[i] ?? [0, 0];
    dogLeg(c, d, [x, 66 + b + (far ? 0 : 2)], [x + dx * k, 83 - lift * k], far);
  };
  leg(0, true);
  leg(1, true);
  const sw = P.sway ?? 0,
    tx = cx - rx + 2;
  dogTail(c, d, [tx, 58 + b], [tx - 15, 55 + b], [tx - 16 + sw * 8, 36 + b], P.blur);
  blob(c, d, cx, 62 + b, rx, d.bodyRy, d.fur);
  leg(2, false);
  leg(3, false);
  dogHead(c, d, cx + rx * 1.04, 42 + b + (P.hdy ?? 0), P);
  c.restore();
}

const LUNGES_PER_PLAY = 2,
  BOW_UNTIL = 3 / 8,
  LEAP_UNTIL = 6 / 8;

export const DOG = {
  walk(c: Ctx2D, d: DogDesign, t: number): void {
    const ph = (t / DOG_PERIODS.walk) * TAU;
    const leg = (o: number): Pt => [Math.sin(ph + o) * 5, Math.max(0, Math.cos(ph + o)) * 4];
    dogStand(c, d, {
      bob: -Math.abs(Math.sin(ph)) * 1.6,
      legs: [leg(Math.PI), leg(0), leg(0), leg(Math.PI)],
      sway: Math.sin(ph),
      flap: Math.sin(ph * 2) * 0.1,
      hdy: Math.sin(ph * 2) * 0.8,
      tongue: true,
      pant: Math.sin(ph * 2) * 0.7,
    });
  },
  sit(c: Ctx2D, d: DogDesign, t: number): void {
    const w = (t / DOG_PERIODS.sit) * TAU,
      drop = (1 - d.legLen) * 8,
      sw = Math.sin(w * 3),
      tilt = t >= 1.5 && t < 2.5 ? Math.sin((t - 1.5) * Math.PI) * 0.28 : 0;
    dogTail(c, d, [34, 78], [20, 80], [12 + sw * 7, 82]);
    blob(c, d, 48, 74, 21, 14, d.fur);
    blob(c, d, 36, 85.5, 8, 4.5, d.fur);
    blob(c, d, 62, 62 + drop, 14, 18 - drop * 0.6, d.fur);
    dogLeg(c, d, [58, 68], [58, 84], true);
    dogLeg(c, d, [68, 68], [68, 84], false);
    dogHead(c, d, 72, 38 + drop + Math.sin(w) * 0.6, {
      eyes: tilt ? 'open' : blinkAt(t, 0.75),
      tilt,
      flap: tilt * 0.6,
      tongue: !tilt,
      pant: Math.sin(w * 6) * 0.8,
    });
  },
  sleep(c: Ctx2D, d: DogDesign, t: number): void {
    const w = (t / DOG_PERIODS.sleep) * TAU,
      br = Math.sin(w),
      dream = Math.sin(w * 2) * 1.2,
      rx = d.bodyRx + 4,
      cx = 50 - Math.max(0, d.bodyRx - 25) * 0.4,
      cy = 79,
      lk = Math.max(0.8, d.legLen);
    dogTail(c, d, [cx - rx + 3, cy + 2], [cx - rx - 8, cy + 7], [cx - rx - 14, cy + 9]);
    const pawUp = (f: number, far: boolean, s: number) => {
      const hip: Pt = [cx + rx * f, cy - (far ? 6 : 5)],
        knee: Pt = [hip[0] + 1, hip[1] - (far ? 14 : 15) * lk],
        paw: Pt = [hip[0] + (far ? 5 : 6) + s * dream, hip[1] - (far ? 20 : 21) * lk];
      limb(c, d, [hip, knee, paw], d.legW, far ? d.furDark : d.fur);
      if (!far) {
        el(c, paw[0], paw[1] - 1, d.legW * 0.32, d.legW * 0.24);
        c.fillStyle = d.belly;
        c.fill();
      }
    };
    pawUp(-0.55, true, 1);
    pawUp(0.25, true, -1);
    const body = () => el(c, cx, cy - br * 0.5, rx, 12 + br * 0.6);
    body();
    c.fillStyle = d.fur;
    c.fill();
    clipped(
      c,
      body,
      () => {
        el(c, cx + 3, cy - 8 - br * 0.5, rx * 0.7, 6.5);
        c.fillStyle = d.belly;
        c.fill();
      },
      d,
    );
    pawUp(-0.75, false, -1);
    pawUp(0.45, false, 1);
    dogHead(c, d, cx + rx + d.headRx * 0.55, 89 - d.headRy * 0.95 + br * 0.3, {
      eyes: 'sleep',
      tilt: 0.42,
      flap: -0.25,
      tongue: true,
    });
  },
  play(c: Ctx2D, d: DogDesign, t: number): void {
    const h = ((t / DOG_PERIODS.play) * LUNGES_PER_PLAY) % 1,
      front = bodyX(d) + d.bodyRx;
    if (h < BOW_UNTIL) {
      const wiggle = Math.sin((h / BOW_UNTIL) * TAU * 1.5);
      dogStand(c, d, {
        x: -5,
        rot: 0.26 + wiggle * 0.04,
        pivot: [front - d.bodyRx * 0.4, 84],
        legs: [
          [-2, -14],
          [9, 0],
          [-2, -14],
          [9, 0],
        ],
        hdy: 3,
        sway: wiggle,
        blur: true,
        flap: 0.2,
        bark: wiggle > 0,
        tongue: true,
      });
    } else if (h < LEAP_UNTIL) {
      const q = Math.sin(((h - BOW_UNTIL) / (LEAP_UNTIL - BOW_UNTIL)) * Math.PI);
      dogStand(c, d, {
        x: 4,
        y: -4 - q * 8,
        rot: 0.02,
        stretch: 0.12,
        legs: [
          [-14, 6],
          [14, 9],
          [-14, 6],
          [14, 9],
        ],
        sway: -1,
        flap: -0.5,
        eyes: 'happy',
        tongue: true,
      });
    } else {
      dogStand(c, d, {
        x: 6,
        y: 3,
        rot: 0.2,
        pivot: [front, 80],
        stretch: 0.12,
        legs: [
          [-8, 0],
          [11, 0],
          [-8, 0],
          [11, 0],
        ],
        hdy: 4,
        sway: 1,
        blur: true,
        flap: 0.35,
        tongue: true,
      });
    }
  },
} satisfies Record<Pose, (c: Ctx2D, d: DogDesign, t: number) => void>;
