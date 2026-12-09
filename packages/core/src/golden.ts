import {
  helpOf,
  subcommandsOf,
  usageOf,
  CLAUDE_CODE_SURFACE,
  type CommandSurface,
} from './commands';
import { blockCells, frameKey, stripCells } from './drawing';
import { cellFrameOf, composeCells, rasterWords, type Cell } from './cells';
import type { Reply } from './roster';
import { PET_DESCRIPTION, runPet, SURFACE, usageHint } from './pet';
import { TICK_MS, type PetRuntime, type RuntimeIO } from './runtime';
import { fakeIO, seeded } from './testkit';
import { framePath, PET_KINDS, POSES, type ArtManifest } from './types';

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

export type GoldenSegment = {
  readonly after: string;
  readonly ticks: number;
  readonly hash: string;
};

export type GoldenPrelude = {
  readonly hidden: boolean;
  readonly firstRoster: string;
  readonly replies: readonly GoldenReply[];
  readonly samples: readonly GoldenSample[];
  readonly segments: readonly GoldenSegment[];
  readonly seen: readonly string[];
};

export type GoldenRecord = {
  readonly firstRoster: string;
  readonly replies: readonly GoldenReply[];
  readonly samples: readonly GoldenSample[];
  readonly segments: readonly GoldenSegment[];
  readonly seen: readonly string[];
  readonly randomKinds: readonly string[];
  readonly preloaded: readonly GoldenPrelude[];
  readonly surfaces: GoldenSurfaces;
  readonly art: Readonly<Record<string, string>>;
};

export type GoldenSurfaces = {
  readonly claudeCode: SurfaceText;
  readonly shared: SurfaceText & {
    readonly description: string;
    readonly hints: Readonly<Record<string, string | null>>;
    readonly replies: readonly (readonly [string, string, readonly string[]])[];
  };
};

type SurfaceText = {
  readonly usage: string;
  readonly help: readonly string[];
  readonly subcommands: string;
};

export type GoldenAdapter = {
  readonly art: ArtManifest;
  create(io: RuntimeIO, surface: CommandSurface): PetRuntime;
  run(runtime: PetRuntime, text: string): Promise<Reply>;
};

const FNV_BASIS = 0x811c9dc5;

const fold = (h: number, words: Iterable<number>): number => {
  let next = h;
  for (const w of words) {
    next = Math.imul(next ^ w, 0x01000193) >>> 0;
  }
  return next;
};

const hex = (h: number): string => h.toString(16).padStart(8, '0');

const fnv = (words: Uint32Array): string => hex(fold(FNV_BASIS, words));

const codes = (text: string): number[] => Array.from(text, (ch) => ch.codePointAt(0) as number);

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

const HAND_WRITTEN = JSON.stringify({
  version: 1,
  hidden: 'yes',
  pets: [
    { id: 'h1', kind: 'mochi', name: 'Mochi' },
    'junk',
    null,
    { id: 'h2', kind: 'dragon', name: 'Smaug' },
    { id: 'h3', kind: 'crab', name: 'MOCHI' },
    { id: 'h4', kind: 'crab', name: 'ThisNameIsFarTooLong' },
    { id: 'h1', kind: 'dog', name: 'Twin' },
    { id: 'h5', kind: 'crab', name: '' },
    { id: 'h6', kind: 'duck', name: 'Sir Quack' },
    { id: 'h7', kind: 'dog', name: 'Rex' },
    { id: 'h8', kind: 'crab', name: 'Pip' },
  ],
});

const preloadedRoster = (hidden: boolean): string =>
  JSON.stringify({
    version: 1,
    hidden,
    pets: [
      { id: 'mochi', kind: 'cat', name: 'Mochi' },
      { id: 'noodle', kind: 'dog', name: 'Noodle' },
      { id: 'squeaky', kind: 'duck', name: 'Squeaky' },
    ],
  });

const openSession = (adapter: GoldenAdapter, seed: number, surface: CommandSurface) => {
  const { io, contents, advance } = fakeIO({}, seeded(seed));
  const runtime = adapter.create(io, surface);
  const replies: GoldenReply[] = [];
  const samples: GoldenSample[] = [];
  const segments: GoldenSegment[] = [];
  const seen = new Set<string>();
  const startMs = io.now();
  const at = () => io.now() - startMs;
  const roster = () => contents.get(io.rosterPath) ?? '';
  const state = { columns: 80, stride: BUSY_STRIDE, after: 'start' };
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
      strip: textOf(stripCells(adapter.art, drawing, state.columns)).split('/'),
    });
  };

  const observe = (hash: number): number => {
    const drawing = runtime.plan(adapter.art);
    let next = fold(hash, codes(drawing.layoutSig));
    for (const group of drawing.groups) {
      next = fold(next, codes(frameKey(group)));
      next = fold(next, new Uint32Array(blockCells(adapter.art, group, drawing.placements).buffer));
      for (const item of group.items) {
        const pet = drawing.placements.get(item.id);
        seen.add(pet ? `${pet.kind}-${pet.pose}-${pet.facing}` : 'ball');
      }
    }
    return fold(next, codes(textOf(stripCells(adapter.art, drawing, state.columns))));
  };

  const wait = async (ms: number) => {
    let hash = FNV_BASIS;
    let count = 0;
    for (let spent = 0; spent < ms; spent += TICK_MS) {
      advance(TICK_MS);
      await runtime.tick();
      hash = observe(hash);
      count++;
      if (++ticks % state.stride === 0) {
        sample();
      }
    }
    segments.push({ after: state.after, ticks: count, hash: hex(hash) });
  };

  const say = async (text: string) => {
    const reply = await adapter.run(runtime, text);
    replies.push({ at: at(), said: text, kind: reply.kind, lines: reply.lines, roster: roster() });
    state.after = text;
    await wait(500);
  };

  const removeAll = async () => {
    for (const name of runtime.names()) {
      await say(`remove ${name}`);
    }
  };

  return {
    io,
    runtime,
    replies,
    samples,
    segments,
    seen,
    state,
    roster,
    sample,
    wait,
    say,
    removeAll,
  };
};

