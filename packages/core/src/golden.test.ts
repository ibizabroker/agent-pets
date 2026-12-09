import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { parsePetCommand } from './commands';
import { playGolden, type GoldenAdapter, type GoldenRecord } from './golden';
import { createPetRuntime } from './runtime';
import type { ArtManifest } from './types';

const FIXTURE = join(import.meta.dir, 'golden.fixture.txt');
const ART = join(import.meta.dir, '../../../harnesses/claude-code/art/art.json');

const adapter = async (): Promise<GoldenAdapter> => ({
  art: (await Bun.file(ART).json()) as ArtManifest,
  create: (io) => createPetRuntime(io, { forceImage: true }),
  run: async (runtime, text) => {
    const cmd = parsePetCommand(text);
    return 'error' in cmd ? { kind: 'log', lines: [cmd.error] } : runtime.command(cmd);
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

  test('the session covers walking both ways, sitting, sleeping, playing and the ball', async () => {
    const record: GoldenRecord = await Bun.file(FIXTURE).json();
    const keys = record.samples.flatMap((s) => s.frameKeys.flatMap((k) => k.split('|')));
    for (const part of ['walk-left', 'walk-right', 'sit-', 'sleep-', 'play-', 'ball']) {
      expect(keys.some((k) => k.includes(part))).toBe(true);
    }
    expect(Object.keys(record.art)).toHaveLength(268);
  });
});
