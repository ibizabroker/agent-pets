import type { Reply } from '@agent-pets/core';
import type { HarnessId } from '../shared/site';

export type ChromeRegions = {
  readonly transcript: HTMLElement;
  readonly prompt: HTMLElement;
  readonly strip: HTMLElement;
};

export type TranscriptEntry =
  | { readonly kind: 'command'; readonly text: string }
  | { readonly kind: 'reply'; readonly reply: Reply };

export type HarnessChrome = {
  readonly mount: (screen: HTMLElement) => ChromeRegions;
  readonly renderEntry: (entry: TranscriptEntry) => HTMLElement;
};

const div = (className: string): HTMLElement => {
  const element = document.createElement('div');
  element.className = className;
  return element;
};

const plainChrome: HarnessChrome = {
  mount: (screen) => {
    const regions = {
      transcript: div('chrome-transcript'),
      prompt: div('chrome-prompt'),
      strip: div('chrome-strip'),
    };
    screen.replaceChildren(regions.transcript, regions.prompt, regions.strip);
    return regions;
  },
  renderEntry: (entry) => {
    const line = div(`chrome-entry chrome-entry-${entry.kind}`);
    line.textContent = entry.kind === 'command' ? `> ${entry.text}` : entry.reply.lines.join('\n');
    return line;
  },
};

export const chromeFor = (_harness: HarnessId): HarnessChrome => plainChrome;
