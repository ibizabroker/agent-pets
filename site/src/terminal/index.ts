import { chromeFor } from '../harness/chrome';
import type { Site } from '../shared/site';

export type TerminalRegions = {
  readonly screen: HTMLElement;
  readonly drawModeToggle: HTMLElement;
  readonly chips: HTMLElement;
  readonly blocksNote: HTMLElement;
};

export const mountTerminal = (regions: TerminalRegions, site: Site): void => {
  const render = () => {
    const { harness, drawMode } = site.state();
    chromeFor(harness).mount(regions.screen);
    regions.blocksNote.hidden = drawMode !== 'blocks';
  };
  render();
  site.subscribe((event) => {
    if (event.type === 'state') {
      render();
    }
  });
};
