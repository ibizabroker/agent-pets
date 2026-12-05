import type { Catalog, Kind } from './catalog';
import { mountBar } from './bar';
import { renderChips, revealSelected } from './chips';
import {
  arrange,
  countLabel,
  kindFacets,
  queryFromParams,
  queryToParams,
  type Query,
  type Results,
} from './query';
import { mountSearch } from './search';

export type Phone = {
  readonly matches: boolean;
  readonly addEventListener: (type: 'change', listener: () => void) => void;
};

export const PHONE_QUERY = '(max-width: 640px)';

export type ControlRegions = {
  readonly search: HTMLElement;
  readonly chips: HTMLElement;
  readonly results: HTMLElement;
};

type Navigation = 'push' | 'replace' | 'none';

const isTyping = (target: EventTarget | null): boolean => {
  const node = target as HTMLElement | null;
  return (
    node !== null &&
    (node.isContentEditable === true || ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName))
  );
};

const shown = (results: Results): number =>
  results.layout === 'flat'
    ? results.pets.length
    : results.groups.reduce((sum, group) => sum + group.total, 0);

export type Controls = {
  readonly go: (change: (query: Query) => Query, how: 'push' | 'replace') => void;
  readonly clear: () => void;
};

export const mountControls = (
  regions: ControlRegions,
  catalog: Catalog,
  initial: Query,
  onChange: (query: Query, results: Results, controls: Controls) => void,
  phone?: Phone,
): void => {
  const win = regions.search.ownerDocument.defaultView!;
  const narrow = phone ?? win.matchMedia(PHONE_QUERY);
  let query = initial;
  let expanded = false;

  const navigate = (how: Navigation) => {
    if (how === 'none') {
      return;
    }
    const params = queryToParams(query).toString();
    const { pathname, search, hash } = win.location;
    const url = `${pathname}${params === '' ? '' : `?${params}`}${hash}`;
    if (url !== `${pathname}${search}${hash}`) {
      win.history[how === 'push' ? 'pushState' : 'replaceState'](null, '', url);
    }
  };

  const bar = mountBar(
    regions.results,
    (sort) => update({ ...query, sort }, 'push'),
    () => clear(),
  );
  const search = mountSearch(regions.search, initial.q, (q) =>
    update({ ...query, q, pet: null }, query.pet === null ? 'replace' : 'push'),
  );

  const clear = () => {
    update({ ...query, q: '', kinds: new Set() }, 'push');
    search.focus();
  };

  const controls: Controls = { go: (change, how) => update(change(query), how), clear };

  const toggle = (kind: Kind) => {
    const kinds = new Set(query.kinds);
    if (!kinds.delete(kind)) {
      kinds.add(kind);
    }
    update({ ...query, kinds }, 'push');
  };

  const render = () => {
    const results = arrange(catalog.pets, query);
    const kept = renderChips(
      regions.chips,
      {
        facets: kindFacets(catalog.pets, query),
        selected: query.kinds,
        expanded,
        compact: narrow.matches,
      },
      toggle,
      () => {
        expanded = !expanded;
        render();
      },
    );
    if (!kept) {
      search.focus();
    }
    bar.render({
      label: countLabel(shown(results), catalog.pets.length),
      sort: query.sort,
      filtered: query.q.trim() !== '' || query.kinds.size > 0,
    });
    onChange(query, results, controls);
  };

  const update = (next: Query, how: Navigation) => {
    query = next;
    navigate(how);
    search.set(query.q);
    render();
  };

  win.addEventListener('popstate', () => {
    update(queryFromParams(new URLSearchParams(win.location.search), catalog), 'none');
    revealSelected(regions.chips);
  });
  narrow.addEventListener('change', render);
  win.document.addEventListener('keydown', (event) => {
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (!isTyping(event.target)) {
        event.preventDefault();
        search.focus();
      }
    }
  });

  render();
  revealSelected(regions.chips);
};
