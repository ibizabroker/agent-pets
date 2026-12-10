import { MAX_NAME_LENGTH, type CommandSurface } from './commands';
import { FALLBACK_EMOJI, parseLibraryId, type LibraryId, type PackId } from './pack';
import type { PackProblem } from './parsePack';
import type { PackChoice, Shelf } from './shelf';
import {
  MAX_PETS,
  PET_KINDS,
  type PetCommand,
  type RosterId,
  type PetKind,
  type Rng,
  type Roster,
  type RosterPet,
} from './types';

export const EMPTY_ROSTER: Roster = { version: 1, hidden: false, pets: [] };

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

const LEGACY_KINDS: ReadonlyMap<string, PetKind> = new Map([
  ['mochi', 'cat'],
  ['squeaky', 'duck'],
  ['cherry', 'crab'],
]);

const parsePackId = (v: unknown): PackId | undefined => {
  if (typeof v !== 'string') {
    return undefined;
  }
  return PET_KINDS.find((k) => k === v) ?? LEGACY_KINDS.get(v) ?? parseLibraryId(v) ?? undefined;
};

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
      const pack = parsePackId(rawKind);
      if (typeof id !== 'string' || id === '' || !pack) {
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
      pets.push({ id: id as RosterId, pack, name });
    }
  }
  return { version: 1, hidden: raw.hidden === true, pets };
};

export const serializeRoster = (roster: Roster): string => {
  const file = {
    version: roster.version,
    hidden: roster.hidden,
    pets: roster.pets.map((p) => ({ id: p.id, kind: p.pack, name: p.name })),
  };
  return JSON.stringify(file, null, 2) + '\n';
};

const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)] as T;

const takenNames = (roster: Roster): Set<string> =>
  new Set(roster.pets.map((p) => p.name.toLowerCase()));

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

export const firstRunRoster = (newId: () => RosterId, rng: Rng): Roster => ({
  ...EMPTY_ROSTER,
  pets: [{ id: newId(), pack: pick(PET_KINDS, rng), name: randomName(EMPTY_ROSTER, rng) }],
});

const findByName = (roster: Roster, name: string): RosterPet | undefined =>
  roster.pets.find((p) => p.name.toLowerCase() === name.toLowerCase());

const MAX_ECHO = 40;

export const echoed = (typed: string): string =>
  typed.length > MAX_ECHO ? `${typed.slice(0, MAX_ECHO)}...` : typed;

export type Reply = { readonly kind: 'toast' | 'log'; readonly lines: readonly string[] };

const toast = (message: string): Reply => ({ kind: 'toast', lines: [message] });
const log = (...lines: string[]): Reply => ({ kind: 'log', lines });

const namesOf = (roster: Roster): string =>
  roster.pets.length === 0
    ? 'You have no pets.'
    : `Your pets: ${roster.pets.map((p) => p.name).join(', ')}.`;

export const problemLine = (problem: PackProblem): string =>
  problem.reason === 'too-new'
    ? `${problem.id} needs a newer agent-pets.`
    : `${problem.id} is damaged: ${problem.detail}.`;

export const skippedLine = (problem: PackProblem): string =>
  problem.reason === 'unusable' && problem.id !== ''
    ? `${problemLine(problem)} /pet adopt ${problem.id} reinstalls it.`
    : problemLine(problem);

export type AddPick = {
  readonly type: 'add';
  readonly from: PackChoice;
  readonly name: string | null;
};

