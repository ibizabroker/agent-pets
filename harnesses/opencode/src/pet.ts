import {
  parsePetCommand,
  usageOf,
  type CommandSurface,
  type PetRuntime,
  type Reply,
} from '@agent-pets/core';

export const SURFACE: CommandSurface = { forceImage: false };

export const runPet = async (runtime: PetRuntime, input: string | undefined): Promise<Reply> => {
  const cmd = parsePetCommand(input ?? '', SURFACE);
  if ('error' in cmd) {
    return { kind: 'log', lines: [cmd.error, ...usageOf(SURFACE).split('\n')] };
  }
  return runtime.command(cmd);
};

const subcommandsOf = (usage: string): string[] =>
  usage
    .replace(/^\/pet /, '')
    .split(' | ')
    .map((part) => part.split(' ')[0]!);

const SUBCOMMANDS = [...usageOf(SURFACE).split('\n').flatMap(subcommandsOf), 'help'];

export const PET_DESCRIPTION = `Your pets [${SUBCOMMANDS.join('|')}]`;
