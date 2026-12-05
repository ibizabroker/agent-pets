import type { Catalog, Kind, LibraryPet, PetId } from './catalog';

const SORTS = ['new', 'name', 'kind'] as const;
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

const MAX_EDITS = 2;
const MIN_TYPO_LENGTH = 3;
const MAX_TYPO_LENGTH = 32;
const MAX_TYPO_WORDS = 8;
export const GROUP_PREVIEW = 4;

const FOLDED: Readonly<Record<string, string>> = { ø: 'o', æ: 'ae', ß: 'ss', đ: 'd', ł: 'l' };

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[øæßđł]/g, (letter) => FOLDED[letter] ?? letter)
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

export const filterPets = (pets: readonly LibraryPet[], query: Query): LibraryPet[] => {
  const wanted = words(query.q);
  return pets.filter(
    (pet) => (query.kinds.size === 0 || query.kinds.has(pet.kind)) && matchesWords(pet, wanted),
  );
};

export type KindFacet = { readonly kind: Kind; readonly count: number };

export const kindFacets = (pets: readonly LibraryPet[], query: Query): KindFacet[] => {
  const wanted = words(query.q);
  const totals = new Map<Kind, { total: number; count: number }>();
  for (const pet of pets) {
    const tally = totals.get(pet.kind) ?? { total: 0, count: 0 };
    tally.total += 1;
    tally.count += matchesWords(pet, wanted) ? 1 : 0;
    totals.set(pet.kind, tally);
  }
  return [...totals]
    .toSorted(([a, x], [b, y]) => y.total - x.total || a.localeCompare(b))
    .map(([kind, { count }]) => ({ kind, count }));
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
    case 'kind': {
      const groups = groupByKind(matching.filter((pet) => pet.id !== query.pet));
      const kinds = new Set(matching.map((pet) => pet.kind));
      return kinds.size > 1 ? { layout: 'grouped', groups } : { layout: 'flat', pets: matching };
    }
  }
};

export const countLabel = (shown: number, total: number): string => {
  const noun = total === 1 ? 'pet' : 'pets';
  return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
};

export const queryFromParams = (params: URLSearchParams, catalog: Catalog): Query => {
  const q = params.get('q') ?? '';
  const sort = params.get('sort');
  const pet = params.get('pet');
  const wantedKinds = (params.get('kind') ?? '').split(',');
  return {
    q: q.trim() === '' ? '' : q,
    kinds: new Set([...catalog.kinds].filter((kind) => wantedKinds.includes(kind))),
    sort: SORTS.find((known) => known === sort) ?? 'new',
    pet: catalog.pets.find((known) => known.id === pet)?.id ?? null,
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

export const vocabulary = (pets: readonly LibraryPet[]): ReadonlySet<string> => {
  const known = new Set<string>();
  for (const pet of pets) {
    wordsOf(pet).forEach((word) => known.add(word));
  }
  return known;
};

const editDistance = (a: string, b: string): number => {
  const rows: number[][] = Array.from({ length: a.length + 1 }, (_, i) => {
    const row = new Array<number>(b.length + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 1; j <= b.length; j++) {
    rows[0]![j] = j;
  }
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2]![j - 2]! + 1);
      }
      rows[i]![j] = best;
    }
  }
  return rows[a.length]![b.length]!;
};

const nearestWord = (word: string, known: ReadonlySet<string>): string | null => {
  let best: string | null = null;
  let bestDistance = MAX_EDITS + 1;
  for (const candidate of known) {
    if (candidate.startsWith(word)) {
      return word;
    }
    if (Math.abs(candidate.length - word.length) > MAX_EDITS) {
      continue;
    }
    const distance = editDistance(word, candidate);
    if (distance < bestDistance || (distance === bestDistance && candidate < (best ?? ''))) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
};

export const suggestQuery = (q: string, known: ReadonlySet<string>): string | null => {
  const typed = words(q);
  if (typed.length > MAX_TYPO_WORDS) {
    return null;
  }
  const fixed = typed.map((word) =>
    word.length < MIN_TYPO_LENGTH
      ? word
      : word.length > MAX_TYPO_LENGTH
        ? null
        : nearestWord(word, known),
  );
  if (typed.length === 0 || fixed.includes(null)) {
    return null;
  }
  const suggestion = fixed.join(' ');
  return suggestion === typed.join(' ') ? null : suggestion;
};
