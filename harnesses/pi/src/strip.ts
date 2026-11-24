import {
  runsOf,
  stripCells,
  STRIP_ROWS,
  TICK_MS,
  type ArtManifest,
  type Cell,
  type Group,
  type PetRuntime,
} from '@agent-pets/core';
import { FooterComponent, type ExtensionContext } from '@earendil-works/pi-coding-agent';
import type { TUI } from '@earendil-works/pi-tui';
import { deletePicture, drawPicture } from './kitty';
import type { PictureBank } from './pictures';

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

const PICTURE_ID = 0x50455400;

const skip = (columns: number) => `\x1b[${columns}C`;

export const pictureLine = (groups: readonly Group[], pictures: PictureBank): string => {
  let column = 0;
  return groups
    .map((group, slot) => {
      const id = PICTURE_ID + slot;
      const gap = ' '.repeat(group.column - column);
      column = group.column + group.columns;
      return (
        gap +
        (slot === 0 ? '' : deletePicture(id)) +
        drawPicture(pictures.of(group), { id, columns: group.columns, rows: STRIP_ROWS }) +
        skip(group.columns)
      );
    })
    .join('');
};

type Host = Pick<TUI, 'hasOverlay' | 'requestRender'> & {
  terminal: Pick<TUI['terminal'], 'write'>;
};

type Node = { children?: readonly unknown[] };

const builtinFooter = (node: unknown): FooterComponent | undefined => {
  if (node instanceof FooterComponent) {
    return node;
  }
  for (const child of (node as Node).children ?? []) {
    const found = builtinFooter(child);
    if (found) {
      return found;
    }
  }
  return undefined;
};

export const mountStrip = (
  ui: Pick<ExtensionContext['ui'], 'setWidget' | 'setFooter'>,
  runtime: PetRuntime,
  art: ArtManifest,
  pictures?: PictureBank,
): (() => void) => {
  let tui: Host | undefined;
  let drawn = 0;
  const keepPictures = (count: number) => {
    let stale = '';
    for (let slot = count; slot < drawn; slot++) {
      stale += deletePicture(PICTURE_ID + slot);
    }
    if (stale) {
      tui?.terminal.write(stale);
    }
    drawn = count;
  };
  const strip = (host: Host) => {
    tui = host;
    return {
      render: (width: number): string[] => {
        runtime.resize(width);
        const drawing = runtime.plan(art);
        const { groups } = drawing;
        if (!pictures || groups.length === 0 || host.hasOverlay()) {
          keepPictures(0);
          return groups.length === 0 ? [] : stripCells(art, drawing, width).map(ansiRow);
        }
        keepPictures(groups.length);
        return [pictureLine(groups, pictures), ''];
      },
      invalidate: () => {},
      dispose: () => {
        keepPictures(0);
        tui = undefined;
      },
    };
  };
  let found: FooterComponent | undefined;
  const mountWidget = () =>
    ui.setWidget(
      WIDGET_KEY,
      (host: Host) => {
        found = builtinFooter(host);
        return strip(host);
      },
      { placement: 'belowEditor' },
    );
  mountWidget();
  const footer = found;
  let underFooter = false;
  if (footer) {
    ui.setWidget(WIDGET_KEY, undefined);
    ui.setFooter((host) => {
      underFooter = true;
      const pets = strip(host);
      return {
        ...pets,
        render: (width) => [...footer.render(width), ...pets.render(width)],
      };
    });
    if (!underFooter) {
      mountWidget();
    }
  }
  const timer = setInterval(() => {
    runtime.tick().catch(() => {});
    tui?.requestRender();
  }, TICK_MS);
  return () => {
    clearInterval(timer);
    if (underFooter) {
      ui.setFooter(undefined);
    } else {
      ui.setWidget(WIDGET_KEY, undefined);
    }
  };
};
