import type { Ctx2D } from './ctx';
import { blob, blush, el, eye, limb, paint, type EyeState, type Outline, type Pt } from './draw';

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

export type Head = {
  eyes?: EyeState;
  flap?: number;
  tilt?: number;
  tongue?: boolean;
  pant?: number;
};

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

export function dogHead(c: Ctx2D, d: DogDesign, hx: number, hy: number, P: Head): void {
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
};

const bodyX = (d: DogDesign) => 56 - Math.max(0, d.bodyRx - 25) * 0.6;

export function dogStand(c: Ctx2D, d: DogDesign, P: Stand): void {
  const k = d.legLen,
    rx = d.bodyRx,
    b = (P.bob ?? 0) + (1 - k) * 12,
    cx = bodyX(d);
  c.save();
  if (P.y) {
    c.translate(0, P.y);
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
