import './terminal.css';
import { createPetRuntime, SITE_SURFACE, TICK_MS } from '@agent-pets/core';
import {
  chromeFor,
  type ChromeRegions,
  type HarnessChrome,
  type RenderMode,
  type TranscriptEntry,
} from '../harness/chrome';
import type { HarnessId, Site } from '../shared/site';
import { mountChips, mountDrawModeToggle } from './controls';
import { siteLibraryIO } from './libraryIO';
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

type Shown = { readonly entry: TranscriptEntry; readonly element: HTMLElement };
type Tab = { readonly prompt: ReturnType<typeof createPrompt>; readonly entries: Shown[] };

const MAX_ENTRIES = 60;
const NUDGE = 'Try "/pet ball"';

const cellSize = (element: HTMLElement): CellSize => {
  const style = getComputedStyle(element);
  return {
    width: parseFloat(style.getPropertyValue('--term-col')),
    height: parseFloat(style.getPropertyValue('--term-row')),
  };
};

export const mountTerminal = (regions: TerminalRegions, site: Site): void => {
  const library = siteLibraryIO({ base: import.meta.env.BASE_URL });
  const runtime = createPetRuntime(memoryIO({ library }), SITE_SURFACE);
  const session = createSession(runtime);
  const strip = createStrip(cellSize(regions.screen));
  const tabs = new Map<HarnessId, Tab>();
  let chrome: HarnessChrome;
  let mounted: ChromeRegions;
  let tab: Tab;

  const draw = () => {
    strip.draw(runtime.plan(), site.state().drawMode);
    const names = runtime.names();
    strip.element.setAttribute(
      'aria-label',
      names.length === 0 ? 'No pets on the strip' : `Pets: ${names.join(', ')}`,
    );
  };

  const show = (entry: TranscriptEntry, mode: RenderMode) => {
    const element = chrome.renderEntry(entry, mode);
    mounted.transcript.append(element);
    return { entry, element };
  };

  const createTab = (): Tab => {
    const entries: Shown[] = [];
    const prompt = createPrompt({
      bounds: regions.screen,
      choices: runtime.choices,
      warm: () => {
        runtime.choices('adopt');
      },
      submit: async (text) => {
        entries.push(...(await session.submit(text)).map((entry) => show(entry, 'live')));
        for (const { element } of entries.splice(0, Math.max(0, entries.length - MAX_ENTRIES))) {
          element.remove();
        }
        mounted.transcript.scrollTop = mounted.transcript.scrollHeight;
        draw();
      },
    });
    return { prompt, entries };
  };

  const mount = (harness: HarnessId) => {
    chrome = chromeFor(harness);
    mounted = chrome.mount(regions.screen);
    tab = tabs.get(harness) ?? createTab();
    tabs.set(harness, tab);
    mounted.transcript.setAttribute('aria-live', 'polite');
    mounted.prompt.append(tab.prompt.element);
    tab.prompt.placeholder(mounted.prompt.dataset['placeholder'] || NUDGE);
    mounted.strip.append(strip.element);
    tab.entries.splice(
      0,
      tab.entries.length,
      ...tab.entries.map(({ entry }) => show(entry, 'replay')),
    );
    mounted.transcript.scrollTop = mounted.transcript.scrollHeight;
    runtime.resize(strip.columns());
    draw();
  };

  mount(site.state().harness);
  library.onIndexed(() => tabs.forEach(({ prompt }) => prompt.refresh()));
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
      tab.prompt.type(event.command);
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
