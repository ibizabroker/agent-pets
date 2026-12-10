import { helpOf, usageOf, type CommandSurface } from './commands';
import {
  applyAdoption,
  applyCommand,
  applyUnadoption,
  echoed,
  EMPTY_ROSTER,
  firstRunRoster,
  parseRoster,
  skippedLine,
  serializeRoster,
  type Adoption,
  type Reply,
  type Unadoption,
} from './roster';
import {
  PET_KINDS,
  type PetCommand,
  type RosterId,
  type Rng,
  type Roster,
  type WorldEvent,
} from './types';
import { planDrawing } from './drawing';
import { checkDownload, parseLibraryIndex, type LibraryIO } from './library';
import { parseLibraryId, type LibraryId } from './pack';
import { addChoices, adoptedIds, resolveAdd, shelfOf, STARTER_SHELF } from './shelf';
import { createWorld, step } from './world';

export const TICK_MS = 125;
const ROSTER_POLL_TICKS = 16;
const DEFAULT_COLUMNS = 80;

export const HARNESSES = ['claude-code', 'opencode', 'kilo', 'pi', 'omp'] as const;
export type Harness = (typeof HARNESSES)[number];

export const rosterPathFor = (home: string, harness: Harness) =>
  `${home}/.agent-pets/${harness}/pets.json`;

export type RuntimeIO = {
  readText(path: string): Promise<string | null>;
  writeText(path: string, text: string): Promise<void>;
  mtimeMs(path: string): Promise<number | null>;
  now(): number;
  rng: Rng;
  newId(): RosterId;
  rosterPath: string;
  library?: LibraryIO;
};

export type PetRuntime = ReturnType<typeof createPetRuntime>;

