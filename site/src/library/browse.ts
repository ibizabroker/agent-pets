import type { Catalog, LibraryPet } from './catalog';
import { mountControls, type Controls, type ControlRegions, type Phone } from './controls';
import type { Grid, GridBody } from './grid';
import { notice } from './notice';
import { filterPets, suggestQuery, vocabulary, type Query, type Results } from './query';

export const petsInOrder = (
  pets: readonly LibraryPet[],
  query: Query,
  results: Results,
): readonly LibraryPet[] => {
  if (results.layout === 'flat') {
    return results.pets;
  }
  const order = results.groups.map((group) => group.kind);
  return filterPets(pets, query).toSorted((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
};

const emptyNotice = (
  doc: Document,
  query: Query,
  suggestion: string | null,
  controls: Controls,
): HTMLElement => {
  const typed = query.q.trim();
  const actions = [{ label: 'Clear filters', run: controls.clear }];
  if (suggestion !== null) {
    actions.unshift({
      label: `Search for “${suggestion}” instead`,
      run: () => controls.go((current) => ({ ...current, q: suggestion }), 'push'),
    });
  }
  return notice(doc, {
    title: typed === '' ? 'No pets match those filters.' : `No pets match “${typed}”.`,
    body: 'Try a shorter name or a different kind.',
    actions,
  });
};

export const mountBrowse = (
  regions: ControlRegions,
  catalog: Catalog,
  initial: Query,
  grid: Grid,
  phone?: Phone,
): void => {
  const doc = regions.results.ownerDocument;
  const known = vocabulary(catalog.pets);
  mountControls(
    regions,
    catalog,
    initial,
    (query, results, controls) => {
      const pets = petsInOrder(catalog.pets, query, results);
      const body: GridBody =
        pets.length > 0
          ? { layout: 'flat', pets }
          : {
              layout: 'notice',
              notice: emptyNotice(doc, query, suggestQuery(query.q, known), controls),
            };
      grid.render(body);
    },
    phone,
  );
};
