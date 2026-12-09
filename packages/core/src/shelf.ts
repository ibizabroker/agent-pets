import type { Pack, PackId } from './pack';
import { STARTER_PACKS } from './starters';

export type Shelf = { readonly packs: ReadonlyMap<PackId, Pack> };

export const STARTER_SHELF: Shelf = {
  packs: new Map(STARTER_PACKS.map((pack) => [pack.id, pack])),
};
