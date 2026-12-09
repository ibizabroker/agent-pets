import { runPet, type PetRuntime, type Reply, type Rng } from '@agent-pets/core';
import type { TranscriptEntry } from '../harness/chrome';

export const JOKES: readonly string[] = [
  'this is not a real terminal :) Try /pet help',
  "I'm just here for the pets. Try /pet ball",
  "Nice try. The pets can't code either. Try /pet list",
  'No agent in here, only pets. Try /pet add',
  'The pets pretended to work on that. Try /pet add crab',
  "Pets don't take requests, only commands. Try /pet hide",
  'Sounds important. Tell your real agent, then try /pet rename',
];

export const pickJoke = (rng: Rng, last: number | null): number => {
  if (last === null) {
    return Math.floor(rng() * JOKES.length);
  }
  const index = Math.floor(rng() * (JOKES.length - 1));
  return index >= last ? index + 1 : index;
};

export type Line = { readonly type: 'pet'; readonly args: string } | { readonly type: 'joke' };

export const routeLine = (text: string): Line | null => {
  const line = text.trim();
  if (line === '') {
    return null;
  }
  const pet = /^\/pet(?:\s+(.*))?$/i.exec(line);
  return pet ? { type: 'pet', args: pet[1] ?? '' } : { type: 'joke' };
};

export type Later = (ms: number, run: () => void) => () => void;

const realLater: Later = (ms, run) => {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
};

export const BUSY_MS = { min: 1000, max: 2000 } as const;

export const createSession = (
  runtime: PetRuntime,
  rng: Rng = Math.random,
  later: Later = realLater,
) => {
  let lastJoke: number | null = null;
  let stopBusy = () => {};

  const lookBusy = () => {
    stopBusy();
    runtime.working(true);
    const ms = BUSY_MS.min + rng() * (BUSY_MS.max - BUSY_MS.min);
    stopBusy = later(ms, () => runtime.working(false));
  };

  const answer = async (text: string): Promise<readonly TranscriptEntry[]> => {
    const line = routeLine(text);
    if (line === null) {
      return [];
    }
    runtime.activity();
    const command: TranscriptEntry = { kind: 'command', text: text.trim() };
    if (line.type === 'pet') {
      const reply = await runPet(runtime, line.args).catch((): Reply => ({
        kind: 'log',
        lines: ["That didn't work. Try again."],
      }));
      return [command, { kind: 'reply', reply }];
    }
    lastJoke = pickJoke(rng, lastJoke);
    lookBusy();
    return [command, { kind: 'reply', reply: { kind: 'log', lines: [JOKES[lastJoke] ?? ''] } }];
  };

  let queue: Promise<unknown> = Promise.resolve();
  return {
    submit: (text: string): Promise<readonly TranscriptEntry[]> => {
      const result = queue.then(() => answer(text));
      queue = result.catch(() => {});
      return result;
    },
  };
};
