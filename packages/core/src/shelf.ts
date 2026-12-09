import type { InstalledPack } from './library';
import type { Pack, PackId } from './pack';
import { parsePack, type PackProblem } from './parsePack';
import { STARTER_PACKS } from './starters';
import { PET_KINDS } from './types';

export type Shelf = {
  readonly packs: ReadonlyMap<PackId, Pack>;
  readonly skipped: readonly PackProblem[];
};

export const STARTER_SHELF: Shelf = {
  packs: new Map(STARTER_PACKS.map((pack) => [pack.id, pack])),
  skipped: [],
};

export const shelfOf = (installed: readonly InstalledPack[]): Shelf => {
  const packs = new Map(STARTER_SHELF.packs);
  const skipped: PackProblem[] = [];
  for (const files of installed) {
    const pack = parsePack(files.pet, files.blocks, files.sheet);
    if ('reason' in pack) {
      skipped.push(pack);
    } else {
      packs.set(pack.id, pack);
    }
  }
  return { packs, skipped };
};

export type PackChoice = readonly [PackId, ...PackId[]];

const isStarter = (id: PackId): boolean => PET_KINDS.some((kind) => kind === id);

const choiceOf = (ids: readonly PackId[]): PackChoice | null => {
  const [first, ...rest] = ids;
  return first === undefined ? null : [first, ...rest];
};

export const resolveAdd = (shelf: Shelf, what: string | null): PackChoice | null => {
  const packs = [...shelf.packs.values()];
  if (what === null) {
    return choiceOf(packs.map((pack) => pack.id));
  }
  const named = packs.find((pack) => pack.id === what);
  if (named && !isStarter(named.id)) {
    return [named.id];
  }
  return choiceOf(packs.filter((pack) => pack.species === what).map((pack) => pack.id));
};

export const addChoices = (shelf: Shelf): readonly string[] => {
  const packs = [...shelf.packs.values()];
  const species = [...new Set(packs.map((pack) => pack.species))];
  return [...species, ...packs.filter((pack) => !isStarter(pack.id)).map((pack) => pack.id)];
};

export const adoptedIds = (shelf: Shelf): readonly string[] => [
  ...[...shelf.packs.keys()].filter((id) => !isStarter(id)),
  ...shelf.skipped.map((problem) => problem.id).filter((id) => id !== ''),
];
