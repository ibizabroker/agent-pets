import type { Facing, PetArt, PetKind, Pose } from '@agent-pets/core';
import { CAT, CAT_PERIODS, type CatDesign } from './cat';
import { CRAB, CRAB_PERIODS, type CrabDesign } from './crab';
import type { Ctx2D } from './ctx';
import { DOG, DOG_PERIODS, type DogDesign } from './dog';
import { DUCK, DUCK_PERIODS, type DuckDesign } from './duck';
import { TAU, el } from './draw';

export const FRAME_W = 100;
export const FRAME_H = 84;
export const BALL_W = 20;
export const BALL_H = 42;

const CAT_DESIGN: CatDesign = {
  fur: '#F6A44C',
  furDark: '#DF8A35',
  stripe: '#D9772A',
  white: '#FFF4E4',
  pink: '#F7A3B6',
  nose: '#EE7F99',
  eye: '#2B1D14',
  line: '#5A3418',
  lw: 3,
  headRx: 27,
  headRy: 23,
  ear: 1,
  bodyRx: 24,
  bodyRy: 15,
  legW: 10,
  tailW: 8,
  eyeSize: 8.5,
  blush: '#FF8FA3',
};
const DUCK_DESIGN: DuckDesign = {
  body: '#FFD43B',
  head: '#FFD43B',
  wing: '#F7BF1E',
  beak: '#FF8A1F',
  beakDark: '#E06A10',
  eye: '#2A1F0A',
  line: '#8A6408',
  lw: 3,
  headR: 22,
  bodyRx: 33,
  bodyRy: 20,
  eyeSize: 7.5,
  blush: '#FF9C8A',
};
const CRAB_DESIGN: CrabDesign = {
  shell: '#EE4B3B',
  shellDark: '#C9352A',
  claw: '#EE4B3B',
  eye: '#1E0E0C',
  line: '#6E1B14',
  lw: 3,
  bodyRx: 30,
  bodyRy: 19,
  clawR: 10.5,
  stalk: 15,
  blush: '#FF9AA2',
};
const DOG_DESIGN: DogDesign = {
  fur: '#B9602F',
  furDark: '#9A4A21',
  muzzle: '#C8743F',
  belly: '#E0A27A',
  earCol: '#8A3E1A',
  earDark: '#7A3414',
  nose: '#2A160C',
  eye: '#24130A',
  collar: '#3FA7F5',
  blush: '#FF9A8A',
  line: '#4E230C',
  lw: 3,
  headRx: 20,
  headRy: 18,
  snoutRx: 11,
  snoutRy: 7.5,
  earW: 7.5,
  earL: 15,
  bodyRx: 34,
  bodyRy: 12.5,
  legLen: 0.45,
  legW: 8,
  tailW: 5.5,
  eyeSize: 7.5,
};

type PoseTiming = { readonly count: number };
type PetSpec<D> = {
  readonly periods: Record<Pose, number>;
  readonly timing: Record<Pose, PoseTiming>;
  readonly rig: Record<Pose, (c: Ctx2D, d: D, t: number) => void>;
  readonly design: D;
};

const cat: PetSpec<CatDesign> = {
  periods: CAT_PERIODS,
  rig: CAT,
  design: CAT_DESIGN,
  timing: { walk: { count: 6 }, sit: { count: 12 }, sleep: { count: 6 }, play: { count: 8 } },
};
const duck: PetSpec<DuckDesign> = {
  periods: DUCK_PERIODS,
  rig: DUCK,
  design: DUCK_DESIGN,
  timing: { walk: { count: 6 }, sit: { count: 12 }, sleep: { count: 6 }, play: { count: 8 } },
};
const crab: PetSpec<CrabDesign> = {
  periods: CRAB_PERIODS,
  rig: CRAB,
  design: CRAB_DESIGN,
  timing: { walk: { count: 4 }, sit: { count: 12 }, sleep: { count: 6 }, play: { count: 8 } },
};
const dog: PetSpec<DogDesign> = {
  periods: DOG_PERIODS,
  rig: DOG,
  design: DOG_DESIGN,
  timing: { walk: { count: 6 }, sit: { count: 12 }, sleep: { count: 6 }, play: { count: 16 } },
};

type Entry = {
  readonly draw: (c: Ctx2D, pose: Pose, t: number) => void;
  readonly spec: PetSpec<unknown>;
};

const entry = <D>(s: PetSpec<D>): Entry => ({
  spec: s as PetSpec<unknown>,
  draw: (c, pose, t) => s.rig[pose](c, s.design, t),
});

const PETS: Record<PetKind, Entry> = {
  cat: entry(cat),
  duck: entry(duck),
  crab: entry(crab),
  dog: entry(dog),
};

export const BOX = { columns: 5, rows: 2 } as const;

export function petArt(kind: PetKind): PetArt {
  const e = PETS[kind];
  const poses = Object.fromEntries(
    (Object.keys(e.spec.timing) as Pose[]).map((p) => {
      const { count } = e.spec.timing[p];
      return [p, { count, fps: Math.round((count / e.spec.periods[p]) * 10) / 10 }];
    }),
  ) as PetArt['poses'];
  return { kind, box: BOX, poses };
}

function drawShadow(c: Ctx2D): void {
  c.save();
  el(c, 60, 90.5, 30, 3.4);
  c.fillStyle = 'rgba(0,0,0,.16)';
  c.fill();
  c.restore();
}

const ART_H_PX = 63;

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

function drawSleepZs(c: Ctx2D, loopPhase: number, facing: Facing): void {
  for (let k = 0; k < 2; k++) {
    const s = (loopPhase + k * 0.5) % 1;
    const xr = 66 + s * 14;
    const x = facing === 'right' ? xr : FRAME_W - xr;
    drawZ(c, x, 36 - s * 26, 4 + s * 4, Math.sin(Math.PI * s));
  }
}

export function drawFrame(
  c: Ctx2D,
  kind: PetKind,
  pose: Pose,
  index: number,
  facing: Facing,
): void {
  const e = PETS[kind];
  const period = e.spec.periods[pose];
  const count = e.spec.timing[pose].count;
  const phase = (index + 0.5) / count;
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
  e.draw(c, pose, phase * period);
  c.restore();
  if (pose === 'sleep') {
    drawSleepZs(c, phase, facing);
  }
}

export function drawBall(c: Ctx2D): void {
  const x = BALL_W / 2,
    y = BALL_H - 11,
    r = 7.5;
  c.save();
  el(c, x, y, r, r);
  c.fillStyle = '#FF5D73';
  c.fill();
  c.save();
  c.clip();
  c.beginPath();
  c.ellipse(x, y + r * 0.1, r * 1.2, r * 0.32, -0.25, 0, TAU);
  c.fillStyle = '#fff';
  c.fill();
  c.restore();
  el(c, x, y, r, r);
  c.strokeStyle = '#7A1E2E';
  c.lineWidth = 1.4;
  c.stroke();
  el(c, x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.15, -0.6);
  c.fillStyle = 'rgba(255,255,255,.7)';
  c.fill();
  c.restore();
}