export const createPetRuntime = (io: RuntimeIO, surface: CommandSurface) => {
  let shelf = STARTER_SHELF;
  let world = createWorld(io.now(), DEFAULT_COLUMNS);
  let known: Roster = EMPTY_ROSTER;
  let rosterMtimeMs = 0;
  let ticks = 0;
  let libraryIds: readonly string[] | null = null;
  let shelfStamp: string | null = null;
  let indexing = false;

  const dispatch = (event: WorldEvent) => {
    if (event.type === 'roster') {
      known = event.roster;
    }
    world = step(world, event, io.rng);
  };

  const readRoster = async (): Promise<Roster> => {
    try {
      const text = await io.readText(io.rosterPath);
      return text === null ? EMPTY_ROSTER : parseRoster(JSON.parse(text));
    } catch {
      return EMPTY_ROSTER;
    }
  };

  const writeRoster = async (roster: Roster) => {
    await io.writeText(io.rosterPath, serializeRoster(roster));
    rosterMtimeMs = (await io.mtimeMs(io.rosterPath)) ?? 0;
  };

  const syncRoster = async () => {
    const mtime = await io.mtimeMs(io.rosterPath);
    if (mtime === null) {
      if (rosterMtimeMs === 0) {
        const roster = firstRunRoster(io.newId, io.rng);
        await writeRoster(roster);
        dispatch({ type: 'roster', roster, shelf, nowMs: io.now() });
      }
      return;
    }
    if (mtime === rosterMtimeMs) {
      return;
    }
    rosterMtimeMs = mtime;
    dispatch({ type: 'roster', roster: await readRoster(), shelf, nowMs: io.now() });
  };

  const loadShelf = async () => {
    if (io.library) {
      const stamp = (await io.library.stamp?.()) ?? null;
      shelf = shelfOf(await io.library.installed());
      shelfStamp = stamp;
    }
  };

  const syncShelf = async () => {
    const stamp = await io.library?.stamp?.();
    if (stamp !== undefined && stamp !== shelfStamp) {
      await loadShelf();
      dispatch({ type: 'roster', roster: known, shelf, nowMs: io.now() });
    }
  };

  const readIndex = async (library: LibraryIO) => {
    const entries = parseLibraryIndex(await library.index());
    libraryIds = entries?.map((entry) => entry.id) ?? libraryIds;
    return entries;
  };

  const download = async (library: LibraryIO, what: string) => {
    const id = parseLibraryId(what);
    if (!id) {
      return 'missing';
    }
    const entries = await readIndex(library);
    const entry = entries?.find((e) => e.id === id);
    if (!entries || !entry) {
      return entries ? 'missing' : 'unreadable';
    }
    const files = await library.fetch(id);
    const hashes = {
      pet: await library.sha256(files.pet),
      blocks: await library.sha256(files.blocks),
      sheet: await library.sha256(files.sheet),
    };
    return { id, files, problem: checkDownload(entry, files, hashes) };
  };

  const adopt = async (what: string): Promise<Adoption> => {
    if (PET_KINDS.some((kind) => kind === what)) {
      return { outcome: 'starter', what };
    }
    const library = io.library;
    const got = library ? await download(library, what).catch(() => null) : null;
    if (!library || got === null) {
      return { outcome: 'unreachable' };
    }
    if (got === 'missing' || got === 'unreadable') {
      return { outcome: got, what };
    }
    if (got.problem) {
      return { outcome: 'problem', problem: got.problem };
    }
    const { id } = got;
    const was = shelf.packs.get(id)?.version ?? null;
    const placed = await library.install(id, got.files).then(
      () => true,
      () => false,
    );
    if (!placed) {
      return { outcome: 'unwritable', id };
    }
    const shelved = await loadShelf().then(
      () => true,
      () => false,
    );
    if (!shelved) {
      return { outcome: 'unshelved', id };
    }
    const now = shelf.packs.get(id)?.version;
    return now === undefined
      ? { outcome: 'problem', problem: { id, reason: 'unusable', detail: 'it did not install' } }
      : { outcome: 'installed', id, was, now };
  };

  const unadopt = async (what: string): Promise<Unadoption> => {
    if (PET_KINDS.some((kind) => kind === what)) {
      return { outcome: 'starter', what };
    }
    const id = parseLibraryId(what);
    if (!id || !io.library) {
      return { outcome: 'unknown', what };
    }
    const installed = adoptedIds(shelf).includes(id);
    try {
      await io.library.uninstall(id);
      await loadShelf();
    } catch {
      return { outcome: 'stuck', id };
    }
    return { outcome: 'returned', id, installed };
  };

  const absentLine = async (id: LibraryId): Promise<string> => {
    const skipped = shelf.skipped.find((problem) => problem.id === id);
    if (skipped) {
      return skippedLine(skipped);
    }
    const entries = io.library ? await readIndex(io.library).catch(() => null) : null;
    if (entries === null) {
      return `${id} is not installed. If it is a library pet, /pet adopt ${id} brings it in.`;
    }
    return entries.some((entry) => entry.id === id)
      ? `${id} is not installed. /pet adopt ${id} brings it in.`
      : `No pet ${id} in the library.`;
  };

  type Step = (current: Roster) => { roster: Roster; reply: Reply };

  const stepOf = async (cmd: Exclude<PetCommand, { type: 'help' }>): Promise<Step | Reply> => {
    const run = (applied: Parameters<typeof applyCommand>[1]): Step => {
      return (current) => applyCommand(current, applied, shelf, io.newId, io.rng, surface);
    };
    switch (cmd.type) {
      case 'add': {
        const from = resolveAdd(shelf, cmd.what);
        if (from) {
          return run({ type: 'add', from, name: cmd.name });
        }
        const id = surface.adopt && cmd.what !== null ? parseLibraryId(cmd.what) : null;
        if (id) {
          return { kind: 'log', lines: [await absentLine(id)] };
        }
        const choices = addChoices(shelf);
        const first =
          choices.length === PET_KINDS.length
            ? `Pick a kind: ${choices.join(', ')}.`
            : `No kind ${echoed(cmd.what ?? '')}.`;
        return { kind: 'log', lines: [first, ...usageOf(surface, choices).split('\n')] };
      }
      case 'adopt': {
        const adoption = await adopt(cmd.what);
        return (current) => applyAdoption(current, adoption, io.newId, io.rng);
      }
      case 'unadopt': {
        const unadoption = await unadopt(cmd.what);
        return (current) => applyUnadoption(current, unadoption);
      }
      default:
        return run(cmd);
    }
  };

  return {
    surface,
    start: async () => {
      await loadShelf().catch(() => {});
      await syncRoster();
    },
    tick: async () => {
      dispatch({ type: 'tick', nowMs: io.now() });
      if (++ticks % ROSTER_POLL_TICKS === 0) {
        await syncShelf().catch(() => {});
        await syncRoster().catch(() => {});
      }
    },
    usage: async () => {
      await syncShelf().catch(() => {});
      return usageOf(surface, addChoices(shelf));
    },
    command: async (cmd: PetCommand): Promise<Reply> => {
      await syncShelf().catch(() => {});
      if (cmd.type === 'help') {
        return { kind: 'log', lines: helpOf(surface, addChoices(shelf)) };
      }
      const step = await stepOf(cmd);
      if (typeof step !== 'function') {
        return step;
      }
      const current = await readRoster();
      const { roster, reply } = step(current);
      if (roster !== current) {
        await writeRoster(roster);
      }
      dispatch({ type: 'roster', roster, shelf, nowMs: io.now() });
      if (cmd.type === 'ball') {
        dispatch({ type: 'throw-ball', nowMs: io.now() });
      }
      return reply;
    },
    activity: () => dispatch({ type: 'session-active', nowMs: io.now() }),
    working: (on: boolean) => {
      if (on !== world.working) {
        dispatch({ type: 'working', working: on, nowMs: io.now() });
      }
    },
    resize: (columns: number) => {
      if (columns !== world.columns) {
        dispatch({ type: 'resize', columns });
      }
    },
    plan: () => planDrawing(world),
    names: (): readonly string[] => world.pets.map((p) => p.name),
    choices: (verb: string): readonly string[] => {
      switch (verb.toLowerCase()) {
        case 'add':
          return addChoices(shelf);
        case 'adopt':
          if (libraryIds === null && io.library && surface.adopt && !indexing) {
            indexing = true;
            void readIndex(io.library)
              .catch(() => null)
              .finally(() => {
                indexing = false;
              });
          }
          return libraryIds ?? [];
        case 'unadopt':
          return surface.adopt ? adoptedIds(shelf) : [];
        case 'rename':
        case 'remove':
          return known.pets.map((p) => p.name);
        default:
          return [];
      }
    },
  };
};
