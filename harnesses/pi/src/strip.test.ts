import { describe, expect, test } from 'bun:test';
import {
  createPetRuntime,
  runPet,
  SURFACE,
  TICK_MS,
  type Cell,
  type PetRuntime,
} from '@agent-pets/core';
import { fakeIO } from '../../../packages/core/src/testkit';
import { visibleWidth, type Component } from '@earendil-works/pi-tui';
import { ART, ART_DIR } from './art';
import { pictureBank } from './pictures';
import { ansiRow, mountStrip, WIDGET_KEY } from './strip';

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

const populated = async (...spawns: string[]) => {
  const { io, advance } = fakeIO();
  const runtime = createPetRuntime(io, SURFACE);
  await runtime.start();
  for (const spawn of ['cat Mochi', ...spawns]) {
    await runPet(runtime, `spawn ${spawn}`);
  }
  for (let i = 0; i < 40; i++) {
    advance(TICK_MS);
    await runtime.tick();
  }
  return runtime;
};

const mounted = (runtime: PetRuntime, pictures = false) => {
  const calls: unknown[][] = [];
  const screen = { overlay: false, written: '' };
  const host = {
    hasOverlay: () => screen.overlay,
    requestRender: () => {},
    terminal: { write: (data: string) => void (screen.written += data) },
  };
  const ui = { setWidget: (...args: unknown[]) => void calls.push(args) };
  const stop = mountStrip(ui as never, runtime, ART, pictures ? pictureBank(ART_DIR) : undefined);
  const widget = (calls[0]![1] as (tui: typeof host) => Component & { dispose(): void })(host);
  return { calls, screen, widget, stop };
};

const controlsOf = (line: string) =>
  line
    .split('\x1b_G')
    .slice(1)
    .map((sequence) => sequence.slice(0, sequence.indexOf(';')))
    .filter((controls) => !controls.startsWith('m='));

describe('block strip', () => {
  test('an empty roster draws no rows so the editor gets its space back', async () => {
    const runtime = await populated();
    await runPet(runtime, 'hide');
    expect(mounted(runtime).widget.render(40)).toEqual([]);
  });

  test('every row is exactly the terminal width, at any width', async () => {
    const { widget } = mounted(await populated());
    for (const width of [40, 97, 200]) {
      const lines = widget.render(width);
      expect(lines).toHaveLength(2);
      expect(lines.map(visibleWidth)).toEqual([width, width]);
    }
  });
});

describe('picture strip', () => {
  test('every picture sits on the first row at its group box, and the second row is empty', async () => {
    const runtime = await populated('duck Pip', 'crab Sandy');
    const { groups } = runtime.plan(ART);
    const [line, below, ...rest] = mounted(runtime, true).widget.render(120);
    expect([below, rest]).toEqual(['', []]);
    const draws = controlsOf(line ?? '').filter((controls) => controls.startsWith('a=T'));
    expect(draws.map((controls) => /C=1,c=(\d+),r=(\d+)/.exec(controls)?.slice(1))).toEqual(
      groups.map((group) => [`${group.columns}`, '2']),
    );
    const first = groups[0]!;
    expect(line?.startsWith(`${' '.repeat(first.column)}\x1b_Ga=T`)).toBe(true);
    expect(visibleWidth(line ?? '')).toBeLessThanOrEqual(120);
  });

  test('a frame that has not changed is the same line, so Pi writes nothing', async () => {
    const { widget } = mounted(await populated(), true);
    expect(widget.render(80)).toEqual(widget.render(80));
  });

  test('pictures that leave the strip are deleted from the terminal', async () => {
    const runtime = await populated('duck Pip', 'crab Sandy');
    const { widget, screen } = mounted(runtime, true);
    const drawn = runtime.plan(ART).groups.length;
    widget.render(120);
    expect(screen.written).toBe('');
    await runPet(runtime, 'hide');
    expect(widget.render(120)).toEqual([]);
    expect(controlsOf(screen.written)).toHaveLength(drawn);
    expect(controlsOf(screen.written).every((controls) => controls.startsWith('a=d,d=I'))).toBe(
      true,
    );
  });

  test('an open overlay gets block rows instead, with the pictures deleted', async () => {
    const runtime = await populated();
    const { widget, screen } = mounted(runtime, true);
    widget.render(80);
    screen.overlay = true;
    const lines = widget.render(80);
    expect(lines.map(visibleWidth)).toEqual([80, 80]);
    expect(lines.join('')).not.toContain('\x1b_G');
    expect(controlsOf(screen.written)).toHaveLength(runtime.plan(ART).groups.length);
  });

  test('unmounting deletes the pictures', async () => {
    const runtime = await populated();
    const { widget, screen } = mounted(runtime, true);
    widget.render(80);
    widget.dispose();
    expect(controlsOf(screen.written)).toHaveLength(runtime.plan(ART).groups.length);
  });
});

describe('mountStrip', () => {
  test('mounts a widget below the editor and removes it when stopped', async () => {
    const { calls, stop } = mounted(await populated());
    expect(calls[0]?.[0]).toBe(WIDGET_KEY);
    expect(calls[0]?.[2]).toEqual({ placement: 'belowEditor' });
    stop();
    expect(calls[1]).toEqual([WIDGET_KEY, undefined]);
  });
});