export const applyCommand = (
  roster: Roster,
  cmd: Exclude<PetCommand, { type: 'help' | 'add' | 'adopt' | 'unadopt' }> | AddPick,
  shelf: Shelf,
  newId: () => RosterId,
  rng: Rng,
  surface: CommandSurface,
): { roster: Roster; reply: Reply } => {
  const fail = (message: string) => ({ roster, reply: log(message) });
  const noPet = (name: string) => ({
    roster,
    reply: log(`No pet named ${name}.`, namesOf(roster)),
  });
  switch (cmd.type) {
    case 'add': {
      if (roster.pets.length >= MAX_PETS) {
        const away = roster.pets.filter((p) => !shelf.packs.has(p.pack)).map((p) => p.name);
        return fail(
          away.length === 0
            ? `You already have ${MAX_PETS} pets. Remove one first.`
            : `You already have ${MAX_PETS} pets. ${listOf(away)} ${away.length === 1 ? 'is' : 'are'} not installed, so /pet remove ${away[0]} makes room.`,
        );
      }
      const name = cmd.name ?? randomName(roster, rng);
      if (takenNames(roster).has(name.toLowerCase())) {
        return fail(`You already have a pet named ${name}.`);
      }
      const pet: RosterPet = {
        id: newId(),
        pack: cmd.from.length > 1 ? pick(cmd.from, rng) : cmd.from[0],
        name,
      };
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
      const skipped = shelf.skipped.map(skippedLine);
      if (roster.pets.length === 0) {
        return { roster, reply: log('No pets yet. Try /pet add cat', ...skipped) };
      }
      const header = `Your pets (${roster.pets.length} of ${MAX_PETS})${roster.hidden ? ' [hidden]' : ''}:`;
      const rows = roster.pets.map((p) => {
        const pack = shelf.packs.get(p.pack);
        if (pack) {
          return `${pack.emoji} ${p.name} · ${p.pack}`;
        }
        const hint = surface.adopt ? `: /pet adopt ${p.pack}` : '';
        return `${FALLBACK_EMOJI} ${p.name} · ${p.pack} (not installed${hint})`;
      });
      return { roster, reply: log(header, ...rows, ...skipped) };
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
  }
};

const listOf = (names: readonly string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

const namesFrom = (roster: Roster, pack: PackId): string[] =>
  roster.pets.filter((p) => p.pack === pack).map((p) => p.name);

export type Adoption =
  | { readonly outcome: 'starter'; readonly what: string }
  | { readonly outcome: 'missing'; readonly what: string }
  | { readonly outcome: 'unreachable' }
  | { readonly outcome: 'unreadable'; readonly what: string }
  | { readonly outcome: 'problem'; readonly problem: PackProblem }
  | { readonly outcome: 'unwritable'; readonly id: LibraryId }
  | { readonly outcome: 'unshelved'; readonly id: LibraryId }
  | {
      readonly outcome: 'installed';
      readonly id: LibraryId;
      readonly was: number | null;
      readonly now: number;
    };

export const applyAdoption = (
  roster: Roster,
  adoption: Adoption,
  newId: () => RosterId,
  rng: Rng,
): { roster: Roster; reply: Reply } => {
  const say = (reply: Reply) => ({ roster, reply });
  switch (adoption.outcome) {
    case 'starter':
      return say(log(`${adoption.what} is already yours.`));
    case 'missing':
      return say(log(`No pet ${echoed(adoption.what)} in the library.`));
    case 'unreachable':
      return say(log("Couldn't reach the library. Try again in a moment."));
    case 'unreadable':
      return say(log("Couldn't read the library's list. It may need a newer agent-pets."));
    case 'problem':
      return say(log(problemLine(adoption.problem)));
    case 'unwritable':
      return say(
        log(`Couldn't save ${adoption.id} in the library folder. Check that it can be written.`),
      );
    case 'unshelved':
      return say(
        log(
          `Saved ${adoption.id}, but couldn't read the library folder back. Run /pet adopt ${adoption.id} again in a moment.`,
        ),
      );
    case 'installed': {
      const { id, was, now } = adoption;
      const here = namesFrom(roster, id);
      if (here.length > 0 && was === null) {
        return say(toast(`${id} is installed. ${listOf(here)} came back to the strip.`));
      }
      if (here.length > 0) {
        return say(
          toast(was === now ? `${id} is up to date.` : `${id} updated to version ${now}.`),
        );
      }
      if (roster.pets.length >= MAX_PETS) {
        return say(
          log(
            `${id} is installed. Your roster is full: /pet remove <name> to make room, then /pet add ${id}.`,
          ),
        );
      }
      const name = randomName(roster, rng);
      return {
        roster: { ...roster, pets: [...roster.pets, { id: newId(), pack: id, name }] },
        reply: toast(`${id} is installed. ${name} joined the strip.`),
      };
    }
  }
};

export type Unadoption =
  | { readonly outcome: 'starter'; readonly what: string }
  | { readonly outcome: 'unknown'; readonly what: string }
  | { readonly outcome: 'stuck'; readonly id: LibraryId }
  | { readonly outcome: 'returned'; readonly id: LibraryId; readonly installed: boolean };

export const applyUnadoption = (
  roster: Roster,
  unadoption: Unadoption,
): { roster: Roster; reply: Reply } => {
  if (unadoption.outcome === 'starter') {
    return { roster, reply: log(`${unadoption.what} is a starter, not a library pet.`) };
  }
  if (unadoption.outcome === 'unknown') {
    return { roster, reply: log(`${echoed(unadoption.what)} is not installed.`) };
  }
  if (unadoption.outcome === 'stuck') {
    return { roster, reply: log(`Couldn't remove ${unadoption.id}. Try again in a moment.`) };
  }
  const { id, installed } = unadoption;
  const left = namesFrom(roster, id);
  if (left.length === 0) {
    const reply = installed
      ? toast(`${id} went back to the library.`)
      : log(`${id} is not installed.`);
    return { roster, reply };
  }
  return {
    roster: { ...roster, pets: roster.pets.filter((p) => p.pack !== id) },
    reply: toast(`${id} went back to the library. ${listOf(left)} left the strip.`),
  };
};
