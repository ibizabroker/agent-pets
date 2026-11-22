import { HELP, MAX_NAME_LENGTH } from './commands';
import {
  KIND_EMOJI,
  MAX_PETS,
  PET_KINDS,
  type PetCommand,
  type PetId,
  type PetKind,
  type Rng,
  type Roster,
  type RosterPet,
} from './types';

export const EMPTY_ROSTER: Roster = { version: 1, hidden: false, pets: [] };

/** Names that suit any kind of pet. A spawn without a name draws a free one. */
export const PET_NAMES: readonly string[] = [
  'Biscuit',
  'Pudding',
  'Noodle',
  'Pickle',
  'Waffles',
  'Button',
  'Peanut',
  'Dumpling',
  'Sprout',
  'Tofu',
  'Marshmallow',
  'Pebble',
  'Bean',
  'Muffin',
  'Nugget',
  'Cupcake',
  'Pumpkin',
  'Sesame',
  'Truffle',
  'Clover',
  'Maple',
  'Honey',
  'Cookie',
  'Bubbles',
  'Sprinkles',
  'Jellybean',
  'Cinnamon',
  'Pancake',
  'Gizmo',
  'Pixel',
  'Poppy',
  'Olive',
  'Ziggy',
  'Fudge',
  'Butterscotch',
  'Biscotti',
  'Meringue',
  'Pretzel',
  'Taco',
  'Churro',
  'Mango',
  'Kiwi',
  'Peaches',
  'Ginger',
  'Toffee',
  'Brownie',
  'Cashew',
  'Zephyr',
  'Pippin',
  'Wobble',
];

/** Kinds that older versions wrote to pets.json, before kinds stopped being names. */
const LEGACY_KINDS: Readonly<Record<string, PetKind>> = {
  mochi: 'cat',
  squeaky: 'duck',
  cherry: 'crab',
};

const parseKind = (v: unknown): PetKind | undefined =>
  PET_KINDS.find((k) => k === v) ?? (typeof v === 'string' ? LEGACY_KINDS[v] : undefined);

/** Validates untrusted JSON. Anything malformed yields an empty roster, never a throw. */
export const parseRoster = (json: unknown): Roster => {
  if (typeof json !== 'object' || json === null) {
    return EMPTY_ROSTER;
  }
  const raw = json as { hidden?: unknown; pets?: unknown };
  const pets: RosterPet[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  if (Array.isArray(raw.pets)) {
    for (const p of raw.pets) {
      if (pets.length >= MAX_PETS) {
        break;
      }
      if (typeof p !== 'object' || p === null) {
        continue;
      }
      const { id, kind: rawKind, name } = p as Record<string, unknown>;
      const kind = parseKind(rawKind);
      if (typeof id !== 'string' || id === '' || !kind) {
        continue;
      }
      if (typeof name !== 'string' || name.trim() === '' || name.length > MAX_NAME_LENGTH) {
        continue;
      }
      if (seenIds.has(id) || seenNames.has(name.toLowerCase())) {
        continue;
      }
      seenIds.add(id);
      seenNames.add(name.toLowerCase());
      pets.push({ id: id as PetId, kind, name });
    }
  }
  return { version: 1, hidden: raw.hidden === true, pets };
};

export const serializeRoster = (roster: Roster): string => JSON.stringify(roster, null, 2) + '\n';

const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)] as T;

const takenNames = (roster: Roster): Set<string> =>
  new Set(roster.pets.map((p) => p.name.toLowerCase()));

