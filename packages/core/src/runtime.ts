import { helpOf, usageOf, type CommandSurface } from './commands';
import {
  applyCommand,
  EMPTY_ROSTER,
  firstRunRoster,
  parseRoster,
  serializeRoster,
  type Reply,
} from './roster';
import type { PetCommand, RosterId, Rng, Roster, WorldEvent } from './types';
import { planDrawing } from './drawing';
import type { LibraryIO } from './library';
import { addChoices, resolveAdd, shelfOf, STARTER_SHELF } from './shelf';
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
      shelf = shelfOf(await io.library.installed().catch(() => []));
    }
  };

  return {
    start: async () => {
      await loadShelf();
      await syncRoster();
    },
    tick: async () => {
      dispatch({ type: 'tick', nowMs: io.now() });
      if (++ticks % ROSTER_POLL_TICKS === 0) {
        await syncRoster().catch(() => {});
      }
    },
    command: async (cmd: PetCommand): Promise<Reply> => {
      if (cmd.type === 'help') {
        return { kind: 'log', lines: helpOf(surface) };
      }
      let applied: Parameters<typeof applyCommand>[1];
      if (cmd.type === 'add') {
        const from = resolveAdd(shelf, cmd.what);
        if (from === null) {
          return {
            kind: 'log',
            lines: [
              `Pick a kind: ${addChoices(shelf).join(', ')}.`,
              ...usageOf(surface).split('\n'),
            ],
          };
        }
        applied = { type: 'add', from, name: cmd.name };
      } else {
        applied = cmd;
      }
      const current = await readRoster();
      const { roster, reply } = applyCommand(current, applied, shelf, io.newId, io.rng, surface);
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
        case 'rename':
        case 'remove':
          return known.pets.map((p) => p.name);
        default:
          return [];
      }
    },
  };
};
