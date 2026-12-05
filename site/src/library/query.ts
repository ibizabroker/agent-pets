import type { Catalog, Kind, LibraryPet, PetId } from './catalog';

export const SORTS = ['new', 'name', 'kind'] as const;
export type Sort = (typeof SORTS)[number];

export type Query = {
  readonly q: string;
  readonly kinds: ReadonlySet<Kind>;
  readonly sort: Sort;
  readonly pet: PetId | null;
};

export const EMPTY_QUERY: Query = { q: '', kinds: new Set(), sort: 'new', pet: null };

const KIND_ALIASES: Readonly<Record<string, readonly string[]>> = {
  cat: ['kitty', 'kitten', 'kit'],
  dog: ['pup', 'puppy', 'doggo'],
  rabbit: ['bunny', 'bun'],
  hamster: ['hammy'],
  duck: ['duckling', 'ducky'],
  frog: ['froggy', 'toad'],
};

export const GROUP_PREVIEW = 4;

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const words = (text: string): string[] => {
  const clean = normalize(text);
  return clean === '' ? [] : clean.split(' ');
};

const searchWords = new WeakMap<LibraryPet, readonly string[]>();

const wordsOf = (pet: LibraryPet): readonly string[] => {
  let cached = searchWords.get(pet);
  if (cached === undefined) {
    cached = [...words(pet.name), ...words(pet.kind), ...(KIND_ALIASES[pet.kind] ?? [])];
    searchWords.set(pet, cached);
  }
  return cached;
};

const matchesWords = (pet: LibraryPet, wanted: readonly string[]): boolean => {
  const have = wordsOf(pet);
  return wanted.every((word) => have.some((candidate) => candidate.startsWith(word)));
};

export const matchesText = (pet: LibraryPet, q: string): boolean => matchesWords(pet, words(q));

export const filterPets = (pets: readonly LibraryPet[], query: Query): LibraryPet[] => {
  const wanted = words(query.q);
  return pets.filter(
    (pet) => (query.kinds.size === 0 || query.kinds.has(pet.kind)) && matchesWords(pet, wanted),
  );
};

export type KindFacet = { readonly kind: Kind; readonly count: number };

export const kindFacets = (pets: readonly LibraryPet[], query: Query): KindFacet[] => {
  const wanted = words(query.q);
  const counts = new Map<Kind, number>();
  for (const pet of pets) {
    counts.set(pet.kind, (counts.get(pet.kind) ?? 0) + (matchesWords(pet, wanted) ? 1 : 0));
  }
  return [...counts]
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));
};

export type KindGroup = {
  readonly kind: Kind;
  readonly newest: readonly LibraryPet[];
  readonly total: number;
};

export type Results =
  | { readonly layout: 'flat'; readonly pets: readonly LibraryPet[] }
  | { readonly layout: 'grouped'; readonly groups: readonly KindGroup[] };

const byName = (a: LibraryPet, b: LibraryPet): number =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id);

export const groupByKind = (pets: readonly LibraryPet[]): KindGroup[] => {
  const groups = new Map<Kind, LibraryPet[]>();
  for (const pet of pets) {
    const members = groups.get(pet.kind) ?? [];
    members.push(pet);
    groups.set(pet.kind, members);
  }
  return [...groups]
    .map(([kind, members]) => ({
      kind,
      newest: members.slice(0, GROUP_PREVIEW),
      total: members.length,
    }))
    .sort((a, b) => b.total - a.total || a.kind.localeCompare(b.kind));
};

export const arrange = (pets: readonly LibraryPet[], query: Query): Results => {
  const matching = filterPets(pets, query);
  switch (query.sort) {
    case 'new':
      return { layout: 'flat', pets: matching };
    case 'name':
      return { layout: 'flat', pets: matching.toSorted(byName) };
    case 'kind':
      return { layout: 'grouped', groups: groupByKind(matching) };
  }
};

export const countLabel = (shown: number, total: number): string => {
  const noun = total === 1 ? 'pet' : 'pets';
  return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
};

export const queryFromParams = (params: URLSearchParams, catalog: Catalog): Query => {
  const q = params.get('q') ?? '';
  const sort = params.get('sort');
  const pet = params.get('pet') as PetId | null;
  const kinds = (params.get('kind') ?? '')
    .split(',')
    .filter((kind): kind is Kind => catalog.kinds.has(kind as Kind));
  return {
    q: q.trim() === '' ? '' : q,
    kinds: new Set(kinds),
    sort: SORTS.find((known) => known === sort) ?? 'new',
    pet: pet !== null && catalog.byId.has(pet) ? pet : null,
  };
};

export const queryToParams = (query: Query): URLSearchParams => {
  const params = new URLSearchParams();
  if (query.q.trim() !== '') {
    params.set('q', query.q);
  }
  if (query.kinds.size > 0) {
    params.set('kind', [...query.kinds].sort().join(','));
  }
  if (query.sort !== 'new') {
    params.set('sort', query.sort);
  }
  if (query.pet !== null) {
    params.set('pet', query.pet);
  }
  return params;
};