/** A random name nobody in the roster has. When all of PET_NAMES are taken, a numbered one. */
export const randomName = (roster: Roster, rng: Rng): string => {
  const taken = takenNames(roster);
  const free = PET_NAMES.filter((n) => !taken.has(n.toLowerCase()));
  if (free.length > 0) {
    return pick(free, rng);
  }
  for (let i = 2; ; i++) {
    const candidate = `${pick(PET_NAMES, rng)} ${i}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
};

/** What a person with no roster file gets on first load: one pet of a random kind with a random name. More pets come from /pet spawn. */
export const firstRunRoster = (newId: () => PetId, rng: Rng): Roster => ({
  ...EMPTY_ROSTER,
  pets: [{ id: newId(), kind: pick(PET_KINDS, rng), name: randomName(EMPTY_ROSTER, rng) }],
});

const findByName = (roster: Roster, name: string): RosterPet | undefined =>
  roster.pets.find((p) => p.name.toLowerCase() === name.toLowerCase());

/** A short toast, or lines logged into the transcript so they stay readable. */
export type Reply = { readonly kind: 'toast' | 'log'; readonly lines: readonly string[] };

const toast = (message: string): Reply => ({ kind: 'toast', lines: [message] });
const log = (...lines: string[]): Reply => ({ kind: 'log', lines });

const namesOf = (roster: Roster): string =>
  roster.pets.length === 0
    ? 'You have no pets.'
    : `Your pets: ${roster.pets.map((p) => p.name).join(', ')}.`;

export const applyCommand = (
  roster: Roster,
  cmd: PetCommand,
  newId: () => PetId,
  rng: Rng,
): { roster: Roster; reply: Reply } => {
  const fail = (message: string) => ({ roster, reply: log(message) });
  const noPet = (name: string) => ({
    roster,
    reply: log(`No pet named ${name}.`, namesOf(roster)),
  });
  switch (cmd.type) {
    case 'spawn': {
      if (roster.pets.length >= MAX_PETS) {
        return fail(`You already have ${MAX_PETS} pets. Remove one first.`);
      }
      const name = cmd.name ?? randomName(roster, rng);
      if (takenNames(roster).has(name.toLowerCase())) {
        return fail(`You already have a pet named ${name}.`);
      }
      const pet: RosterPet = { id: newId(), kind: cmd.kind ?? pick(PET_KINDS, rng), name };
      return {
        roster: { ...roster, pets: [...roster.pets, pet] },
        reply: toast(`${name} joined the strip.`),
      };
    }
    case 'rename': {
      const pet = findByName(roster, cmd.name);
      if (!pet) {
        return noPet(cmd.name);
      }
      const clash = findByName(roster, cmd.newName);
      if (clash && clash.id !== pet.id) {
        return fail(`You already have a pet named ${cmd.newName}.`);
      }
      const pets = roster.pets.map((p) => (p.id === pet.id ? { ...p, name: cmd.newName } : p));
      return { roster: { ...roster, pets }, reply: toast(`${pet.name} is now ${cmd.newName}.`) };
    }
    case 'remove': {
      const pet = findByName(roster, cmd.name);
      if (!pet) {
        return noPet(cmd.name);
      }
      return {
        roster: { ...roster, pets: roster.pets.filter((p) => p.id !== pet.id) },
        reply: toast(`${pet.name} wandered off.`),
      };
    }
    case 'list': {
      if (roster.pets.length === 0) {
        return { roster, reply: log('No pets yet. Try /pet spawn cat') };
      }
      const header = `Your pets (${roster.pets.length} of ${MAX_PETS})${roster.hidden ? ' [hidden]' : ''}:`;
      const rows = roster.pets.map((p) => `${KIND_EMOJI[p.kind]} ${p.name} · ${p.kind}`);
      return { roster, reply: log(header, ...rows) };
    }
    case 'ball':
      return { roster, reply: toast('Threw a ball.') };
    case 'hide':
      return {
        roster: { ...roster, hidden: true },
        reply: toast('Pets hidden. /pet show brings them back.'),
      };
    case 'show':
      return { roster: { ...roster, hidden: false }, reply: toast('Pets are back.') };
    case 'force-image':
      return {
        roster,
        reply: log('force-image edits Claude Code settings, so only the harness handles it.'),
      };
    case 'help':
      return { roster, reply: log(...HELP) };
  }
};
