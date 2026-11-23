import {
  runsOf,
  stripCells,
  TICK_MS,
  type ArtManifest,
  type Cell,
  type PetRuntime,
} from '@agent-pets/core';
import type { ExtensionContext } from '@earendil-works/pi-coding-agent';
import type { TUI } from '@earendil-works/pi-tui';

export const WIDGET_KEY = 'agent-pets';

const RESET = '\x1b[0m';

const channels = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(';');

export const ansiRow = (row: readonly Cell[]): string =>
  runsOf(row)
    .map(({ text, fg, bg }) => {
      const codes = [fg && `38;2;${channels(fg)}`, bg && `48;2;${channels(bg)}`].filter(Boolean);
      return codes.length === 0 ? text : `\x1b[${codes.join(';')}m${text}${RESET}`;
    })
    .join('');

export const stripLines = (runtime: PetRuntime, art: ArtManifest, width: number): string[] => {
  runtime.resize(width);
  const drawing = runtime.plan(art);
  return drawing.groups.length === 0 ? [] : stripCells(art, drawing, width).map(ansiRow);
};

export const mountStrip = (
  ui: Pick<ExtensionContext['ui'], 'setWidget'>,
  runtime: PetRuntime,
  art: ArtManifest,
): (() => void) => {
  let tui: TUI | undefined;
  ui.setWidget(
    WIDGET_KEY,
    (host) => {
      tui = host;
      return {
        render: (width) => stripLines(runtime, art, width),
        invalidate: () => {},
        dispose: () => {
          tui = undefined;
        },
      };
    },
    { placement: 'belowEditor' },
  );
  const timer = setInterval(() => {
    runtime.tick().catch(() => {});
    tui?.requestRender();
  }, TICK_MS);
  return () => {
    clearInterval(timer);
    ui.setWidget(WIDGET_KEY, undefined);
  };
};
