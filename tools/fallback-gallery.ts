// Renders every block-pet fallback case into one PNG: bun tools/fallback-gallery.ts [OUT.png]
// Block elements are drawn geometrically the way terminals draw them; other glyphs come from the font.
import { createCanvas } from "@napi-rs/canvas";
import {
  BALL_CELL,
  CELL_ART,
  composeCells,
  KIND_INFO,
  mirrorFrame,
  PET_KINDS,
  type Cell,
  type CellFrame,
  type CellLayer,
  type Pose,
} from "../packages/core/src";

const OUT = process.argv[2] ?? "fallback-gallery.png";
const CW = 18;
const CH = 38;
const GAP = 2;
const BG = "#1e1e24";

type Rect = [number, number, number, number];

const quadrants: Record<string, [number, number, number, number]> = {
  "▘": [1, 0, 0, 0], "▝": [0, 1, 0, 0], "▖": [0, 0, 1, 0], "▗": [0, 0, 0, 1], "▀": [1, 1, 0, 0], "▄": [0, 0, 1, 1],
  "▌": [1, 0, 1, 0], "▐": [0, 1, 0, 1], "▚": [1, 0, 0, 1], "▞": [0, 1, 1, 0], "▙": [1, 0, 1, 1], "▟": [0, 1, 1, 1],
  "▛": [1, 1, 1, 0], "▜": [1, 1, 0, 1], "█": [1, 1, 1, 1],
};

const blockRects = (ch: string): Rect[] | null => {
  const q = quadrants[ch];
  if (q) {
    const [tl, tr, bl, br] = q;
    const rects: Rect[] = [];
    if (tl) rects.push([0, 0, 0.5, 0.5]);
    if (tr) rects.push([0.5, 0, 1, 0.5]);
    if (bl) rects.push([0, 0.5, 0.5, 1]);
    if (br) rects.push([0.5, 0.5, 1, 1]);
    return rects;
  }
  const lower = "▁▂▃▄▅▆▇█".indexOf(ch);
  if (lower >= 0) return [[0, 1 - (lower + 1) / 8, 1, 1]];
  const left = "▏▎▍▌▋▊▉█".indexOf(ch);
  if (left >= 0) return [[0, 0, (left + 1) / 8, 1]];
  return null;
};

const WEDGES: Record<string, number[][]> = { "◢": [[1, 0], [1, 1], [0, 1]], "◣": [[0, 0], [1, 1], [0, 1]], "◤": [[0, 0], [1, 0], [0, 1]], "◥": [[0, 0], [1, 0], [1, 1]] };

type Ctx = ReturnType<ReturnType<typeof createCanvas>["getContext"]>;

const drawCells = (g: Ctx, grid: readonly (readonly Cell[])[], x0: number, y0: number) => {
  grid.forEach((row, r) =>
    row.forEach((c, i) => {
      const x = x0 + i * CW;
      const y = y0 + r * CH;
      if (c.bg) {
        g.fillStyle = c.bg;
        g.fillRect(x, y, CW, CH);
      }
      if (!c.fg || c.ch === " ") return;
      g.fillStyle = c.fg;
      const rects = blockRects(c.ch);
      if (rects) {
        for (const [a, b, e, d] of rects) g.fillRect(x + a * CW, y + b * CH, (e - a) * CW + 0.5, (d - b) * CH + 0.5);
        return;
      }
      const wedge = WEDGES[c.ch];
      if (wedge) {
        g.beginPath();
        wedge.forEach(([a, b], k) => (k ? g.lineTo(x + a! * CW, y + b! * CH) : g.moveTo(x + a! * CW, y + b! * CH)));
        g.closePath();
        g.fill();
        return;
      }
      g.font = `${CH * 0.78}px Menlo`;
      g.textBaseline = "middle";
      g.fillText(c.ch, x, y + CH / 2);
    }),
  );
};

type Item = { title: string; grid: Cell[][] } | { title: string; emoji: string };

const itemsOf = (frames: readonly CellFrame[], title: string): Item[] =>
  [false, true].flatMap((left) =>
    frames.map((f, i) => ({
      title: `${title}${frames.length > 1 ? ` ${i + 1}` : ""} ${left ? "L" : "R"}`,
      grid: composeCells(5, 2, 0, [{ column: 0, top: 0, frame: left ? mirrorFrame(f) : f }]),
    })),
  );

