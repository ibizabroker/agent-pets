import './terminal.css';
import { createPetRuntime, SURFACE, TICK_MS } from '@agent-pets/core';
import {
  chromeFor,
  type ChromeRegions,
  type HarnessChrome,
  type TranscriptEntry,
} from '../harness/chrome';
import { ART } from '../shared/art';
import type { HarnessId, Site } from '../shared/site';
import { mountChips, mountDrawModeToggle } from './controls';
import { memoryIO } from './memoryIO';
import { createPrompt } from './prompt';
import { createSession } from './session';
import type { CellSize } from './layout';
import { createStrip } from './strip';

export type TerminalRegions = {
  readonly screen: HTMLElement;
  readonly drawModeToggle: HTMLElement;
  readonly chips: HTMLElement;
  readonly blocksNote: HTMLElement;
};

const MAX_ENTRIES = 60;

const cellSize = (element: HTMLElement): CellSize => {
  const style = getComputedStyle(element);
  return {
    width: parseFloat(style.getPropertyValue('--term-col')),
    height: parseFloat(style.getPropertyValue('--term-row')),
  };
};

export const mountTerminal = (regions: TerminalRegions, site: Site): void => {
  const runtime = createPetRuntime(memoryIO(), SURFACE);
  const session = createSession(runtime);
  const strip = createStrip(cellSize(regions.screen));
  const entries: TranscriptEntry[] = [];
  let chrome: HarnessChrome;
  let mounted: ChromeRegions;

  const draw = () => {
    strip.draw(runtime.plan(ART), site.state().drawMode);
    const names = runtime.names();
    strip.element.setAttribute(
      'aria-label',
      names.length === 0 ? 'No pets on the strip' : `Pets: ${names.join(', ')}`,
    );
  };

  const showTranscript = () => {
    mounted.transcript.replaceChildren(...entries.map(chrome.renderEntry));
    mounted.transcript.scrollTop = mounted.transcript.scrollHeight;
  };

  const prompt = createPrompt({
    names: runtime.names,
    submit: async (text) => {
      entries.push(...(await session.submit(text)));
      entries.splice(0, Math.max(0, entries.length - MAX_ENTRIES));
      showTranscript();
      draw();
    },
  });

  const mount = (harness: HarnessId) => {
    chrome = chromeFor(harness);
    mounted = chrome.mount(regions.screen);
    mounted.transcript.setAttribute('aria-live', 'polite');
    mounted.prompt.append(prompt.element);
    mounted.strip.append(strip.element);
    showTranscript();
    runtime.resize(strip.columns());
    draw();
  };

  mount(site.state().harness);
  mountDrawModeToggle(regions.drawModeToggle, site);
  mountChips(regions.chips, site);
  regions.blocksNote.hidden = site.state().drawMode !== 'blocks';
  new ResizeObserver(() => runtime.resize(strip.columns())).observe(strip.element);
  void runtime.start().then(() => {
    draw();
    setInterval(() => {
      void runtime.tick().then(draw);
    }, TICK_MS);
  });

  const terminal =
    regions.screen.closest<HTMLElement>('[data-region="terminal"]') ?? regions.screen;
  site.subscribe((event) => {
    if (event.type === 'type-command') {
      prompt.type(event.command);
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      terminal.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
      return;
    }
    if (event.state.harness !== event.previous.harness) {
      mount(event.state.harness);
    }
    regions.blocksNote.hidden = event.state.drawMode !== 'blocks';
    draw();
  });
};
