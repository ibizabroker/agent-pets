import type { Catalog, LibraryPet } from './catalog';
import { mountControls, type ControlRegions, type Phone } from './controls';
import type { Grid } from './grid';
import { filterPets, type Query, type Results } from './query';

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

export const mountBrowse = (
  regions: ControlRegions,
  catalog: Catalog,
  initial: Query,
  grid: Grid,
  phone?: Phone,
): void => {
  mountControls(
    regions,
    catalog,
    initial,
    (query, results) => grid.render(petsInOrder(catalog.pets, query, results)),
    phone,
  );
};
