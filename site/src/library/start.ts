import { mountBrowse } from './browse';
import type { Catalog } from './catalog';
import type { ControlRegions } from './controls';
import type { Grid } from './grid';
import { showLoading } from './loading';
import { notice } from './notice';
import { queryFromParams } from './query';

export type PageRegions = ControlRegions & { readonly grid: HTMLElement };

export const startLibrary = async (
  regions: PageRegions,
  grid: Grid,
  read: () => Promise<Catalog | null>,
  retried = false,
): Promise<void> => {
  const doc = regions.grid.ownerDocument;
  showLoading(regions);
  const catalog = await read();
  if (catalog !== null) {
    const params = new URLSearchParams(doc.defaultView!.location.search);
    mountBrowse(regions, catalog, queryFromParams(params, catalog), grid);
    if (retried) {
      regions.search.querySelector('input')?.focus();
    }
    return;
  }
  regions.search.replaceChildren();
  regions.chips.replaceChildren();
  regions.results.replaceChildren();
  const failure = notice(doc, {
    title: 'The library didn’t load.',
    body: 'Check your connection and try again. The starter pets work without it.',
    actions: [{ label: 'Try again', run: () => void startLibrary(regions, grid, read, true) }],
  });
  regions.grid.replaceChildren(failure);
  if (retried) {
    failure.querySelector('button')?.focus();
  }
};
