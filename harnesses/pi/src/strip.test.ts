import { describe, expect, test } from 'bun:test';
import { createPetRuntime, runPet, TICK_MS, type Cell, type PetRuntime } from '@agent-pets/core';
import { fakeIO } from '../../../packages/core/src/testkit';
import { FooterComponent } from '@earendil-works/pi-coding-agent';
import { visibleWidth, type Component } from '@earendil-works/pi-tui';
import { ART_DIR } from './art';
import { pictureBank } from './pictures';
import { SURFACE } from './surface';
import { ansiRow, mountStrip, WIDGET_KEY } from './strip';

const cell = (ch: string, fg: string | null, bg: string | null): Cell => ({
  ch,
  fg,
  bg,
});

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

const populated = async (...adds: string[]) => {
  const { io, advance } = fakeIO();
  const runtime = createPetRuntime(io, SURFACE);
  await runtime.start();
  for (const add of ['cat Mochi', ...adds]) {
    await runPet(runtime, `add ${add}`);
  }
  for (let i = 0; i < 40; i++) {
    advance(TICK_MS);
    await runtime.tick();
  }
  return runtime;
};

type Strip = Component & { dispose(): void };

const FOOTER = ['~/project', '0.0%/0 (auto)'];

const mounted = (runtime: PetRuntime, pictures = false, footer = false, setFooterWorks = true) => {
  const calls: unknown[][] = [];
  const screen = { overlay: false, written: '' };
  const builtin = Object.assign(Object.create(FooterComponent.prototype), {
    render: () => FOOTER,
  });
  const host = {
    hasOverlay: () => screen.overlay,
    requestRender: () => {},
    terminal: { write: (data: string) => void (screen.written += data) },
    children: footer ? [{ children: [builtin] }] : [],
  };
  let widget: Strip | undefined;
  const mount = (factory: unknown) => {
    widget?.dispose();
    widget =
      typeof factory === 'function' ? (factory as (tui: typeof host) => Strip)(host) : undefined;
  };
  const ui = {
    setWidget: (...args: unknown[]) => {
      calls.push(['setWidget', ...args]);
      mount(args[1]);
    },
    setFooter: (factory: unknown) => {
      calls.push(['setFooter', factory]);
      if (setFooterWorks) {
        mount(factory);
      }
    },
  };
  const stop = mountStrip(
    ui as never,
    runtime,
    pictures ? pictureBank(ART_DIR, () => null) : undefined,
  );
  return { calls, screen, widget: widget!, stop };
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
    const { groups } = runtime.plan();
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
    const drawn = runtime.plan().groups.length;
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
    expect(controlsOf(screen.written)).toHaveLength(runtime.plan().groups.length);
  });

  test('unmounting deletes the pictures', async () => {
    const runtime = await populated();
    const { widget, screen } = mounted(runtime, true);
    widget.render(80);
    widget.dispose();
    expect(controlsOf(screen.written)).toHaveLength(runtime.plan().groups.length);
  });
});

describe('mountStrip', () => {
  test("draws the strip under Pi's own footer, and gives the footer back when stopped", async () => {
    const { calls, widget, stop } = mounted(await populated(), false, true);
    const lines = widget.render(40);
    expect(lines.slice(0, 2)).toEqual(FOOTER);
    expect(lines.slice(2).map(visibleWidth)).toEqual([40, 40]);
    stop();
    expect(calls.at(-1)).toEqual(['setFooter', undefined]);
  });

  test('a hidden roster leaves only the footer', async () => {
    const runtime = await populated();
    const { widget } = mounted(runtime, false, true);
    await runPet(runtime, 'hide');
    expect(widget.render(40)).toEqual(FOOTER);
  });

  test('a host whose setFooter does nothing, like oh-my-pi, keeps the strip below the editor', async () => {
    const { calls, widget, stop } = mounted(await populated(), false, true, false);
    expect(widget.render(40).map(visibleWidth)).toEqual([40, 40]);
    expect(calls.at(-1)?.[3]).toEqual({ placement: 'belowEditor' });
    stop();
    expect(calls.at(-1)).toEqual(['setWidget', WIDGET_KEY, undefined]);
  });

  test('without a built-in footer to sit under, mounts a widget below the editor', async () => {
    const { calls, stop } = mounted(await populated());
    expect(calls).toHaveLength(1);
    expect(calls[0]?.slice(1, 2)).toEqual([WIDGET_KEY]);
    expect(calls[0]?.[3]).toEqual({ placement: 'belowEditor' });
    stop();
    expect(calls[1]).toEqual(['setWidget', WIDGET_KEY, undefined]);
  });
});
