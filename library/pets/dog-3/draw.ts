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
  belly: '#FFFFFF',
  fur: '#FCFCFC',
  furDark: '#E6E8EC',
  spots: '#2B2B30',
  earCol: '#2B2B30',
  nose: '#1C1C20',
  eye: '#1C1C20',
  line: '#4A4D55',
  lw: 3,
  headRx: 24,
  headRy: 21,
  earType: 'flop',
  earW: 6.5,
  earL: 13,
  bodyRx: 25,
  bodyRy: 13.5,
  legLen: 1.05,
  legW: 8,
  tail: 'wag',
  tailW: 6,
  eyeSize: 8,
  blush: '#FFA3B5',
};
type Design = typeof DESIGN;

const DOG_PERIODS: Record<Pose, number> = {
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

function dogEye(c: Ctx2D, d: Design, x: number, y: number, s: number, state: EyeState): void {
  eye(c, d.eye, x, y, s, state);
}

function barkLines(c: Ctx2D, d: Design, x: number, y: number): void {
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

function tongue(c: Ctx2D, x: number, y: number, outline: string): void {
  el(c, x, y, 3.3, 4.5);
  paint(c, '#FF7E8E', { lw: 1.6, line: outline });
  c.beginPath();
  c.moveTo(x, y - 2.5);
  c.lineTo(x, y + 1.2);
  c.strokeStyle = '#E25A6E';
  c.lineWidth = 1.1;
  c.stroke();
}

function dogEar(c: Ctx2D, d: Design, hx: number, hy: number, s: number, flap: number): void {
  const rx = d.headRx,
    ry = d.headRy;
  c.save();
  c.translate(hx + s * rx * 0.72, hy - ry * 0.66);
  c.rotate(-s * (0.3 + flap));
  el(c, 0, d.earL * 0.72, d.earW, d.earL);
  paint(c, d.earCol, d);
  c.restore();
}

function dogHead(c: Ctx2D, d: Design, hx: number, hy: number, P: Head): void {
  const rx = d.headRx,
    ry = d.headRy,
    eyes = P.eyes ?? 'open',
    flap = P.flap ?? 0;
  const ml = d.line;
  c.save();
  if (P.tilt) {
    c.translate(hx, hy);
    c.rotate(P.tilt);
    c.translate(-hx, -hy);
  }
  const fx = hx + 1.5;
  const head = () => el(c, hx, hy, rx, ry);
  head();
  c.fillStyle = d.fur;
  c.fill();
  clipped(
    c,
    head,
    () => {
      c.fillStyle = d.spots;
      for (const [x, y, r] of [
        [-14, -9, 3.2],
        [11, -13, 2.6],
        [-4, -16, 2],
        [17, 3, 2.4],
        [-18, 5, 2.2],
      ] as const) {
        el(c, hx + x, hy + y, r, r * 0.9);
        c.fill();
      }
    },
    d,
  );
  for (const s of [-1, 1]) {
    dogEar(c, d, hx, hy, s, flap);
  }
  const ex = rx * 0.38,
    ey = hy - ry * 0.05;
  dogEye(c, d, fx - ex, ey, d.eyeSize, eyes);
  dogEye(c, d, fx + ex, ey, d.eyeSize, eyes);
  blush(c, fx - rx * 0.62, hy + ry * 0.4, 4.4, 2.6, d.blush);
  blush(c, fx + rx * 0.62, hy + ry * 0.4, 4.4, 2.6, d.blush);
  const ny = hy + ry * 0.3;
  if (P.bark) {
    el(c, fx, ny + 6.5, 4.2, 4);
    paint(c, '#4A1E22', { lw: 1.6, line: ml });
    el(c, fx, ny + 8.6, 2.6, 1.6);
    c.fillStyle = '#FF7E8E';
    c.fill();
  } else {
    if (P.tongue && eyes !== 'sleep') {
      tongue(c, fx + 0.5, ny + 9.5 + (P.pant ?? 0), ml);
    }
    if (P.tongue && eyes === 'sleep') {
      el(c, fx + 2, ny + 6.5, 1.8, 2.2);
      c.fillStyle = '#FF7E8E';
      c.fill();
    }
    c.beginPath();
    c.moveTo(fx, ny + 2);
    c.lineTo(fx, ny + 5);
    c.moveTo(fx - 5, ny + 4.6);
    c.quadraticCurveTo(fx - 2.5, ny + 7.6, fx, ny + 5);
    c.quadraticCurveTo(fx + 2.5, ny + 7.6, fx + 5, ny + 4.6);
    c.strokeStyle = ml;
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.stroke();
  }
  el(c, fx, ny, 4.4, 3.1);
  c.fillStyle = d.nose;
  c.fill();
  el(c, fx - 1.4, ny - 1, 1.3, 0.8);
  c.fillStyle = 'rgba(255,255,255,.75)';
  c.fill();
  if (P.bark) {
    barkLines(c, d, hx + rx + 3, ny + 2);
  }
  c.restore();
}

function dogBodyPattern(c: Ctx2D, d: Design, cx: number, cy: number): void {
  c.fillStyle = d.spots;
  for (const [x, y, r] of [
    [-14, -6, 3.4],
    [-3, -9, 2.6],
    [8, -4, 3],
    [16, -9, 2.2],
    [-9, 4, 2.4],
    [4, 6, 2],
    [-20, 0, 2],
  ] as const) {
    el(c, cx + x, cy + y, r, r * 0.85);
    c.fill();
  }
}

function dogBody(c: Ctx2D, x: number, y: number, rx: number, ry: number): () => void {
  return () => el(c, x, y, rx, ry);
}

function dogLeg(c: Ctx2D, d: Design, hip: Pt, paw: Pt, far: boolean): void {
  limb(c, d, [hip, paw], d.legW, far ? d.furDark : d.fur);
}

type Tail = { p0: Pt; p1: Pt; p2: Pt; sw?: number; blur?: boolean };

function dogTail(c: Ctx2D, d: Design, t: Tail): void {
  if (t.blur) {
    c.save();
    c.globalAlpha = 0.3;
    for (const k of [-1, 1]) {
      limb(c, d, [t.p0, t.p1, [t.p2[0] + k * 9, t.p2[1] + 2]], d.tailW, d.fur);
    }
    c.restore();
  }
  limb(c, d, [t.p0, t.p1, t.p2], d.tailW, d.fur);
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

const bodyX = (d: Design) => 56 - Math.max(0, d.bodyRx - 25) * 0.6;

function dogStand(c: Ctx2D, d: Design, P: Stand): void {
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
  dogTail(c, d, {
    p0: [tx, 58 + b],
    p1: [tx - 15, 55 + b],
    p2: [tx - 16 + sw * 8, 36 + b],
    sw,
    blur: P.blur ?? false,
  });
  const body = dogBody(c, cx, 62 + b, rx, d.bodyRy);
  body();
  c.fillStyle = d.fur;
  c.fill();
  clipped(c, body, () => dogBodyPattern(c, d, cx, 62 + b), d);
  leg(2, false);
  leg(3, false);
  dogHead(c, d, cx + rx * 1.04, 40 + b + (P.hdy ?? 0), P);
  c.restore();
}

const LUNGES_PER_PLAY = 2,
  BOW_UNTIL = 3 / 8,
  LEAP_UNTIL = 6 / 8;

const DOG = {
  walk(c: Ctx2D, d: Design, t: number): void {
    const ph = (t / DOG_PERIODS.walk) * TAU;
    const leg = (o: number): Pt => [Math.sin(ph + o) * 5, Math.max(0, Math.cos(ph + o)) * 4];
    dogStand(c, d, {
      bob: -Math.abs(Math.sin(ph)) * 1.6,
      legs: [leg(Math.PI), leg(0), leg(0), leg(Math.PI)],
      sway: Math.sin(ph),
      flap: Math.sin(ph * 2) * 0.1,
      hdy: Math.sin(ph * 2) * 0.8,
      pant: Math.sin(ph * 2) * 0.7,
    });
  },
  sit(c: Ctx2D, d: Design, t: number): void {
    const w = (t / DOG_PERIODS.sit) * TAU,
      drop = (1 - d.legLen) * 8,
      sw = Math.sin(w * 3),
      tilt = t >= 1.5 && t < 2.5 ? Math.sin((t - 1.5) * Math.PI) * 0.28 : 0;
    dogTail(c, d, { p0: [34, 78], p1: [20, 80], p2: [12 + sw * 7, 82], sw });
    const haunch = dogBody(c, 48, 74, 21, 14);
    haunch();
    c.fillStyle = d.fur;
    c.fill();
    clipped(c, haunch, () => dogBodyPattern(c, d, 46, 77), d);
    blob(c, d, 36, 85.5, 8, 4.5, d.fur);
    const torso = dogBody(c, 62, 62 + drop, 14, 18 - drop * 0.6);
    torso();
    c.fillStyle = d.fur;
    c.fill();
    clipped(c, torso, () => dogBodyPattern(c, d, 60, 66), d);
    dogLeg(c, d, [58, 68], [58, 84], true);
    dogLeg(c, d, [68, 68], [68, 84], false);
    dogHead(c, d, 68, 38 + drop + Math.sin(w) * 0.6, {
      eyes: tilt ? 'open' : blinkAt(t, 0.75),
      tilt,
      flap: tilt * 0.6,
      tongue: !tilt && t % 1.5 < 0.75,
      pant: Math.sin(w * 6) * 0.8,
    });
  },
  sleep(c: Ctx2D, d: Design, t: number): void {
    const w = (t / DOG_PERIODS.sleep) * TAU,
      br = Math.sin(w),
      dream = Math.sin(w * 2) * 1.2,
      rx = d.bodyRx + 4,
      cx = 50 - Math.max(0, d.bodyRx - 25) * 0.4,
      cy = 79,
      lk = Math.max(0.8, d.legLen);
    dogTail(c, d, {
      p0: [cx - rx + 3, cy + 2],
      p1: [cx - rx - 8, cy + 7],
      p2: [cx - rx - 14, cy + 9],
    });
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
    const body = dogBody(c, cx, cy - br * 0.5, rx, 12 + br * 0.6);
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
    });
  },
  play(c: Ctx2D, d: Design, t: number): void {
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
} satisfies Record<Pose, (c: Ctx2D, d: Design, t: number) => void>;

const COUNTS: Record<Pose, number> = { walk: 6, sit: 12, sleep: 6, play: 16 };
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
  DOG[pose](c, DESIGN, phase * DOG_PERIODS[pose]);
  c.restore();
  if (pose === 'sleep') {
    drawSleepZs(c, phase, facing);
  }
}
