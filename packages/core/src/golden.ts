import { blockCells, frameKey, stripCells } from './drawing';
import { cellFrameOf, composeCells, rasterWords, type Cell } from './cells';
import type { Reply } from './roster';
import { TICK_MS, type PetRuntime, type RuntimeIO } from './runtime';
import { fakeIO, seeded } from './testkit';
import { framePath, PET_KINDS, POSES, type ArtManifest } from './types';

const ROSTER_PATH = '/home/.agent-pets/pets.json';
const IDLE_STRIDE = 80;
const BUSY_STRIDE = 8;

export type GoldenSample = {
  readonly at: number;
  readonly layoutSig: string;
  readonly frameKeys: readonly string[];
  readonly blocks: readonly string[];
  readonly strip: readonly string[];
};

export type GoldenReply = {
  readonly at: number;
  readonly said: string;
  readonly kind: string;
  readonly lines: readonly string[];
  readonly roster: string;
};

export type GoldenRecord = {
  readonly firstRoster: string;
  readonly replies: readonly GoldenReply[];
  readonly samples: readonly GoldenSample[];
  readonly art: Readonly<Record<string, string>>;
};

export type GoldenAdapter = {
  readonly art: ArtManifest;
  create(io: RuntimeIO): PetRuntime;
  run(runtime: PetRuntime, text: string): Promise<Reply>;
};

const fnv = (words: Uint32Array): string => {
  let h = 0x811c9dc5;
  for (const w of words) {
    h = Math.imul(h ^ w, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
};

const textOf = (grid: readonly (readonly Cell[])[]): string =>
  `${grid
    .map((row) =>
      row
        .map((c) => c.ch)
        .join('')
        .trimEnd(),
    )
    .join('/')}#${fnv(rasterWords(grid))}`;

export const recordArt = (art: ArtManifest): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const kind of PET_KINDS) {
    const { box, poses } = art.pets[kind];
    for (const pose of POSES) {
      const { count } = poses[pose];
      for (const facing of ['left', 'right'] as const) {
        for (let frame = 0; frame < count; frame++) {
          const cells = cellFrameOf(kind, pose, frame, count, facing);
          out[framePath(kind, pose, facing, frame)] = textOf(
            composeCells(box.columns, box.rows, 0, [{ column: 0, top: 0, frame: cells }]),
          );
        }
      }
    }
  }
  return out;
};

export const playGolden = async (adapter: GoldenAdapter): Promise<GoldenRecord> => {
  const { io, contents, advance } = fakeIO({}, seeded(7));
  const runtime = adapter.create(io);
  const replies: GoldenReply[] = [];
  const samples: GoldenSample[] = [];
  const startMs = io.now();
  const at = () => io.now() - startMs;
  const roster = () => contents.get(ROSTER_PATH) ?? '';
  let columns = 80;
  let stride = BUSY_STRIDE;
  let ticks = 0;

  const sample = () => {
    const drawing = runtime.plan(adapter.art);
    samples.push({
      at: at(),
      layoutSig: drawing.layoutSig,
      frameKeys: drawing.groups.map(frameKey),
      blocks: drawing.groups.map((g) =>
        fnv(new Uint32Array(blockCells(adapter.art, g, drawing.placements).buffer)),
      ),
      strip: textOf(stripCells(adapter.art, drawing, columns)).split('/'),
    });
  };

  const wait = async (ms: number) => {
    for (let spent = 0; spent < ms; spent += TICK_MS) {
      advance(TICK_MS);
      await runtime.tick();
      if (++ticks % stride === 0) {
        sample();
      }
    }
  };

  const say = async (text: string) => {
    const reply = await adapter.run(runtime, text);
    replies.push({ at: at(), said: text, kind: reply.kind, lines: reply.lines, roster: roster() });
    await wait(500);
  };

  await runtime.start();
  const firstRoster = roster();
  await wait(5_000);
  await say('list');
  await say('help');
  for (let i = 0; i < 4; i++) {
    await say('add');
  }
  await say('list');
  await wait(15_000);
  for (const name of runtime.names()) {
    await say(`remove ${name}`);
  }
  await say('list');
  await say('add cat Mo');
  await say('add duck Sir Quack');
  await say('add crab');
  await say('add dog Rex');
  await say('add fish');
  await say('fly');
  await say('remove Nobody');
  await say('rename Mo Momo');
  await say('rename Momo Sir Quack');
  await say('rename Nobody Fido');
  await say('remove Sir Quack');
  await say('add dog Rex');
  await say('list');
  await wait(30_000);
  await say('ball');
  await wait(10_000);
  await say('ball');
  await wait(4_000);
  await say('hide');
  await say('list');
  await wait(2_000);
  await say('show');
  columns = 40;
  runtime.resize(columns);
  await wait(10_000);
  columns = 120;
  runtime.resize(columns);
  await wait(10_000);
  columns = 80;
  runtime.resize(columns);
  runtime.working(true);
  await wait(20_000);
  await say('ball');
  await wait(10_000);
  runtime.working(false);
  stride = IDLE_STRIDE;
  await wait(4 * 60_000);
  await say('list');
  await wait(60_000);
  runtime.activity();
  stride = BUSY_STRIDE;
  await wait(20_000);

  return { firstRoster, replies, samples, art: recordArt(adapter.art) };
};
