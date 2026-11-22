import type { Facing, PetArt, PetKind, Pose } from "@agent-pets/core";
import { CAT, CAT_PERIODS, type CatDesign } from "./cat";
import { CRAB, CRAB_PERIODS, type CrabDesign } from "./crab";
import type { Ctx2D } from "./ctx";
import { DUCK, DUCK_PERIODS, type DuckDesign } from "./duck";
import { TAU, el } from "./draw";

export const FRAME_W = 100;
export const FRAME_H = 84;
export const BALL_W = 20;
export const BALL_H = 42;

const MOCHI: CatDesign = { fur: "#F6A44C", furDark: "#DF8A35", stripe: "#D9772A", white: "#FFF4E4", pink: "#F7A3B6", nose: "#EE7F99", eye: "#2B1D14", line: "#5A3418", lw: 3, headRx: 27, headRy: 23, ear: 1, bodyRx: 24, bodyRy: 15, legW: 10, tailW: 8, eyeSize: 8.5, blush: "#FF8FA3" };
const SQUEAKY: DuckDesign = { body: "#FFD43B", head: "#FFD43B", wing: "#F7BF1E", beak: "#FF8A1F", beakDark: "#E06A10", eye: "#2A1F0A", line: "#8A6408", lw: 3, headR: 22, bodyRx: 33, bodyRy: 20, eyeSize: 7.5, blush: "#FF9C8A" };
const CHERRY: CrabDesign = { shell: "#EE4B3B", shellDark: "#C9352A", claw: "#EE4B3B", eye: "#1E0E0C", line: "#6E1B14", lw: 3, bodyRx: 30, bodyRy: 19, clawR: 10.5, stalk: 15, blush: "#FF9AA2" };

type PoseTiming = { readonly count: number };
type Species<D> = { readonly periods: Record<Pose, number>; readonly timing: Record<Pose, PoseTiming>; readonly rig: Record<Pose, (c: Ctx2D, d: D, t: number) => void>; readonly design: D };

/** Frame counts are the budget knob: fps follows from count and the rig's loop period. */
const cat: Species<CatDesign> = { periods: CAT_PERIODS, rig: CAT, design: MOCHI, timing: { walk: { count: 6 }, sit: { count: 12 }, sleep: { count: 6 }, play: { count: 8 } } };
const duck: Species<DuckDesign> = { periods: DUCK_PERIODS, rig: DUCK, design: SQUEAKY, timing: { walk: { count: 6 }, sit: { count: 12 }, sleep: { count: 6 }, play: { count: 6 } } };
const crab: Species<CrabDesign> = { periods: CRAB_PERIODS, rig: CRAB, design: CHERRY, timing: { walk: { count: 4 }, sit: { count: 12 }, sleep: { count: 6 }, play: { count: 6 } } };

type Entry = { readonly species: PetArt["species"]; readonly displayName: string; readonly emoji: string; readonly draw: (c: Ctx2D, pose: Pose, t: number) => void; readonly spec: Species<unknown> };

const entry = <D>(s: Species<D>, species: Entry["species"], displayName: string, emoji: string): Entry => ({
  species, displayName, emoji, spec: s as Species<unknown>,
  draw: (c, pose, t) => s.rig[pose](c, s.design, t),
});

const PETS: Record<PetKind, Entry> = {
  mochi: entry(cat, "cat", "Mochi", "🐈"),
  squeaky: entry(duck, "duck", "Squeaky", "🦆"),
  cherry: entry(crab, "crab", "Cherry", "🦀"),
};

export const BOX = { columns: 5, rows: 2 } as const;

export function petArt(kind: PetKind): PetArt {
  const e = PETS[kind];
  const poses = Object.fromEntries(
    (Object.keys(e.spec.timing) as Pose[]).map((p) => {
      const { count } = e.spec.timing[p];
      return [p, { count, fps: Math.round((count / e.spec.periods[p]) * 10) / 10 }];
    }),
  ) as PetArt["poses"];
  return { kind, species: e.species, displayName: e.displayName, emoji: e.emoji, box: BOX, poses };
}

/** Drawn on the 120x96-unit art box before the pet is scaled in. */
function drawShadow(c: Ctx2D): void {
  c.save();
  el(c, 60, 90.5, 30, 3.4);
  c.fillStyle = "rgba(0,0,0,.16)";
  c.fill();
  c.restore();
}

const ART_H_PX = 63;

function drawZ(c: Ctx2D, x: number, y: number, size: number, alpha: number): void {
  const h = size / 2;
  c.save();
  c.globalAlpha = alpha;
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const [color, w] of [["#2f3a7a", size * 0.34 + 1.2], ["#b9c8ff", size * 0.34]] as const) {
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

/** Two z's drift up and fade out half a loop apart, so frame 0 and the frame after the last match. */
function drawSleepZs(c: Ctx2D, loopPhase: number, facing: Facing): void {
  for (let k = 0; k < 2; k++) {
    const s = (loopPhase + k * 0.5) % 1;
    const xr = 66 + s * 14;
    const x = facing === "right" ? xr : FRAME_W - xr;
    drawZ(c, x, 36 - s * 26, 4 + s * 4, Math.sin(Math.PI * s));
  }
}

/** Draws one frame onto a cleared FRAME_W x FRAME_H context. Left is the right-facing art mirrored. */
export function drawFrame(c: Ctx2D, kind: PetKind, pose: Pose, index: number, facing: Facing): void {
  const e = PETS[kind];
  const period = e.spec.periods[pose];
  const count = e.spec.timing[pose].count;
  const phase = (index + 0.5) / count;
  const s = ART_H_PX / 96;
  const w = 120 * s;
  const ox = (FRAME_W - w) / 2;
  const oy = FRAME_H - ART_H_PX;
  c.save();
  if (facing === "left") {
    c.translate(ox + w, oy);
    c.scale(-s, s);
  } else {
    c.translate(ox, oy);
    c.scale(s, s);
  }
  drawShadow(c);
  e.draw(c, pose, phase * period);
  c.restore();
  if (pose === "sleep") drawSleepZs(c, phase, facing);
}

export function drawBall(c: Ctx2D): void {
  const x = BALL_W / 2, y = BALL_H - 11, r = 7.5;
  c.save();
  el(c, x, y, r, r);
  c.fillStyle = "#FF5D73";
  c.fill();
  c.save();
  c.clip();
  c.beginPath();
  c.ellipse(x, y + r * 0.1, r * 1.2, r * 0.32, -0.25, 0, TAU);
  c.fillStyle = "#fff";
  c.fill();
  c.restore();
  el(c, x, y, r, r);
  c.strokeStyle = "#7A1E2E";
  c.lineWidth = 1.4;
  c.stroke();
  el(c, x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.15, -0.6);
  c.fillStyle = "rgba(255,255,255,.7)";
  c.fill();
  c.restore();
}
