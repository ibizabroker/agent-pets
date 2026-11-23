import { describe, expect, test } from 'bun:test';
import { createPetRuntime, runPet, SURFACE, TICK_MS, type Cell } from '@agent-pets/core';
import { fakeIO, testArt } from '../../../packages/core/src/testkit';
import { visibleWidth } from '@earendil-works/pi-tui';
import { ansiRow, mountStrip, stripLines, WIDGET_KEY } from './strip';

const cell = (ch: string, fg: string | null, bg: string | null): Cell => ({ ch, fg, bg });

describe('ansiRow', () => {
  test('colours a run with truecolor foreground and background, then resets', () => {
    expect(ansiRow([cell('x', '#ff0080', '#000102')])).toBe(
      '\x1b[38;2;255;0;128;48;2;0;1;2mx\x1b[0m',
    );
  });

  test('a cell with no colours is plain text so the terminal shows through', () => {
    expect(ansiRow([cell(' ', null, null), cell(' ', null, null)])).toBe('  ');
  });

  test('a null background leaves only the foreground code', () => {
    expect(ansiRow([cell('●', '#ff5d73', null)])).toBe('\x1b[38;2;255;93;115m●\x1b[0m');
  });
});

const populated = async () => {
  const { io, advance } = fakeIO();
  const runtime = createPetRuntime(io, SURFACE);
  await runtime.start();
  await runPet(runtime, 'spawn cat Mochi');
  for (let i = 0; i < 40; i++) {
    advance(TICK_MS);
    await runtime.tick();
  }
  return runtime;
};

describe('stripLines', () => {
  test('an empty roster draws no rows so the editor gets its space back', async () => {
    const runtime = await populated();
    await runPet(runtime, 'hide');
    expect(stripLines(runtime, testArt, 40)).toEqual([]);
  });

  test('every row is exactly the terminal width, at any width', async () => {
    const runtime = await populated();
    for (const width of [40, 97, 200]) {
      const lines = stripLines(runtime, testArt, width);
      expect(lines).toHaveLength(2);
      expect(lines.map(visibleWidth)).toEqual([width, width]);
    }
  });
});

describe('mountStrip', () => {
  test('mounts a widget below the editor and removes it when stopped', async () => {
    const calls: unknown[][] = [];
    const ui = { setWidget: (...args: unknown[]) => void calls.push(args) };
    const stop = mountStrip(ui as never, await populated(), testArt);
    expect(calls[0]?.[0]).toBe(WIDGET_KEY);
    expect(calls[0]?.[2]).toEqual({ placement: 'belowEditor' });
    stop();
    expect(calls[1]).toEqual([WIDGET_KEY, undefined]);
  });
});
