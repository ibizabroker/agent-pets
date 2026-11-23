import { parsePetCommand, usageOf, type CommandSurface } from './commands';
import type { PetRuntime } from './runtime';
import type { Reply } from './roster';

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
