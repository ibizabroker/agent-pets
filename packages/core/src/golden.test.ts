import { describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CLAUDE_CODE_SURFACE, parsePetCommand, usageOf } from './commands';
import { playGolden, type GoldenAdapter, type GoldenRecord } from './golden';
import { createPetRuntime } from './runtime';
import { PET_KINDS, POSES, type ArtManifest } from './types';

const FIXTURE = join(import.meta.dir, 'golden.fixture.txt');
const ART = join(import.meta.dir, '../../../harnesses/claude-code/art/art.json');

const adapter = async (): Promise<GoldenAdapter> => ({
  art: (await Bun.file(ART).json()) as ArtManifest,
  create: (io, surface) => createPetRuntime(io, surface),
  run: async (runtime, text) => {
    const cmd = parsePetCommand(text);
    if ('error' in cmd) {
      return { kind: 'log', lines: [cmd.error] };
    }
    const reply = await runtime.command(cmd);
    if (cmd.type !== 'add' || reply.kind !== 'log' || !reply.lines[0]?.startsWith('Pick a kind')) {
      return reply;
    }
    const usage = usageOf(CLAUDE_CODE_SURFACE).split('\n');
    expect(reply.lines.slice(1)).toEqual(usage);
    return { kind: 'log', lines: [reply.lines[0]] };
  },
});

describe('the golden starter session', () => {
  test('replays to the committed fixture exactly', async () => {
    const actual = `${JSON.stringify(await playGolden(await adapter()), null, 1)}\n`;
    if (process.env.UPDATE_GOLDEN === '1') {
      await Bun.write(FIXTURE, actual);
    }
    expect(actual).toBe(await Bun.file(FIXTURE).text());
  });

  test('every kind walks both ways, sits, sleeps and plays, and the ball flies', async () => {
    const record: GoldenRecord = await Bun.file(FIXTURE).json();
    const everyFrame = PET_KINDS.flatMap((kind) =>
      POSES.flatMap((pose) => (['left', 'right'] as const).map((f) => `${kind}-${pose}-${f}`)),
    );
    expect(record.seen).toEqual([...everyFrame, 'ball'].sort());
  });

  test('bare adds drew every kind', async () => {
    const record: GoldenRecord = await Bun.file(FIXTURE).json();
    expect(record.randomKinds).toEqual([...PET_KINDS].sort());
  });

  test('the recorded art is every frame file on disk', async () => {
    const record: GoldenRecord = await Bun.file(FIXTURE).json();
    const onDisk = PET_KINDS.flatMap((kind) =>
      readdirSync(join(ART, '..', kind))
        .filter((f) => f.endsWith('.png'))
        .map((f) => `${kind}/${f}`),
    );
    expect(Object.keys(record.art).sort()).toEqual(onDisk.sort());
  });

  test('every harness ships the same art manifest as Claude Code', async () => {
    const reference = await Bun.file(ART).text();
    for (const harness of ['opencode', 'kilo', 'pi']) {
      const path = join(import.meta.dir, `../../../harnesses/${harness}/art/art.json`);
      expect(await Bun.file(path).text()).toBe(reference);
    }
  });

  test('a pre-written roster loads on the first sync, hidden or not', async () => {
    const record: GoldenRecord = await Bun.file(FIXTURE).json();
    expect(record.preloaded.map((p) => p.hidden)).toEqual([false, true]);
    for (const prelude of record.preloaded) {
      expect(JSON.parse(prelude.firstRoster).pets.map((p: { name: string }) => p.name)).toEqual([
        'Mochi',
        'Noodle',
        'Squeaky',
      ]);
    }
  });
});