const playPreloaded = async (adapter: GoldenAdapter, hidden: boolean): Promise<GoldenPrelude> => {
  const s = openSession(adapter, 13, CLAUDE_CODE_SURFACE);
  await s.io.writeText(s.io.rosterPath, preloadedRoster(hidden));
  await s.runtime.start();
  const firstRoster = s.roster();
  s.sample();
  await s.wait(3_000);
  await s.say('list');
  await s.say('add cat Extra');
  await s.say('show');
  await s.say('remove Noodle');
  await s.say('add duck Bubbles');
  await s.wait(3_000);
  await s.say('hide');
  await s.say('show');
  await s.wait(3_000);
  return {
    hidden,
    firstRoster,
    replies: s.replies,
    samples: s.samples,
    segments: s.segments,
    seen: [...s.seen].sort(),
  };
};

export const playGolden = async (adapter: GoldenAdapter): Promise<GoldenRecord> => {
  const { io, runtime, replies, samples, segments, seen, state, roster, wait, say, removeAll } =
    openSession(adapter, 7, CLAUDE_CODE_SURFACE);
  const randomKinds = new Set<string>();

  const rosterKinds = (): string[] =>
    (JSON.parse(roster()) as { pets: { kind: string }[] }).pets.map((p) => p.kind);

  await runtime.start();
  const firstRoster = roster();
  await wait(5_000);
  await say('list');
  await say('help');
  await say('force-image on');
  await say('force-image off');
  await say('force-image maybe');
  for (let round = 0; round < 20 && randomKinds.size < PET_KINDS.length; round++) {
    await removeAll();
    for (let i = 0; i < 4; i++) {
      await say('add');
    }
    rosterKinds().forEach((kind) => randomKinds.add(kind));
  }
  await say('list');
  await wait(5_000);
  await removeAll();
  state.after = 'hand-written roster';
  await io.writeText(io.rosterPath, HAND_WRITTEN);
  await wait(3_000);
  await say('list');
  await wait(5_000);
  state.after = 'unreadable roster';
  await io.writeText(io.rosterPath, 'not json');
  await wait(3_000);
  await say('list');
  await removeAll();
  const afternoon = async () => {
    await wait(30_000);
    await say('ball');
    await wait(10_000);
    await say('ball');
    await wait(4_000);
    await say('hide');
    await say('list');
    await wait(2_000);
    await say('show');
    state.columns = 40;
    runtime.resize(state.columns);
    await wait(10_000);
    state.columns = 120;
    runtime.resize(state.columns);
    await wait(10_000);
    state.columns = 80;
    runtime.resize(state.columns);
    runtime.working(true);
    await wait(20_000);
    await say('ball');
    await wait(10_000);
    runtime.working(false);
    state.stride = IDLE_STRIDE;
    await wait(4 * 60_000);
    await say('list');
    await wait(60_000);
    runtime.activity();
    state.stride = BUSY_STRIDE;
    await wait(20_000);
  };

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
  await afternoon();
  await removeAll();
  await say('add duck Quackers');
  await say('add cat Pip');
  await say('add dog Rex');
  await afternoon();

  return {
    firstRoster,
    replies,
    samples,
    segments,
    seen: [...seen].sort(),
    randomKinds: [...randomKinds].sort(),
    preloaded: [await playPreloaded(adapter, false), await playPreloaded(adapter, true)],
    surfaces: await playSurfaces(adapter),
    art: recordArt(adapter.art),
  };
};

const surfaceText = (surface: CommandSurface): SurfaceText => ({
  usage: usageOf(surface),
  help: helpOf(surface),
  subcommands: JSON.stringify(subcommandsOf(surface)),
});

const SHARED_INPUTS = [
  '',
  'help',
  'help me',
  'force-image on',
  'force-image off',
  'fly',
  'add dragon',
  'add cat Mo',
  'add cat Mo',
  'add cat ThisNameIsFarTooLong',
  'rename Mo',
  'rename Mo Momo',
  'remove Nobody',
  'list',
  'ball',
  'hide',
  'list',
  'show',
];

const SHARED_HINTS = [
  '/pet add ',
  '/pet add cat Bis',
  '/pet RENAME Bo',
  '/pet remove ',
  '/pet force-image ',
  '/pet list ',
  '/pet add',
  '/pet fly ',
];

const playSurfaces = async (adapter: GoldenAdapter): Promise<GoldenSurfaces> => {
  const { io } = fakeIO({}, seeded(11));
  const runtime = adapter.create(io, SURFACE);
  await runtime.start();
  const replies: [string, string, readonly string[]][] = [];
  for (const input of SHARED_INPUTS) {
    const reply = await runPet(runtime, input);
    replies.push([input, reply.kind, reply.lines]);
  }
  return {
    claudeCode: surfaceText(CLAUDE_CODE_SURFACE),
    shared: {
      ...surfaceText(SURFACE),
      description: PET_DESCRIPTION,
      hints: Object.fromEntries(SHARED_HINTS.map((text) => [text, usageHint(text) ?? null])),
      replies,
    },
  };
};
