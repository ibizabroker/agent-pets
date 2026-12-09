import type { Pack, PackId } from './pack';
import { STARTER_PACKS } from './starters';
import { PET_KINDS } from './types';

export type Shelf = { readonly packs: ReadonlyMap<PackId, Pack> };

export const STARTER_SHELF: Shelf = {
  packs: new Map(STARTER_PACKS.map((pack) => [pack.id, pack])),
};

const isStarter = (id: PackId): boolean => PET_KINDS.some((kind) => kind === id);

export const resolveAdd = (shelf: Shelf, what: string | null): readonly PackId[] | null => {
  const packs = [...shelf.packs.values()];
  if (what === null) {
    return packs.map((pack) => pack.id);
  }
  const named = packs.find((pack) => pack.id === what);
  if (named && !isStarter(named.id)) {
    return [named.id];
  }
  const ids = packs.filter((pack) => pack.species === what).map((pack) => pack.id);
  return ids.length === 0 ? null : ids;
};

export const addChoices = (shelf: Shelf): readonly string[] => {
  const packs = [...shelf.packs.values()];
  const species = [...new Set(packs.map((pack) => pack.species))];
  return [...species, ...packs.filter((pack) => !isStarter(pack.id)).map((pack) => pack.id)];
};
