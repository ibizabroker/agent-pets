import { MAX_NAME_LENGTH, USAGE } from "./commands";
import {
  MAX_PETS,
  PET_KINDS,
  type PetCommand,
  type PetId,
  type PetKind,
  type Rng,
  type Roster,
  type RosterPet,
} from "./types";

export const EMPTY_ROSTER: Roster = { version: 1, hidden: false, pets: [] };

const CUTE_NAMES = [
  "Biscuit", "Pudding", "Noodle", "Pickle", "Waffles", "Button", "Mochi Jr", "Peanut",
  "Dumpling", "Sprout", "Tofu", "Marshmallow", "Pebble", "Bean", "Muffin", "Nugget",
];

const isKind = (v: unknown): v is PetKind => PET_KINDS.some((k) => k === v);

/** Validates untrusted JSON. Anything malformed yields an empty roster, never a throw. */
export const parseRoster = (json: unknown): Roster => {
  if (typeof json !== "object" || json === null) return EMPTY_ROSTER;
  const raw = json as { hidden?: unknown; pets?: unknown };
  const pets: RosterPet[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  if (Array.isArray(raw.pets)) {
    for (const p of raw.pets) {
      if (pets.length >= MAX_PETS) break;
      if (typeof p !== "object" || p === null) continue;
      const { id, kind, name } = p as Record<string, unknown>;
      if (typeof id !== "string" || id === "" || !isKind(kind)) continue;
      if (typeof name !== "string" || name.trim() === "" || name.length > MAX_NAME_LENGTH) continue;
      if (seenIds.has(id) || seenNames.has(name.toLowerCase())) continue;
      seenIds.add(id);
      seenNames.add(name.toLowerCase());
      pets.push({ id: id as PetId, kind, name });
    }
  }
  return { version: 1, hidden: raw.hidden === true, pets };
};

export const serializeRoster = (roster: Roster): string => JSON.stringify(roster, null, 2) + "\n";

const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)] as T;

const takenNames = (roster: Roster): Set<string> => new Set(roster.pets.map((p) => p.name.toLowerCase()));

const randomName = (roster: Roster, rng: Rng): string => {
  const taken = takenNames(roster);
  const free = CUTE_NAMES.filter((n) => !taken.has(n.toLowerCase()));
  if (free.length > 0) return pick(free, rng);
  for (let i = 2; ; i++) {
    const candidate = `${pick(CUTE_NAMES, rng)} ${i}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
};

/** What a person with no roster file gets on first load: one random pet. */
export const firstRunRoster = (newId: () => PetId, rng: Rng): Roster => ({
  ...EMPTY_ROSTER,
  pets: [{ id: newId(), kind: pick(PET_KINDS, rng), name: randomName(EMPTY_ROSTER, rng) }],
});

const findByName = (roster: Roster, name: string): RosterPet | undefined =>
  roster.pets.find((p) => p.name.toLowerCase() === name.toLowerCase());

export const applyCommand = (
  roster: Roster,
  cmd: PetCommand,
  newId: () => PetId,
  rng: Rng,
): { roster: Roster; message: string } => {
  const fail = (message: string) => ({ roster, message });
  switch (cmd.type) {
    case "spawn": {
      if (roster.pets.length >= MAX_PETS) return fail(`You already have ${MAX_PETS} pets. Remove one first.`);
      const name = cmd.name ?? randomName(roster, rng);
      if (takenNames(roster).has(name.toLowerCase())) return fail(`You already have a pet named ${name}.`);
      const pet: RosterPet = { id: newId(), kind: cmd.kind, name };
      return { roster: { ...roster, pets: [...roster.pets, pet] }, message: `${name} joined the strip.` };
    }
    case "rename": {
      const pet = findByName(roster, cmd.name);
      if (!pet) return fail(`No pet named ${cmd.name}.`);
      const clash = findByName(roster, cmd.newName);
      if (clash && clash.id !== pet.id) return fail(`You already have a pet named ${cmd.newName}.`);
      const pets = roster.pets.map((p) => (p.id === pet.id ? { ...p, name: cmd.newName } : p));
      return { roster: { ...roster, pets }, message: `${pet.name} is now ${cmd.newName}.` };
    }
    case "remove": {
      const pet = findByName(roster, cmd.name);
      if (!pet) return fail(`No pet named ${cmd.name}.`);
      return {
        roster: { ...roster, pets: roster.pets.filter((p) => p.id !== pet.id) },
        message: `${pet.name} wandered off.`,
      };
    }
    case "list":
      return {
        roster,
        message:
          roster.pets.length === 0
            ? "No pets yet. Try /pet spawn cat"
            : roster.pets.map((p) => `${p.name} (${p.kind})`).join(", ") + (roster.hidden ? " [hidden]" : ""),
      };
    case "ball":
      return { roster, message: "Threw a ball." };
    case "hide":
      return { roster: { ...roster, hidden: true }, message: "Pets hidden. /pet show brings them back." };
    case "show":
      return { roster: { ...roster, hidden: false }, message: "Pets are back." };
    case "help":
      return { roster, message: USAGE };
  }
};