const uniqueFrames = (frames: readonly CellFrame[]) => [...new Set(frames)];

const sections: { heading: string; items: Item[] }[] = PET_KINDS.map((kind) => {
  const art = CELL_ART[kind];
  const poses: Pose[] = ["walk", "sit", "sleep", "play"];
  return { heading: `${KIND_INFO[kind].displayName} (${KIND_INFO[kind].species})`, items: poses.flatMap((p) => itemsOf(uniqueFrames(art[p]), p)) };
});

const ball: CellLayer = { column: 0, top: 0, frame: [[BALL_CELL]] };
const label = (text: string): CellLayer => ({
  column: 0,
  top: 0,
  frame: [[], [...text].map((ch) => ({ ch, fg: "#8a8a92", bg: null }))],
});
const duck = CELL_ART.squeaky.walk[0] as CellFrame;
const cat = CELL_ART.mochi.sit[0] as CellFrame;
const crab = CELL_ART.cherry.play[0] as CellFrame;

sections.push({
  heading: "Ball, name label, overlap",
  items: [
    { title: "ball high", grid: composeCells(1, 2, 0, [{ ...ball, top: 0 }]) },
    { title: "ball low", grid: composeCells(1, 2, 0, [{ ...ball, top: 1 }]) },
    { title: "name label", grid: composeCells(14, 2, 0, [{ column: 0, top: 0, frame: CELL_ART.mochi.walk[0] as CellFrame }, { ...label("Mochi"), column: 6 }]) },
    { title: "cat over duck", grid: composeCells(8, 2, 0, [{ column: 0, top: 0, frame: duck }, { column: 3, top: 0, frame: cat }]) },
    { title: "crab, ball in front", grid: composeCells(7, 2, 0, [{ column: 0, top: 0, frame: crab }, { column: 3, top: 1, frame: ball.frame }]) },
  ],
});

sections.push({
  heading: "Last resort, where Raster is unavailable",
  items: PET_KINDS.map((k) => ({ title: KIND_INFO[k].displayName, emoji: KIND_INFO[k].emoji })).concat([{ title: "ball", emoji: "●" }]),
});

const widthOf = (item: Item) => ("grid" in item ? Math.max(item.grid[0]?.length ?? 0, Math.ceil(item.title.length * 0.4)) : 4);
const layoutRows = sections.map((s) => {
  const rows: Item[][] = [[]];
  let used = 0;
  for (const item of s.items) {
    const w = widthOf(item) + GAP;
    if (used + w > 56 && rows.at(-1)?.length) (rows.push([]), (used = 0));
    rows.at(-1)?.push(item);
    used += w;
  }
  return { heading: s.heading, rows };
});

const ROW_H = CH * 2 + 26;
const height = layoutRows.reduce((n, s) => n + CH * 1.2 + s.rows.length * ROW_H, CH);
const canvas = createCanvas(58 * CW, height);
const g = canvas.getContext("2d");
g.fillStyle = BG;
g.fillRect(0, 0, canvas.width, canvas.height);

let y = CH * 0.5;

for (const section of layoutRows) {
  g.fillStyle = "#e6e6ea";
  g.font = "bold 19px Menlo";
  g.textBaseline = "alphabetic";
  g.fillText(section.heading, CW, y + CH * 0.6);
  y += CH * 1.2;
  for (const row of section.rows) {
    let x = CW;
    for (const item of row) {
      g.fillStyle = "#8a8a92";
      g.font = "12px Menlo";
      g.textBaseline = "alphabetic";
      g.fillText(item.title, x, y - 6);
      if ("grid" in item) drawCells(g, item.grid, x, y);
      else {
        g.font = `${CH * 0.8}px "Apple Color Emoji"`;
        g.textBaseline = "middle";
        g.fillStyle = "#fff";
        g.fillText(item.emoji, x, y + CH / 2);
      }
      x += (widthOf(item) + GAP) * CW;
    }
    y += ROW_H;
  }
}

await Bun.write(OUT, canvas.toBuffer("image/png"));
console.log(`wrote ${OUT}`);
